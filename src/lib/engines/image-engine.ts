import { zipSync, strToU8, type Zippable } from "fflate";
import { PDFDocument } from "pdf-lib";
import { getExtension, stripExtension } from "@/lib/utils";

export type AspectPreset = "original" | "1:1" | "16:9" | "og-1200x630";

export type SvgTraceMode = "color" | "mono";

export interface ImageProcessOptions {
  quality?: number; // 10..100
  maxWidth?: number; // optional px
  aspectPreset?: AspectPreset;
  svgTraceMode?: SvgTraceMode;
  svgDetail?: "low" | "medium" | "high";
}

async function decodeHeicIfNeeded(file: File): Promise<Blob> {
  const ext = getExtension(file.name);
  if (ext !== "heic" && ext !== "heif") return file;

  const heic2anyModule = await import("heic2any");
  const heic2any = heic2anyModule.default;
  const converted = await heic2any({
    blob: file,
    toType: "image/png",
    quality: 0.95,
  });
  return Array.isArray(converted) ? (converted[0] ?? file) : converted;
}

async function loadDrawableSource(file: File): Promise<{
  element: HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  const sourceBlob = await decodeHeicIfNeeded(file);
  const url = URL.createObjectURL(sourceBlob);

  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || 512;
      const height = img.naturalHeight || 512;
      resolve({
        element: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Gagal memuat gambar ${file.name}`));
    };
    img.src = url;
  });
}

function computeTargetDimensions(
  srcW: number,
  srcH: number,
  options?: ImageProcessOptions
): {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dw: number;
  dh: number;
} {
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  const preset = options?.aspectPreset ?? "original";
  if (preset !== "original") {
    const targetRatio =
      preset === "1:1" ? 1 : preset === "16:9" ? 16 / 9 : 1200 / 630;
    const srcRatio = srcW / srcH;
    if (srcRatio > targetRatio) {
      sw = Math.round(srcH * targetRatio);
      sx = Math.round((srcW - sw) / 2);
    } else if (srcRatio < targetRatio) {
      sh = Math.round(srcW / targetRatio);
      sy = Math.round((srcH - sh) / 2);
    }
  }

  let dw = preset === "og-1200x630" ? 1200 : sw;
  let dh = preset === "og-1200x630" ? 630 : sh;

  if (options?.maxWidth && options.maxWidth > 0 && dw > options.maxWidth) {
    const scale = options.maxWidth / dw;
    dw = Math.round(dw * scale);
    dh = Math.round(dh * scale);
  }

  return { sx, sy, sw, sh, dw: Math.max(1, dw), dh: Math.max(1, dh) };
}

function renderToCanvas(
  img: HTMLImageElement,
  srcW: number,
  srcH: number,
  options?: ImageProcessOptions,
  fillWhiteBackground = false
): HTMLCanvasElement {
  const { sx, sy, sw, sh, dw, dh } = computeTargetDimensions(srcW, srcH, options);
  const canvas = document.createElement("canvas");
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context tidak tersedia");
  }
  if (fillWhiteBackground) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, dw, dh);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
  return canvas;
}

async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number
): Promise<Blob> {
  const q = quality !== undefined ? Math.min(1, Math.max(0.05, quality / 100)) : 0.85;
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Browser tidak mendukung output format ${mime}`));
          return;
        }
        resolve(blob);
      },
      mime,
      q
    );
  });
}

function buildIcoFromPng(pngBytes: Uint8Array, width: number, height: number): Blob {
  // ICO header (6 bytes) + 1 ICONDIRENTRY (16 bytes) + PNG payload
  const header = new Uint8Array(22);
  const view = new DataView(header.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type 1 = ICO
  view.setUint16(4, 1, true); // count = 1

  header[6] = width >= 256 ? 0 : width;
  header[7] = height >= 256 ? 0 : height;
  header[8] = 0; // palette
  header[9] = 0; // reserved
  view.setUint16(10, 1, true); // color planes
  view.setUint16(12, 32, true); // bpp
  view.setUint32(14, pngBytes.byteLength, true); // size of image data
  view.setUint32(18, 22, true); // offset of image data

  const out = new Uint8Array(22 + pngBytes.byteLength);
  out.set(header, 0);
  out.set(pngBytes, 22);
  return new Blob([out], { type: "image/x-icon" });
}

export async function optimizeSvgString(svgInput: string): Promise<string> {
  const svgo = await import("svgo/dist/svgo.browser.js");
  const result = svgo.optimize(svgInput, {
    multipass: true,
  });
  return result.data;
}

export async function convertImageFile(
  file: File,
  targetFormat: string,
  options?: ImageProcessOptions
): Promise<{
  blob: Blob;
  filename: string;
  previewUrl?: string;
  width?: number;
  height?: number;
}> {
  const baseName = stripExtension(file.name);
  const ext = getExtension(file.name);

  if (targetFormat === "svg-optimized" && ext === "svg") {
    const raw = await file.text();
    const optimized = await optimizeSvgString(raw);
    const blob = new Blob([optimized], { type: "image/svg+xml" });
    return {
      blob,
      filename: `${baseName}.min.svg`,
    };
  }

  if (targetFormat === "base64") {
    const buf = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < buf.length; i += chunkSize) {
      const sub = buf.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...sub);
    }
    const mime = file.type || (ext === "svg" ? "image/svg+xml" : `image/${ext}`);
    const dataUri = `data:${mime};base64,${btoa(binary)}`;
    return {
      blob: new Blob([dataUri], { type: "text/plain;charset=utf-8" }),
      filename: `${baseName}.base64.txt`,
    };
  }

  const decoded = await loadDrawableSource(file);
  try {
    if (targetFormat === "svg") {
      // Trace raster image to SVG via imagetracerjs + optimize via SVGO
      const traceCanvas = renderToCanvas(decoded.element, decoded.width, decoded.height, {
        maxWidth: Math.min(decoded.width, 1024),
        aspectPreset: options?.aspectPreset,
      });
      const ctx = traceCanvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context gagal dibuat");
      const imageData = ctx.getImageData(0, 0, traceCanvas.width, traceCanvas.height);

      const tracerModule = await import("imagetracerjs");
      const ImageTracer = tracerModule.default;
      const detail = options?.svgDetail ?? "medium";
      const isMono = options?.svgTraceMode === "mono";

      const svgRaw = ImageTracer.imagedataToSVG(imageData, {
        ltres: detail === "high" ? 0.5 : detail === "low" ? 2 : 1,
        qtres: detail === "high" ? 0.5 : detail === "low" ? 2 : 1,
        pathomit: detail === "high" ? 4 : 8,
        colorsampling: isMono ? 0 : 2,
        numberofcolors: isMono ? 2 : detail === "high" ? 24 : 12,
        scale: 1,
        roundcoords: 1,
        viewbox: true,
        desc: false,
      });

      const optimizedSvg = await optimizeSvgString(svgRaw);
      const blob = new Blob([optimizedSvg], { type: "image/svg+xml" });
      return {
        blob,
        filename: `${baseName}.svg`,
        width: traceCanvas.width,
        height: traceCanvas.height,
      };
    }

    if (targetFormat === "ico") {
      const icoCanvas = renderToCanvas(decoded.element, decoded.width, decoded.height, {
        maxWidth: 48,
        aspectPreset: "1:1",
      });
      const pngBlob = await canvasToBlob(icoCanvas, "image/png", 100);
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      const icoBlob = buildIcoFromPng(pngBytes, icoCanvas.width, icoCanvas.height);
      return {
        blob: icoBlob,
        filename: `${baseName}.ico`,
        width: icoCanvas.width,
        height: icoCanvas.height,
      };
    }

    if (targetFormat === "favicon-pack") {
      const sizes = [16, 32, 48, 180, 192, 512] as const;
      const zipEntries: Zippable = {};
      for (const size of sizes) {
        const c = document.createElement("canvas");
        c.width = size;
        c.height = size;
        const ctx = c.getContext("2d");
        if (!ctx) continue;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(decoded.element, 0, 0, size, size);
        const png = await canvasToBlob(c, "image/png", 100);
        const bytes = new Uint8Array(await png.arrayBuffer());
        const fileName =
          size === 180
            ? "apple-touch-icon.png"
            : size === 192 || size === 512
              ? `android-chrome-${size}x${size}.png`
              : `favicon-${size}x${size}.png`;
        zipEntries[fileName] = [bytes, { level: 9 }];
        if (size === 32) {
          const icoBlob = buildIcoFromPng(bytes, 32, 32);
          zipEntries["favicon.ico"] = [new Uint8Array(await icoBlob.arrayBuffer()), { level: 9 }];
        }
      }
      const manifest = JSON.stringify(
        {
          name: "EniFiles App",
          short_name: "EniFiles",
          icons: [
            { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
            { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
          ],
          theme_color: "#070b14",
          background_color: "#070b14",
          display: "standalone",
        },
        null,
        2
      );
      zipEntries["site.webmanifest"] = [strToU8(manifest), { level: 9 }];
      const zipped = zipSync(zipEntries, { level: 9 });
      const copy = new Uint8Array(zipped.byteLength);
      copy.set(zipped);
      return {
        blob: new Blob([copy], { type: "application/zip" }),
        filename: `${baseName}-favicon-pack.zip`,
      };
    }

    if (targetFormat === "pdf") {
      const pdfBlob = await imagesToPdfBlob([file]);
      return {
        blob: pdfBlob,
        filename: `${baseName}.pdf`,
      };
    }

    const mimeMap: Record<string, { mime: string; ext: string; whiteBg: boolean }> = {
      png: { mime: "image/png", ext: "png", whiteBg: false },
      jpeg: { mime: "image/jpeg", ext: "jpg", whiteBg: true },
      jpg: { mime: "image/jpeg", ext: "jpg", whiteBg: true },
      webp: { mime: "image/webp", ext: "webp", whiteBg: false },
      avif: { mime: "image/avif", ext: "avif", whiteBg: false },
    };

    const meta = mimeMap[targetFormat];
    if (!meta) {
      throw new Error(`Format target "${targetFormat}" belum didukung`);
    }

    const canvas = renderToCanvas(
      decoded.element,
      decoded.width,
      decoded.height,
      options,
      meta.whiteBg
    );
    const outBlob = await canvasToBlob(canvas, meta.mime, options?.quality);

    return {
      blob: outBlob,
      filename: `${baseName}.${meta.ext}`,
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    decoded.cleanup();
  }
}

export async function compressImageFile(
  file: File,
  quality: number,
  maxWidth?: number
): Promise<{
  blob: Blob;
  filename: string;
  width: number;
  height: number;
}> {
  const ext = getExtension(file.name);
  if (ext === "svg") {
    const raw = await file.text();
    const optimized = await optimizeSvgString(raw);
    return {
      blob: new Blob([optimized], { type: "image/svg+xml" }),
      filename: file.name,
      width: 0,
      height: 0,
    };
  }

  const decoded = await loadDrawableSource(file);
  try {
    const targetMime =
      ext === "png"
        ? quality < 85
          ? "image/webp" // PNG lossless via canvas tidak mengecil pada foto; arahkan ke WebP atau tetap PNG jika lossless
          : "image/png"
        : ext === "webp"
          ? "image/webp"
          : ext === "avif"
            ? "image/avif"
            : "image/jpeg";

    const outExt =
      targetMime === "image/webp"
        ? "webp"
        : targetMime === "image/avif"
          ? "avif"
          : targetMime === "image/png"
            ? "png"
            : "jpg";

    const canvas = renderToCanvas(
      decoded.element,
      decoded.width,
      decoded.height,
      { maxWidth, quality },
      targetMime === "image/jpeg"
    );
    const blob = await canvasToBlob(canvas, targetMime, quality);

    return {
      blob,
      filename: `${stripExtension(file.name)}-compressed.${outExt}`,
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    decoded.cleanup();
  }
}

export async function imagesToPdfBlob(
  files: File[],
  pageSize: "a4" | "letter" = "a4",
  marginPt = 28
): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  const dimensions: [number, number] =
    pageSize === "letter" ? [612, 792] : [595.28, 841.89];

  for (const file of files) {
    const decoded = await loadDrawableSource(file);
    try {
      const canvas = renderToCanvas(decoded.element, decoded.width, decoded.height, undefined, true);
      const jpegBlob = await canvasToBlob(canvas, "image/jpeg", 90);
      const jpegBytes = await jpegBlob.arrayBuffer();
      const embedded = await pdfDoc.embedJpg(jpegBytes);

      const page = pdfDoc.addPage(dimensions);
      const maxW = dimensions[0] - marginPt * 2;
      const maxH = dimensions[1] - marginPt * 2;
      const ratio = Math.min(maxW / embedded.width, maxH / embedded.height, 1);
      const drawW = embedded.width * ratio;
      const drawH = embedded.height * ratio;
      const x = (dimensions[0] - drawW) / 2;
      const y = (dimensions[1] - drawH) / 2;

      page.drawImage(embedded, { x, y, width: drawW, height: drawH });
    } finally {
      decoded.cleanup();
    }
  }

  const outBytes = await pdfDoc.save();
  const copy = new Uint8Array(outBytes.byteLength);
  copy.set(outBytes);
  return new Blob([copy], { type: "application/pdf" });
}
