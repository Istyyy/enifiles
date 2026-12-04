import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { promisify } from "node:util";
import { DeleteObjectsCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client, } from "@aws-sdk/client-s3";
import { z } from "zod";
const execFileAsync = promisify(execFile);
const PORT = Number(process.env.WORKER_PORT || 4000);
const SHARED_SECRET = process.env.WORKER_SHARED_SECRET || "enifiles-local-dev-secret";
const FILE_TTL_SECONDS = Number(process.env.FILE_TTL_SECONDS || 3600);
const PDF2DOCX_PYTHON = process.env.PDF2DOCX_PYTHON || "/opt/pdf2docx/bin/python";
// ponytail: satu job berat sekaligus; VPS 2 GB tidak sanggup paralel. Naikkan saat RAM >= 4 GB.
let heavyJobRunning = false;
const LOCAL_STORAGE_ROOT = path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR || "../tmp/enifiles-storage");
const processSchema = z.object({
    jobId: z.string().uuid(),
    action: z.enum(["convert", "compress", "protect-pdf", "unlock-pdf"]),
    inputKey: z.string().min(5).max(300),
    inputFilename: z.string().min(1).max(200),
    outputBasename: z.string().min(1).max(200),
    targetFormat: z.string().min(1).max(20),
    storageProvider: z.enum(["local", "r2"]).default("local"),
    options: z
        .object({
        qualityPreset: z.enum(["screen", "ebook", "printer", "balanced", "maximum"]).optional(),
        password: z.string().max(128).optional(),
    })
        .default({}),
});
function createR2Client() {
    const accountId = process.env.R2_ACCOUNT_ID || "";
    const endpoint = process.env.R2_ENDPOINT ||
        (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");
    const accessKeyId = process.env.R2_ACCESS_KEY_ID || "";
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || "";
    if (!endpoint || !accessKeyId || !secretAccessKey) {
        throw new Error("R2 credentials belum dikonfigurasi pada worker");
    }
    return new S3Client({
        region: "auto",
        endpoint,
        credentials: { accessKeyId, secretAccessKey },
    });
}
async function fetchInputFile(provider, inputKey, destPath) {
    if (provider === "local") {
        const safeRel = inputKey.replace(/^\/+/, "").replace(/\.\./g, "");
        const srcPath = path.resolve(LOCAL_STORAGE_ROOT, safeRel);
        if (!srcPath.startsWith(LOCAL_STORAGE_ROOT)) {
            throw new Error("Input key path tidak valid");
        }
        const data = await readFile(srcPath);
        await writeFile(destPath, data);
        return;
    }
    const client = createR2Client();
    const bucket = process.env.R2_BUCKET_NAME || "enifiles-temp";
    const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: inputKey }));
    if (!res.Body) {
        throw new Error("Objek input kosong di Cloudflare R2");
    }
    const bytes = await res.Body.transformToByteArray();
    await writeFile(destPath, bytes);
}
async function storeOutputFile(provider, outputKey, srcPath) {
    const data = await readFile(srcPath);
    if (provider === "local") {
        const safeRel = outputKey.replace(/^\/+/, "").replace(/\.\./g, "");
        const fullPath = path.resolve(LOCAL_STORAGE_ROOT, safeRel);
        if (!fullPath.startsWith(LOCAL_STORAGE_ROOT)) {
            throw new Error("Output key path tidak valid");
        }
        await mkdir(path.dirname(fullPath), { recursive: true });
        await writeFile(fullPath, data);
        return data.byteLength;
    }
    const client = createR2Client();
    const bucket = process.env.R2_BUCKET_NAME || "enifiles-temp";
    await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: outputKey,
        Body: data,
    }));
    return data.byteLength;
}
async function runLibreOfficeConvert(inputPath, outDir, targetFormat, inputFilename) {
    const args = [
        "--headless",
        "--norestore",
        "--nofirststartwizard",
        "-env:UserInstallation=file:///tmp/lo-profile-" + randomUUID(),
    ];
    args.push("--convert-to", targetFormat, "--outdir", outDir, inputPath);
    await execFileAsync("soffice", args, { timeout: 60_000, killSignal: "SIGKILL" });
    const files = await readdir(outDir);
    const matched = files.find((f) => f.toLowerCase().endsWith(`.${targetFormat.toLowerCase()}`));
    if (!matched) {
        throw new Error(`LibreOffice tidak menghasilkan file .${targetFormat}`);
    }
    return path.join(outDir, matched);
}
// pdf2docx membangun paragraf & tabel asli; jalur writer_pdf_import LO cuma
// menghasilkan text box absolut dan menumpuk halaman. Exit code 3/4 = terkunci/scan.
const PDF2DOCX_SCRIPT = String.raw `
import sys, os, re, zipfile
src, dst = sys.argv[1], sys.argv[2]
import pymupdf
from pdf2docx import Converter
from pdf2docx.page.RawPageFitz import RawPageFitz

doc = pymupdf.open(src)
if doc.needs_pass:
    sys.exit(3)
chars = 0
for page in doc:
    chars += len(page.get_text("text"))
    if chars >= 40:
        break
doc.close()
if chars < 40:
    sys.exit(4)

# Rect putih seukuran halaman bukan konten; kalau tidak dibuang margin jadi 0.
_orig_extract = RawPageFitz.extract_raw_dict
def _extract_raw_dict(self, **kw):
    raw = _orig_extract(self, **kw)
    w, h = raw.get("width", 0), raw.get("height", 0)
    def keep(x):
        if "start" in x or "uri" in x:
            return True
        x0, y0, x1, y1 = x.get("bbox", (0, 0, 0, 0))
        return not ((x1 - x0) >= w * 0.95 and (y1 - y0) >= h * 0.95 and x.get("color") == 0xFFFFFF)
    raw["shapes"] = [s for s in raw.get("shapes", []) if keep(s)]
    return raw
RawPageFitz.extract_raw_dict = _extract_raw_dict

raw_doc = dst + ".raw.docx"
cv = Converter(src)
try:
    cv.convert(raw_doc, page_margin_factor_top=1.0, page_margin_factor_bottom=1.0)
finally:
    cv.close()

TEXT_W = 10752.0
BULLET = '<w:r><w:t xml:space="preserve">\u2022 </w:t></w:r>'

def text_of(x):
    return "".join(re.findall(r'<w:t(?:\s[^>]*)?>(.*?)</w:t>', x, re.S))

def unwrap_hyperlinks(x):
    x = re.sub(r'<w:r>(?:(?!</w:r>).)*?<w:hyperlink[^>]*>(.*?)</w:hyperlink></w:r>',
               lambda m: m.group(1), x, flags=re.S)
    return re.sub(r'</?w:hyperlink[^>]*>', "", x)

def content(raw):
    inner = re.sub(r'<w:pPr>.*?</w:pPr>', "", raw, count=1, flags=re.S)
    inner = re.sub(r'^<w:p[^>]*>', "", inner)
    inner = re.sub(r'</w:p>$', "", inner)
    inner = re.sub(r'<w:r><w:drawing>.*?</w:drawing></w:r>', "", inner, flags=re.S)
    return inner

def cell_lines(cell):
    out = []
    for p in re.findall(r'<w:p[ >].*?</w:p>', cell, re.S):
        m = re.search(r'w:before="(\d+)"', p)
        before = int(m.group(1)) if m else 0
        body = unwrap_hyperlinks(content(p))
        segs = re.split(r'<w:r><w:br/></w:r>', body)
        first = True
        for seg in segs:
            t = text_of(seg)
            if not t.strip():
                continue
            out.append((t, seg, before if first else 0))
            first = False
    return out

def para(runs, before, bullet=False, cont=False):
    if bullet:
        ind = '<w:ind w:left="360"/>' if cont else '<w:ind w:left="360" w:hanging="180"/>'
        pre = "" if cont else BULLET
        return ('<w:p><w:pPr><w:spacing w:line="240" w:lineRule="auto" '
                'w:before="%s" w:after="0"/>%s<w:jc w:val="left"/></w:pPr>%s%s</w:p>'
                % ("0" if cont else str(before), ind, pre, runs))
    return ('<w:p><w:pPr><w:spacing w:line="240" w:lineRule="auto" '
            'w:before="%d" w:after="0"/><w:ind w:left="0"/><w:jc w:val="left"/></w:pPr>'
            '%s</w:p>' % (before, runs))

def para_right(left_runs, right_runs, before):
    return ('<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="%d"/></w:tabs>'
            '<w:spacing w:line="240" w:lineRule="auto" w:before="%d" w:after="0"/>'
            '<w:ind w:left="0"/><w:jc w:val="left"/></w:pPr>%s'
            '<w:r><w:tab/></w:r>%s</w:p>' % (TEXT_W, before, left_runs, right_runs))

def detable(tbl):
    rows = re.findall(r'<w:tr[ >].*?</w:tr>', tbl, re.S)
    result, dates = [], []
    prev_bullet, prev_cont = False, False
    for row in rows:
        cells = re.findall(r'<w:tc>.*?</w:tc>', row, re.S)
        cps = [cell_lines(c) for c in cells]
        exts = [int(e) for c in cells for e in re.findall(r'<wp:extent cx="(\d+)"', c)]
        tiny = len([e for e in exts if e <= 200000])
        texts = [" ".join(t for t, _, _ in cp).strip() for cp in cps]
        if tiny and any(texts):
            ti = next(i for i, t in enumerate(texts) if t)
            tp = cps[ti]
            for j, (t, runs, before) in enumerate(tp):
                cont = prev_bullet and j == 0 and (t[:1].islower() or prev_cont)
                result.append(para(runs, before, True, cont))
            prev_bullet, prev_cont = True, cont
            continue
        prev_bullet = False
        ne = [(i, cp) for i, cp in enumerate(cps) if any(t.strip() for t, _, _ in cp)]
        if not ne:
            continue
        lp = ne[0][1]
        right, right_runs = "", ""
        if len(ne) > 1:
            rp = ne[-1][1]
            if rp:
                right, right_runs = rp[0][0], rp[0][1]
                dates.extend((t, r) for t, r, _ in rp[1:])
        elif dates:
            right, right_runs = dates.pop(0)
        for k, (t, runs, before) in enumerate(lp):
            if k == 0 and right:
                result.append(para_right(runs, right_runs, before))
            else:
                result.append(para(runs, 0 if k > 0 else before))
    return "".join(result)

z = zipfile.ZipFile(raw_doc)
xml = z.read("word/document.xml").decode("utf-8")
styles = z.read("word/styles.xml").decode("utf-8")

xml = unwrap_hyperlinks(xml)
tiny_count = len([e for e in re.findall(r'<wp:extent cx="(\d+)"', xml) if int(e) <= 200000])
# Daftar berbutir: tabel pdf2docx memecah tiap baris visual jadi satu baris tabel.
if tiny_count >= 4:
    tables = list(re.finditer(r'<w:tbl>.*?</w:tbl>', xml, re.S))
    for m in reversed(tables[1:]):
        xml = xml[:m.start()] + detable(m.group(0)) + xml[m.end():]

xml = (xml.replace("Inter SemiBold", "Arial")
          .replace('w:ascii="Inter"', 'w:ascii="Arial"')
          .replace('w:hAnsi="Inter"', 'w:hAnsi="Arial"')
          .replace('w:eastAsia="Inter"', 'w:eastAsia="Arial"'))
styles = (styles.replace("Inter SemiBold", "Arial")
                 .replace('w:ascii="Inter"', 'w:ascii="Arial"')
                 .replace('w:hAnsi="Inter"', 'w:hAnsi="Arial"'))

def add_rule(m):
    p = m.group(0)
    if ("00366D" not in p or "<w:b/>" not in p or 'w:sz w:val="24"' not in p
            or "<w:pBdr>" in p or any(ch.islower() for ch in text_of(p))):
        return p
    if tiny_count < 4:
        nxt = re.search(r'<w:(tbl|p)\b', xml[m.end():])
        if not nxt or nxt.group(1) == "tbl":
            return p
    return p.replace("</w:pPr>",
                     '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" '
                     'w:color="00366D"/></w:pBdr></w:pPr>', 1)

xml = re.sub(r'<w:p[ >](?:(?!</w:p>).)*?</w:p>', add_rule, xml, flags=re.S)

with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as out:
    for name in z.namelist():
        data = z.read(name)
        if name == "word/document.xml":
            data = xml.encode("utf-8")
        elif name == "word/styles.xml":
            data = styles.encode("utf-8")
        out.writestr(name, data)
z.close()
try:
    os.remove(raw_doc)
except OSError:
    pass
`;
async function runPdf2Docx(inputPath, outputPath) {
    try {
        await execFileAsync(PDF2DOCX_PYTHON, ["-c", PDF2DOCX_SCRIPT, inputPath, outputPath], {
            timeout: 300_000,
            killSignal: "SIGKILL",
            maxBuffer: 10 * 1024 * 1024,
        });
    }
    catch (err) {
        const failure = err;
        if (failure.code === 3) {
            throw new Error("PDF terkunci. Hapus password PDF lalu coba lagi.");
        }
        if (failure.code === 4) {
            throw new Error("PDF tidak punya lapisan teks (hasil scan). Konversi ke DOCX butuh OCR; gunakan target TXT atau PNG per halaman.");
        }
        if (failure.killed || failure.code === "ETIMEDOUT") {
            throw new Error("Konversi PDF ke DOCX melebihi batas waktu 5 menit.");
        }
        throw new Error("Konversi PDF ke DOCX gagal. Pastikan PDF tidak rusak.");
    }
}
async function runGhostscriptCompress(inputPath, outputPath, preset) {
    const pdfSettings = preset === "screen"
        ? "/screen"
        : preset === "printer"
            ? "/printer"
            : "/ebook";
    await execFileAsync("gs", [
        "-sDEVICE=pdfwrite",
        "-dCompatibilityLevel=1.4",
        `-dPDFSETTINGS=${pdfSettings}`,
        "-dNOPAUSE",
        "-dQUIET",
        "-dBATCH",
        `-sOutputFile=${outputPath}`,
        inputPath,
    ], { timeout: 60_000 });
}
async function runQpdfSecurity(action, inputPath, outputPath, password) {
    if (!password) {
        throw new Error("Password wajib diisi untuk operasi keamanan PDF");
    }
    if (action === "protect-pdf") {
        await execFileAsync("qpdf", ["--encrypt", password, password, "256", "--", inputPath, outputPath], { timeout: 30_000 });
        return;
    }
    await execFileAsync("qpdf", [`--password=${password}`, "--decrypt", inputPath, outputPath], { timeout: 30_000 });
}
async function cleanupExpiredR2Objects() {
    if (process.env.STORAGE_PROVIDER !== "r2")
        return;
    try {
        const client = createR2Client();
        const bucket = process.env.R2_BUCKET_NAME || "enifiles-temp";
        const cutoff = Date.now() - FILE_TTL_SECONDS * 1000;
        for (const prefix of ["uploads/", "outputs/"]) {
            const list = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, MaxKeys: 200 }));
            const expired = (list.Contents ?? [])
                .filter((obj) => obj.Key && obj.LastModified && obj.LastModified.getTime() < cutoff)
                .map((obj) => ({ Key: obj.Key }));
            if (expired.length > 0) {
                await client.send(new DeleteObjectsCommand({
                    Bucket: bucket,
                    Delete: { Objects: expired, Quiet: true },
                }));
            }
        }
    }
    catch (err) {
        console.error("[worker cleanup] warning:", err instanceof Error ? err.message : err);
    }
}
function sendJson(res, status, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(status, {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
    });
    res.end(body);
}
async function readJsonBody(req) {
    const chunks = [];
    for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
const server = createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/health") {
        sendJson(res, 200, { ok: true, service: "enifiles-worker" });
        return;
    }
    if (req.method === "POST" && req.url === "/process") {
        const secret = req.headers["x-worker-secret"];
        if (secret !== SHARED_SECRET) {
            sendJson(res, 401, { error: "Unauthorized worker call" });
            return;
        }
        if (heavyJobRunning) {
            sendJson(res, 429, { error: "Worker sedang memproses file lain. Coba lagi sebentar." });
            return;
        }
        heavyJobRunning = true;
        try {
            let raw;
            try {
                raw = await readJsonBody(req);
            }
            catch {
                sendJson(res, 400, { error: "Invalid JSON" });
                return;
            }
            const parsed = processSchema.safeParse(raw);
            if (!parsed.success) {
                sendJson(res, 400, { error: "Payload tidak valid", details: parsed.error.flatten() });
                return;
            }
            const data = parsed.data;
            const workDir = path.join("/tmp", `enifiles-${data.jobId}`);
            const outDir = path.join(workDir, "out");
            const safeInput = path.basename(data.inputFilename).replace(/[^a-zA-Z0-9._-]/g, "_");
            const inputPath = path.join(workDir, safeInput);
            try {
                await mkdir(outDir, { recursive: true });
                await fetchInputFile(data.storageProvider, data.inputKey, inputPath);
                let resultFilePath;
                let outputFilename;
                if (data.action === "convert") {
                    const srcExt = path.extname(safeInput).toLowerCase();
                    if (srcExt === ".pdf" && data.targetFormat === "docx") {
                        outputFilename = `${data.outputBasename}.docx`;
                        resultFilePath = path.join(outDir, outputFilename);
                        await runPdf2Docx(inputPath, resultFilePath);
                    }
                    else {
                        resultFilePath = await runLibreOfficeConvert(inputPath, outDir, data.targetFormat, safeInput);
                        outputFilename = `${data.outputBasename}.${data.targetFormat}`;
                    }
                }
                else if (data.action === "compress") {
                    outputFilename = `${data.outputBasename}-compressed.pdf`;
                    resultFilePath = path.join(outDir, outputFilename);
                    await runGhostscriptCompress(inputPath, resultFilePath, data.options.qualityPreset ?? "ebook");
                }
                else {
                    const suffix = data.action === "protect-pdf" ? "protected" : "unlocked";
                    outputFilename = `${data.outputBasename}-${suffix}.pdf`;
                    resultFilePath = path.join(outDir, outputFilename);
                    await runQpdfSecurity(data.action, inputPath, resultFilePath, data.options.password ?? "");
                }
                const info = await stat(resultFilePath);
                if (info.size <= 0) {
                    throw new Error("File hasil konversi kosong");
                }
                const outputKey = `outputs/${data.jobId}/${outputFilename}`;
                const outputSize = await storeOutputFile(data.storageProvider, outputKey, resultFilePath);
                sendJson(res, 200, {
                    outputKey,
                    outputFilename,
                    outputSize,
                });
            }
            catch (err) {
                sendJson(res, 500, {
                    error: err instanceof Error ? err.message : "Pemrosesan worker gagal",
                });
            }
            finally {
                await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
            }
        }
        finally {
            heavyJobRunning = false;
        }
        return;
    }
    sendJson(res, 404, { error: "Not found" });
});
setInterval(() => {
    void cleanupExpiredR2Objects();
}, 10 * 60 * 1000);
server.listen(PORT, "0.0.0.0", () => {
    console.log(`EniFiles Worker listening on :${PORT}`);
});
