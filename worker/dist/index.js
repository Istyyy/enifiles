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
    const srcExt = path.extname(inputFilename).toLowerCase();
    if (srcExt === ".pdf" && targetFormat === "docx") {
        args.push("--infilter=writer_pdf_import");
    }
    args.push("--convert-to", targetFormat, "--outdir", outDir, inputPath);
    await execFileAsync("soffice", args, { timeout: 60_000 });
    const files = await readdir(outDir);
    const matched = files.find((f) => f.toLowerCase().endsWith(`.${targetFormat.toLowerCase()}`)) ?? files[0];
    if (!matched) {
        throw new Error("LibreOffice tidak menghasilkan file output");
    }
    return path.join(outDir, matched);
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
                resultFilePath = await runLibreOfficeConvert(inputPath, outDir, data.targetFormat, safeInput);
                outputFilename = `${data.outputBasename}.${data.targetFormat}`;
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
