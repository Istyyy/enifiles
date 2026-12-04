import { getExtension } from "@/lib/utils";
import { type ProcessingLocation } from "@/types/common";

export type FileCategory =
  | "image"
  | "svg"
  | "heic"
  | "document"
  | "pdf"
  | "data"
  | "other";

export interface TargetOption {
  value: string;
  label: string;
  location: ProcessingLocation;
  description: string;
  warning?: string;
}

export const RASTER_IMAGE_EXTS = new Set([
  "png",
  "jpg",
  "jpeg",
  "webp",
  "avif",
  "gif",
  "bmp",
  "tiff",
  "tif",
]);

export const HEIC_EXTS = new Set(["heic", "heif"]);

export const OFFICE_DOCUMENT_EXTS = new Set([
  "docx",
  "doc",
  "odt",
  "rtf",
  "xlsx",
  "pptx",
]);

export const TEXT_DOC_EXTS = new Set(["md", "markdown", "html", "htm", "txt"]);

export const DATA_EXTS = new Set(["csv", "json", "yaml", "yml", "xml", "xlsx"]);

const EXECUTABLE_BLOCKED_EXTS = new Set([
  "exe",
  "bat",
  "cmd",
  "msi",
  "sh",
  "dll",
  "scr",
  "vbs",
  "ps1",
]);

export function isBlockedExecutable(filename: string): boolean {
  return EXECUTABLE_BLOCKED_EXTS.has(getExtension(filename));
}

export function classifyExtension(ext: string): FileCategory {
  const lower = ext.toLowerCase();
  if (lower === "svg") return "svg";
  if (HEIC_EXTS.has(lower)) return "heic";
  if (RASTER_IMAGE_EXTS.has(lower)) return "image";
  if (lower === "pdf") return "pdf";
  if (OFFICE_DOCUMENT_EXTS.has(lower) || TEXT_DOC_EXTS.has(lower)) return "document";
  if (DATA_EXTS.has(lower)) return "data";
  return "other";
}

export async function detectMagicFormat(file: File): Promise<string | null> {
  try {
    const slice = file.slice(0, 16);
    const buf = new Uint8Array(await slice.arrayBuffer());
    if (buf.length < 4) return null;

    // PNG: 89 50 4E 47
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return "png";
    }
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return "jpg";
    }
    // GIF: GIF8
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
      return "gif";
    }
    // PDF: %PDF
    if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
      return "pdf";
    }
    // WebP: RIFF....WEBP
    if (
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf.length >= 12 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    ) {
      return "webp";
    }
    // ZIP / DOCX / XLSX / PPTX / ODT: PK\x03\x04
    if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
      const ext = getExtension(file.name);
      if (["docx", "xlsx", "pptx", "odt", "zip"].includes(ext)) return ext;
      return "zip";
    }
    // MZ executable header
    if (buf[0] === 0x4d && buf[1] === 0x5a) {
      return "exe";
    }
    // ELF executable header
    if (buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
      return "elf";
    }
    return null;
  } catch {
    return null;
  }
}

export function getConvertTargets(
  filename: string,
  strictLocal: boolean
): TargetOption[] {
  const ext = getExtension(filename);
  const category = classifyExtension(ext);

  if (category === "image" || category === "heic") {
    const targets: TargetOption[] = [
      { value: "png", label: "PNG", location: "browser", description: "Lossless + transparansi" },
      { value: "jpeg", label: "JPEG", location: "browser", description: "Foto ukuran ringkas" },
      { value: "webp", label: "WebP", location: "browser", description: "Optimal untuk web" },
      { value: "avif", label: "AVIF", location: "browser", description: "Kompresi generasi baru" },
      {
        value: "svg",
        label: "SVG (Vector Trace)",
        location: "browser",
        description: "Tracing raster ke vektor SVG",
        warning:
          "Vector tracing optimal untuk logo, ikon, dan ilustrasi datar — foto kompleks dapat menghasilkan ukuran besar.",
      },
      { value: "ico", label: "ICO (Favicon)", location: "browser", description: "Ikon Windows / browser" },
      {
        value: "favicon-pack",
        label: "Favicon Pack (.zip)",
        location: "browser",
        description: "Bundle favicon.ico + ikon 16px–512px + webmanifest",
      },
      { value: "pdf", label: "PDF", location: "browser", description: "Dokumen PDF satu halaman" },
      { value: "base64", label: "Base64 / Data URI (.txt)", location: "browser", description: "String siap pakai CSS/HTML" },
    ];
    return targets.filter((t) => t.value !== ext && !(ext === "jpg" && t.value === "jpeg"));
  }

  if (category === "svg") {
    return [
      { value: "png", label: "PNG", location: "browser", description: "Render raster resolusi tinggi" },
      { value: "jpeg", label: "JPEG", location: "browser", description: "Render raster latar putih" },
      { value: "webp", label: "WebP", location: "browser", description: "Render raster untuk web" },
      { value: "svg-optimized", label: "SVG (SVGO Optimized)", location: "browser", description: "Bersihkan path & metadata SVG" },
      { value: "pdf", label: "PDF", location: "browser", description: "Ekspor SVG ke halaman PDF" },
      { value: "base64", label: "Base64 / Data URI (.txt)", location: "browser", description: "Data URI untuk CSS/HTML" },
    ];
  }

  if (category === "pdf") {
    const list: TargetOption[] = [
      { value: "png-zip", label: "PNG per Halaman (.zip)", location: "browser", description: "Render tiap halaman PDF di browser" },
      { value: "jpeg-zip", label: "JPEG per Halaman (.zip)", location: "browser", description: "Render tiap halaman PDF ke JPEG" },
      { value: "txt", label: "TXT (Ekstrak Teks)", location: "browser", description: "Ambil teks dari PDF berbasis teks" },
    ];
    if (!strictLocal) {
      list.push({
        value: "docx",
        label: "DOCX (Word)",
        location: "cloud",
        description: "Paragraf & tabel asli via pdf2docx; maks 50 MB, tanpa OCR",
      });
    }
    return list;
  }

  if (category === "document") {
    if (strictLocal) {
      if (ext === "md" || ext === "markdown") {
        return [
          { value: "html", label: "HTML", location: "browser", description: "Render Markdown ke HTML di browser" },
          { value: "txt", label: "TXT", location: "browser", description: "Plain text" },
        ];
      }
      return [];
    }

    const targets: TargetOption[] = [
      { value: "pdf", label: "PDF", location: "cloud", description: "Konversi presisi via LibreOffice Worker + R2" },
      { value: "html", label: "HTML", location: "cloud", description: "Ekspor ke halaman HTML" },
      { value: "txt", label: "TXT", location: "cloud", description: "Ekstrak teks polos" },
    ];
    if (ext === "md" || ext === "markdown" || ext === "html" || ext === "htm" || ext === "txt") {
      targets.push({ value: "docx", label: "DOCX", location: "cloud", description: "Konversi ke Microsoft Word" });
    }
    if (ext === "xlsx") {
      targets.push({ value: "csv", label: "CSV", location: "cloud", description: "Ekspor lembar kerja ke CSV" });
    }
    return targets.filter((t) => t.value !== ext);
  }

  if (category === "data") {
    const targets: TargetOption[] = [
      { value: "json", label: "JSON", location: "browser", description: "Format objek terstruktur" },
      { value: "csv", label: "CSV", location: "browser", description: "Tabel koma-terpisah" },
      { value: "yaml", label: "YAML", location: "browser", description: "Konfigurasi terbaca manusia" },
      { value: "xml", label: "XML", location: "browser", description: "Dokumen markup terstruktur" },
      { value: "xlsx", label: "XLSX (Excel)", location: "browser", description: "Workbook Excel (.xlsx)" },
    ];
    return targets.filter((t) => t.value !== ext);
  }

  return [
    { value: "zip", label: "ZIP Archive (.zip)", location: "browser", description: "Kemas file menjadi arsip ZIP" },
    { value: "tar.gz", label: "TAR.GZ Archive (.tar.gz)", location: "browser", description: "Arsip terkompresi Gzip" },
  ];
}

export function getCompressLocation(
  filename: string,
  archiveMode: "auto" | "zip" | "tar.gz"
): ProcessingLocation {
  if (archiveMode === "zip" || archiveMode === "tar.gz") {
    return "browser";
  }
  const ext = getExtension(filename);
  const category = classifyExtension(ext);
  if (category === "pdf" || category === "document") {
    return "cloud";
  }
  return "browser";
}

export interface SeoPairInfo {
  slug: string;
  title: string;
  sourceLabel: string;
  targetLabel: string;
  description: string;
  defaultTab: "convert" | "compress" | "pdf" | "data";
  presetTarget?: string;
  modeNote: string;
  accept?: string;
  dropzoneTitle: string;
  dropzoneHint: string;
  toolKind: "svg-trace" | "image" | "document" | "data";
}

export const SEO_CONVERSION_PAIRS: SeoPairInfo[] = [
  {
    slug: "png-to-svg",
    title: "Convert PNG ke SVG (Vector Tracing)",
    sourceLabel: "PNG",
    targetLabel: "SVG",
    description:
      "Ubah gambar PNG menjadi grafik vektor SVG secara langsung di browser dengan opsi Monochrome/Color dan optimasi SVGO.",
    defaultTab: "convert",
    presetTarget: "svg",
    modeNote: "Diproses 100% di browser tanpa mengirim gambar ke server.",
    accept: ".png,.jpg,.jpeg,.webp,.bmp,.gif",
    dropzoneTitle: "Tarik & lepas PNG, JPG, atau WebP untuk di-trace ke SVG",
    dropzoneHint:
      "Optimal untuk logo, ikon, dan ilustrasi datar. Otomatis di-trace dan dioptimasi dengan SVGO di browser.",
    toolKind: "svg-trace",
  },
  {
    slug: "png-to-webp",
    title: "Convert PNG ke WebP / AVIF / JPEG",
    sourceLabel: "PNG",
    targetLabel: "WebP",
    description:
      "Konversi gambar PNG ke format WebP, AVIF, atau JPEG yang jauh lebih ringan untuk website dengan kontrol kualitas.",
    defaultTab: "convert",
    presetTarget: "webp",
    modeNote: "Diproses 100% di browser.",
    accept: ".png,.jpg,.jpeg,.webp,.avif,.bmp,.gif,.tiff",
    dropzoneTitle: "Tarik & lepas gambar PNG atau foto untuk diubah ke WebP",
    dropzoneHint:
      "Atur kualitas output, crop rasio (1:1, 16:9, OG 1200×630), atau max lebar sebelum download.",
    toolKind: "image",
  },
  {
    slug: "heic-to-jpg",
    title: "Convert HEIC (iPhone) ke JPEG / PNG",
    sourceLabel: "HEIC",
    targetLabel: "JPEG",
    description:
      "Ubah foto HEIC/HEIF dari perangkat iPhone/iPad menjadi JPEG, PNG, atau WebP secara instan di browser.",
    defaultTab: "convert",
    presetTarget: "jpeg",
    modeNote: "Diproses 100% di browser.",
    accept: ".heic,.heif,.jpg,.jpeg,.png",
    dropzoneTitle: "Tarik & lepas foto HEIC / HEIF dari iPhone untuk diubah ke JPEG",
    dropzoneHint:
      "Konversi foto HEIC secara massal (batch) langsung di browser Anda.",
    toolKind: "image",
  },
  {
    slug: "docx-to-pdf",
    title: "Convert DOCX ke PDF (Presisi Layout)",
    sourceLabel: "DOCX",
    targetLabel: "PDF",
    description:
      "Konversi dokumen Microsoft Word (DOCX/DOC/ODT/RTF) menjadi PDF dengan layout rapi melalui LibreOffice Worker dan Cloudflare R2 sementara.",
    defaultTab: "convert",
    presetTarget: "pdf",
    modeNote: "Diproses via Worker terisolasi & Cloudflare R2 (auto-hapus).",
    accept: ".docx,.doc,.odt,.rtf,.xlsx,.pptx,.md,.html,.txt",
    dropzoneTitle: "Tarik & lepas file DOCX, DOC, ODT, PPTX, atau XLSX ke PDF",
    dropzoneHint:
      "Mendukung konversi ke PDF, HTML, dan TXT melalui LibreOffice Worker dengan penyimpanan sementara R2.",
    toolKind: "document",
  },
  {
    slug: "svg-to-png",
    title: "Convert SVG ke PNG / JPEG / Favicon Pack",
    sourceLabel: "SVG",
    targetLabel: "PNG",
    description:
      "Render file vektor SVG menjadi PNG, JPEG, WebP, atau generate Favicon Pack lengkap dalam satu klik.",
    defaultTab: "convert",
    presetTarget: "png",
    modeNote: "Diproses 100% di browser.",
    accept: ".svg",
    dropzoneTitle: "Tarik & lepas file vektor SVG untuk di-render ke PNG / Favicon Pack",
    dropzoneHint:
      "Render ke resolusi tajam sesuai max lebar atau ekspor paket favicon lengkap (.zip).",
    toolKind: "image",
  },
  {
    slug: "json-to-csv",
    title: "Convert JSON ↔ CSV ↔ YAML ↔ XML ↔ XLSX",
    sourceLabel: "JSON",
    targetLabel: "CSV",
    description:
      "Konversi format data terstruktur antar JSON, CSV, YAML, XML, dan Excel XLSX lengkap dengan preview tabel.",
    defaultTab: "data",
    modeNote: "Diproses 100% di browser.",
    accept: ".json,.csv,.yaml,.yml,.xml,.xlsx",
    dropzoneTitle: "Konversi JSON, CSV, YAML, XML, dan XLSX",
    dropzoneHint: "Paste data langsung atau upload file untuk melihat preview tabel instan.",
    toolKind: "data",
  },
];
