import { zipSync, type Zippable } from "fflate";
import { degrees, PDFDocument } from "pdf-lib";
import { stripExtension } from "@/lib/utils";

async function getPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }
  return pdfjs;
}

export interface PdfPageThumbnail {
  id: string;
  sourceFileIndex: number;
  sourceFileName: string;
  pageNumber: number; // 1-based
  rotation: 0 | 90 | 180 | 270;
  thumbnailUrl: string;
}

export async function renderPdfThumbnails(
  files: File[],
  startFileIndex = 0
): Promise<PdfPageThumbnail[]> {
  const pdfjs = await getPdfJs();
  const thumbnails: PdfPageThumbnail[] = [];

  for (let fIdx = 0; fIdx < files.length; fIdx++) {
    const file = files[fIdx];
    if (!file) continue;
    const data = new Uint8Array(await file.arrayBuffer());
    const doc = await pdfjs.getDocument({ data }).promise;

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 0.45 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      await page.render({ canvasContext: ctx, viewport }).promise;
      const thumbnailUrl = canvas.toDataURL("image/jpeg", 0.75);

      thumbnails.push({
        id: `${startFileIndex + fIdx}-${pageNum}-${crypto.randomUUID()}`,
        sourceFileIndex: startFileIndex + fIdx,
        sourceFileName: file.name,
        pageNumber: pageNum,
        rotation: 0,
        thumbnailUrl,
      });
    }
    await doc.destroy();
  }

  return thumbnails;
}

export async function buildEditedPdf(
  sourceFiles: File[],
  pages: PdfPageThumbnail[]
): Promise<Blob> {
  const loadedDocs = new Map<number, PDFDocument>();
  for (let i = 0; i < sourceFiles.length; i++) {
    const file = sourceFiles[i];
    if (!file) continue;
    const needed = pages.some((p) => p.sourceFileIndex === i);
    if (!needed) continue;
    const bytes = await file.arrayBuffer();
    loadedDocs.set(i, await PDFDocument.load(bytes, { ignoreEncryption: true }));
  }

  const outDoc = await PDFDocument.create();
  for (const item of pages) {
    const srcDoc = loadedDocs.get(item.sourceFileIndex);
    if (!srcDoc) continue;
    const [copiedPage] = await outDoc.copyPages(srcDoc, [item.pageNumber - 1]);
    if (!copiedPage) continue;
    if (item.rotation !== 0) {
      const currentRot = copiedPage.getRotation().angle;
      copiedPage.setRotation(degrees((currentRot + item.rotation) % 360));
    }
    outDoc.addPage(copiedPage);
  }

  const bytes = await outDoc.save();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: "application/pdf" });
}

export async function splitPdfIntoZip(
  file: File,
  rangeInput?: string
): Promise<Blob> {
  const bytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  const baseName = stripExtension(file.name);

  const selectedIndices = parsePageRanges(rangeInput, total);
  const entries: Zippable = {};

  for (const pageIdx of selectedIndices) {
    const single = await PDFDocument.create();
    const [copied] = await single.copyPages(srcDoc, [pageIdx]);
    if (!copied) continue;
    single.addPage(copied);
    const pdfBytes = await single.save();
    entries[`${baseName}-page-${pageIdx + 1}.pdf`] = [pdfBytes, { level: 6 }];
  }

  const zipped = zipSync(entries, { level: 6 });
  const copy = new Uint8Array(zipped.byteLength);
  copy.set(zipped);
  return new Blob([copy], { type: "application/zip" });
}

function parsePageRanges(input: string | undefined, totalPages: number): number[] {
  if (!input || !input.trim()) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const indices = new Set<number>();
  for (const part of input.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.includes("-")) {
      const [startStr, endStr] = trimmed.split("-");
      const start = Math.max(1, Number.parseInt(startStr ?? "", 10));
      const end = Math.min(totalPages, Number.parseInt(endStr ?? "", 10));
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end) {
        for (let p = start; p <= end; p++) indices.add(p - 1);
      }
    } else {
      const p = Number.parseInt(trimmed, 10);
      if (Number.isFinite(p) && p >= 1 && p <= totalPages) {
        indices.add(p - 1);
      }
    }
  }
  return indices.size > 0
    ? Array.from(indices).sort((a, b) => a - b)
    : Array.from({ length: totalPages }, (_, i) => i);
}

export async function convertPdfToImagesZip(
  file: File,
  format: "png" | "jpeg"
): Promise<Blob> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const baseName = stripExtension(file.name);
  const mime = format === "png" ? "image/png" : "image/jpeg";
  const entries: Zippable = {};

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    if (format === "jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Gagal render halaman PDF"))),
        mime,
        0.92
      );
    });
    entries[`${baseName}-page-${String(pageNum).padStart(3, "0")}.${format === "png" ? "png" : "jpg"}`] =
      [new Uint8Array(await blob.arrayBuffer()), { level: 6 }];
  }

  await doc.destroy();
  const zipped = zipSync(entries, { level: 6 });
  const copy = new Uint8Array(zipped.byteLength);
  copy.set(zipped);
  return new Blob([copy], { type: "application/zip" });
}

export async function extractPdfText(file: File): Promise<Blob> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const chunks: string[] = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .trim();
    chunks.push(`--- Halaman ${pageNum} ---\n${text}`);
  }

  await doc.destroy();
  return new Blob([chunks.join("\n\n")], { type: "text/plain;charset=utf-8" });
}
