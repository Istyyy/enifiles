import * as React from "react";
import { Archive, Cloud, ShieldCheck } from "lucide-react";
import { FileWorkspace } from "@/components/workspace/file-workspace";
import { type WorkspaceTab } from "@/types/common";

interface HomePageProps {
  searchParams: Promise<{ tab?: string }>;
}

const VALID_TABS = new Set<WorkspaceTab>(["convert", "compress", "pdf", "data"]);

// Flat numbered rows instead of three identical cards: the three points are
// equally weighted facts, so they need no card shell, only a mono index for
// scanning (R-14, R-05).
const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "Privat di Browser",
    body: "Konversi gambar, PNG ke SVG, EXIF stripper, PDF organizer, data JSON/CSV, dan ZIP berjalan lokal tanpa mengunggah file ke server.",
  },
  {
    icon: Cloud,
    title: "Cloudflare R2 Ephemeral",
    body: "Konversi dokumen berat (DOCX ke PDF, compress PDF) memakai worker terisolasi dan bucket R2 privat yang terhapus otomatis setelah TTL.",
  },
  {
    icon: Archive,
    title: "Compress All Files",
    body: "Kompres gambar dengan Before/After slider, perkecil PDF dengan preset DPI, atau kemas banyak file apa pun menjadi .zip atau .tar.gz.",
  },
] as const;

export default async function HomePage({
  searchParams,
}: HomePageProps): Promise<React.ReactElement> {
  const params = await searchParams;
  const initialTab =
    params.tab && VALID_TABS.has(params.tab as WorkspaceTab)
      ? (params.tab as WorkspaceTab)
      : undefined;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      {/* Hero */}
      <section className="mb-10 max-w-3xl space-y-4">
        <p className="font-mono text-xs font-medium uppercase text-accent">
          File Workspace
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
          Convert &amp; Compress Semua File dalam Satu Tempat
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
          Ubah gambar (PNG, JPEG, WebP, AVIF, HEIC, SVG), dokumen (DOCX, XLSX, PPTX, PDF),
          format data, dan kompres ukuran file tanpa iklan atau batas yang membingungkan.
        </p>
      </section>

      {/* Unified Interactive Workspace */}
      <FileWorkspace initialTab={initialTab ?? "convert"} initialPresetTarget={null} />

      {/* Architecture Highlights */}
      <section className="mt-16 grid gap-8 md:grid-cols-3">
        {HIGHLIGHTS.map((item, index) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="space-y-2">
              <div className="flex items-center gap-2 font-mono text-xs uppercase text-muted-foreground">
                <span>{String(index + 1).padStart(2, "0")}</span>
                <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {item.body}
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
