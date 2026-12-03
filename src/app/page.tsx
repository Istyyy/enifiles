import * as React from "react";
import { Archive, Cloud, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { FileWorkspace } from "@/components/workspace/file-workspace";
import { type WorkspaceTab } from "@/types/common";

interface HomePageProps {
  searchParams: Promise<{ tab?: string }>;
}

const VALID_TABS = new Set<WorkspaceTab>(["convert", "compress", "pdf", "data"]);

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
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">
          Calm Technical File Workspace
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
      <section className="mt-16 grid gap-6 md:grid-cols-3">
        <Card className="p-6">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-success/30 bg-success-bg text-success">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold tracking-tight text-foreground">
            Privat di Browser
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Konversi gambar, PNG → SVG, EXIF stripper, PDF organizer, data JSON/CSV, dan ZIP
            berjalan lokal tanpa mengunggah file ke server.
          </p>
        </Card>

        <Card className="p-6">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-accent/25 bg-accent-soft text-accent">
            <Cloud className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold tracking-tight text-foreground">
            Cloudflare R2 Ephemeral
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Konversi dokumen berat (DOCX → PDF, compress PDF) memakai worker terisolasi dan
            bucket R2 privat yang terhapus otomatis setelah TTL.
          </p>
        </Card>

        <Card className="p-6">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-muted text-foreground">
            <Archive className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold tracking-tight text-foreground">
            Compress All Files
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Kompres gambar dengan Before/After slider, perkecil PDF dengan preset DPI, atau
            kemas banyak file apa pun menjadi `.zip` / `.tar.gz`.
          </p>
        </Card>
      </section>
    </div>
  );
}
