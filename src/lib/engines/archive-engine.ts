import { gzipSync, zipSync, type Zippable } from "fflate";

export type CompressionLevelPreset = "fast" | "normal" | "best";

const LEVEL_MAP: Record<CompressionLevelPreset, 1 | 6 | 9> = {
  fast: 1,
  normal: 6,
  best: 9,
};

function encodeOctal(num: number, length: number): Uint8Array {
  const out = new Uint8Array(length);
  const str = num.toString(8).padStart(length - 1, "0");
  for (let i = 0; i < length - 1; i++) {
    out[i] = str.charCodeAt(i);
  }
  out[length - 1] = 0;
  return out;
}

function buildTarArchive(entries: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const encoder = new TextEncoder();
  const blocks: Uint8Array[] = [];

  for (const entry of entries) {
    const header = new Uint8Array(512);
    const safeName = entry.name.replace(/^\/+/, "").slice(0, 99);
    const nameBytes = encoder.encode(safeName);
    header.set(nameBytes, 0);

    // mode 0000644, uid 0, gid 0
    header.set(encodeOctal(0o644, 8), 100);
    header.set(encodeOctal(0, 8), 108);
    header.set(encodeOctal(0, 8), 116);
    // size
    header.set(encodeOctal(entry.data.length, 12), 124);
    // mtime
    header.set(encodeOctal(Math.floor(Date.now() / 1000), 12), 136);
    // checksum spaces
    header.fill(0x20, 148, 156);
    // typeflag '0'
    header[156] = 0x30;
    // magic "ustar\0" + version "00"
    header.set(encoder.encode("ustar\0"), 257);
    header.set(encoder.encode("00"), 263);

    let checksum = 0;
    for (let i = 0; i < 512; i++) {
      checksum += header[i] ?? 0;
    }
    const chkStr = checksum.toString(8).padStart(6, "0");
    for (let i = 0; i < 6; i++) {
      header[148 + i] = chkStr.charCodeAt(i);
    }
    header[154] = 0;
    header[155] = 0x20;

    blocks.push(header);
    blocks.push(entry.data);

    const remainder = entry.data.length % 512;
    if (remainder !== 0) {
      blocks.push(new Uint8Array(512 - remainder));
    }
  }

  // Two 512-byte zero blocks at EOF
  blocks.push(new Uint8Array(1024));

  const totalLength = blocks.reduce((sum, b) => sum + b.length, 0);
  const tar = new Uint8Array(totalLength);
  let offset = 0;
  for (const b of blocks) {
    tar.set(b, offset);
    offset += b.length;
  }
  return tar;
}

function deduplicateFilenames(files: File[]): string[] {
  const seen = new Map<string, number>();
  return files.map((file) => {
    const clean = file.name.replace(/[\\/:*?"<>|]/g, "_") || "file";
    const count = seen.get(clean) ?? 0;
    seen.set(clean, count + 1);
    if (count === 0) return clean;
    const dot = clean.lastIndexOf(".");
    if (dot <= 0) return `${clean} (${count})`;
    return `${clean.slice(0, dot)} (${count})${clean.slice(dot)}`;
  });
}

export async function compressFilesToArchive(
  files: File[],
  format: "zip" | "tar.gz",
  preset: CompressionLevelPreset = "normal"
): Promise<Blob> {
  const level = LEVEL_MAP[preset];
  const uniqueNames = deduplicateFilenames(files);

  if (format === "zip") {
    const zipEntries: Zippable = {};
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const name = uniqueNames[i];
      if (!file || !name) continue;
      const bytes = new Uint8Array(await file.arrayBuffer());
      zipEntries[name] = [bytes, { level }];
    }
    const zipped = zipSync(zipEntries, { level });
    const copy = new Uint8Array(zipped.byteLength);
    copy.set(zipped);
    return new Blob([copy], { type: "application/zip" });
  }

  const tarEntries: Array<{ name: string; data: Uint8Array }> = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const name = uniqueNames[i];
    if (!file || !name) continue;
    tarEntries.push({
      name,
      data: new Uint8Array(await file.arrayBuffer()),
    });
  }
  const tarBytes = buildTarArchive(tarEntries);
  const gz = gzipSync(tarBytes, { level });
  const copy = new Uint8Array(gz.byteLength);
  copy.set(gz);
  return new Blob([copy], { type: "application/gzip" });
}
