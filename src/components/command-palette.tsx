"use client";

import * as React from "react";
import { Search, ArrowRight, FileImage, FileText, Archive, Braces, Shield, X } from "lucide-react";
import { type WorkspaceTab } from "@/types/common";
import { cn } from "@/lib/utils";
import { useModalFocus } from "@/lib/use-modal-focus";

export interface CommandItem {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  tab: WorkspaceTab;
  presetTarget?: string;
  category: "Convert" | "Compress" | "PDF Tools" | "Data" | "Privacy";
}

export const COMMAND_ITEMS: CommandItem[] = [
  {
    id: "png-to-svg",
    label: "PNG / JPG → SVG (Vector Trace)",
    description: "Trace gambar raster menjadi vektor SVG di browser",
    keywords: ["png", "jpg", "svg", "vector", "trace"],
    tab: "convert",
    presetTarget: "svg",
    category: "Convert",
  },
  {
    id: "image-to-webp",
    label: "Image → WebP / AVIF / JPEG / PNG",
    description: "Konversi foto & gambar antar format modern",
    keywords: ["png", "jpeg", "jpg", "webp", "avif", "heic", "foto", "image"],
    tab: "convert",
    presetTarget: "webp",
    category: "Convert",
  },
  {
    id: "favicon-pack",
    label: "Logo → Favicon & App Icon Pack (.zip)",
    description: "Generate favicon.ico dan ikon 16px–512px sekaligus",
    keywords: ["favicon", "ico", "icon", "logo", "app"],
    tab: "convert",
    presetTarget: "favicon-pack",
    category: "Convert",
  },
  {
    id: "docx-to-pdf",
    label: "DOCX / Office → PDF",
    description: "Konversi dokumen Word, Excel, PowerPoint, atau Markdown ke PDF",
    keywords: ["docx", "word", "pdf", "xlsx", "pptx", "markdown", "dokumen"],
    tab: "convert",
    presetTarget: "pdf",
    category: "Convert",
  },
  {
    id: "compress-image",
    label: "Compress Gambar (Before/After Preview)",
    description: "Kecilkan ukuran PNG, JPEG, WebP dengan slider pembanding",
    keywords: ["compress", "kompres", "image", "foto", "kecilkan", "slider"],
    tab: "compress",
    category: "Compress",
  },
  {
    id: "compress-pdf",
    label: "Compress PDF (Screen / Ebook / Printer)",
    description: "Kompres ukuran PDF dengan preset DPI via cloud worker",
    keywords: ["compress", "pdf", "dpi", "kecilkan"],
    tab: "compress",
    category: "Compress",
  },
  {
    id: "compress-zip",
    label: "Compress All Files → ZIP / TAR.GZ",
    description: "Arsipkan banyak file apa pun menjadi satu arsip terkompresi",
    keywords: ["zip", "tar", "gz", "archive", "all files", "kompres"],
    tab: "compress",
    category: "Compress",
  },
  {
    id: "pdf-organizer",
    label: "PDF Merge, Split, Reorder & Rotate",
    description: "Atur ulang, gabung, putar, atau pisahkan halaman PDF di browser",
    keywords: ["pdf", "merge", "split", "reorder", "rotate", "gabung", "halaman"],
    tab: "pdf",
    category: "PDF Tools",
  },
  {
    id: "exif-stripper",
    label: "Hapus EXIF & Metadata File",
    description: "Bersihkan GPS lokasi, info kamera, dan author dokumen",
    keywords: ["exif", "metadata", "gps", "privasi", "strip", "hapus"],
    tab: "compress",
    category: "Privacy",
  },
  {
    id: "data-converter",
    label: "CSV ↔ JSON ↔ YAML ↔ XML ↔ XLSX",
    description: "Konversi format data terstruktur beserta preview tabel",
    keywords: ["csv", "json", "yaml", "xml", "xlsx", "excel", "data"],
    tab: "data",
    category: "Data",
  },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectCommand: (item: CommandItem) => void;
}

const categoryIcons: Record<CommandItem["category"], React.ReactNode> = {
  Convert: <FileImage className="h-4 w-4 text-accent" />,
  Compress: <Archive className="h-4 w-4 text-accent" />,
  "PDF Tools": <FileText className="h-4 w-4 text-accent" />,
  Data: <Braces className="h-4 w-4 text-accent" />,
  Privacy: <Shield className="h-4 w-4 text-success" />,
};

export function CommandPalette({
  open,
  onClose,
  onSelectCommand,
}: CommandPaletteProps): React.ReactElement | null {
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const panelRef = useModalFocus<HTMLDivElement>(open, onClose);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMAND_ITEMS;
    return COMMAND_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
    );
  }, [query]);

  const activeOptionId = filtered[activeIndex]
    ? `command-option-${filtered[activeIndex].id}`
    : undefined;

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
      );
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const chosen = filtered[activeIndex];
      if (chosen) {
        onSelectCommand(chosen);
        onClose();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-16 sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="w-full max-w-xl overflow-hidden rounded-xl bg-surface shadow-md focus:outline-none"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Ketik format atau aksi (mis. png to svg, docx, compress, exif)..."
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-list"
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            className="min-h-8 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Command Palette"
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul id="command-palette-list" className="max-h-80 overflow-y-auto p-2" role="listbox">
          {filtered.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-muted-foreground">
              Tidak ada aksi yang cocok untuk &ldquo;{query}&rdquo;.
            </li>
          ) : (
            filtered.map((item, index) => {
              const isActive = index === activeIndex;
              return (
                <li key={item.id} role="presentation">
                  <button
                    type="button"
                    role="option"
                    id={`command-option-${item.id}`}
                    aria-selected={isActive}
                    onClick={() => {
                      onSelectCommand(item);
                      onClose();
                    }}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer",
                      isActive
                        ? "bg-accent-soft text-foreground"
                        : "text-foreground hover:bg-surface-muted"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-background">
                        {categoryIcons[item.category]}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{item.label}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {item.description}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono text-xs uppercase text-muted-foreground">
                        {item.category}
                      </span>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="flex items-center justify-between bg-surface-muted px-4 py-2 text-xs text-muted-foreground">
          <span>Gunakan ↑ ↓ untuk navigasi, Enter untuk pilih</span>
          <span>Esc untuk tutup</span>
        </div>
      </div>
    </div>
  );
}
