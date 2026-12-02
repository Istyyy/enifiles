import { PDFDocument } from "pdf-lib";
import { getExtension } from "@/lib/utils";

/**
 * Menghapus segmen APP1 (EXIF/XMP), APP2 (ICC/Meta opsional di-skip agar warna aman:
 * kita hanya hapus APP1 dan COM comment), dan APP13 (IPTC) secara lossless pada JPEG.
 */
function stripJpegSegments(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return bytes;
  }
  const chunks: Uint8Array[] = [bytes.slice(0, 2)]; // SOI
  let pos = 2;

  while (pos + 1 < bytes.length) {
    if (bytes[pos] !== 0xff) {
      chunks.push(bytes.slice(pos));
      break;
    }
    const marker = bytes[pos + 1] ?? 0;

    // SOS (Start of Scan) -> sisa file adalah image entropy data sampai EOI
    if (marker === 0xda) {
      chunks.push(bytes.slice(pos));
      break;
    }
    // EOI atau marker standalone tanpa length
    if (marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      chunks.push(bytes.slice(pos, pos + 2));
      pos += 2;
      continue;
    }

    if (pos + 3 >= bytes.length) {
      chunks.push(bytes.slice(pos));
      break;
    }
    const segLen = ((bytes[pos + 2] ?? 0) << 8) | (bytes[pos + 3] ?? 0);
    const nextPos = pos + 2 + segLen;

    // Hapus APP1 (0xE1 EXIF/XMP), APP13 (0xED IPTC), COM (0xFE Comment)
    const shouldDrop = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (!shouldDrop) {
      chunks.push(bytes.slice(pos, Math.min(nextPos, bytes.length)));
    }
    pos = nextPos;
  }

  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

async function stripImageViaCanvas(file: File, mime: string): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas 2D context tidak tersedia");
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Gagal melakukan re-encode gambar"));
          return;
        }
        resolve(blob);
      },
      mime,
      0.95
    );
  });
}

export async function stripFileMetadata(file: File): Promise<{
  blob: Blob;
  filename: string;
  summary: string;
}> {
  const ext = getExtension(file.name);

  if (ext === "jpg" || ext === "jpeg") {
    const raw = new Uint8Array(await file.arrayBuffer());
    const cleaned = stripJpegSegments(raw);
    const copy = new Uint8Array(cleaned.byteLength);
    copy.set(cleaned);
    return {
      blob: new Blob([copy], { type: "image/jpeg" }),
      filename: file.name,
      summary: "EXIF, GPS, XMP, IPTC & komentar JPEG dihapus secara lossless",
    };
  }

  if (ext === "png" || ext === "webp") {
    const mime = ext === "png" ? "image/png" : "image/webp";
    const blob = await stripImageViaCanvas(file, mime);
    return {
      blob,
      filename: file.name,
      summary: `Metadata ${ext.toUpperCase()} dibersihkan melalui re-encode kanvas`,
    };
  }

  if (ext === "pdf") {
    const bytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    doc.setTitle("");
    doc.setAuthor("");
    doc.setSubject("");
    doc.setKeywords([]);
    doc.setProducer("EniFiles");
    doc.setCreator("EniFiles");
    const out = await doc.save();
    const copy = new Uint8Array(out.byteLength);
    copy.set(out);
    return {
      blob: new Blob([copy], { type: "application/pdf" }),
      filename: file.name,
      summary: "Author, Title, Subject, Keywords & Metadata PDF dibersihkan",
    };
  }

  throw new Error(
    `Penghapusan metadata untuk format .${ext} belum didukung di browser.`
  );
}
