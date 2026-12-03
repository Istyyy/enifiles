import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FileWorkspace } from "@/components/workspace/file-workspace";

export const metadata: Metadata = {
  title: "Compress All Files: Gambar, PDF, ZIP & EXIF Stripper",
  description:
    "Kompres foto, kecilkan ukuran PDF, hapus EXIF/metadata, dan kemas semua file menjadi ZIP atau TAR.GZ secara cepat dan privat.",
};

export default function CompressPage(): React.ReactElement {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 font-mono text-xs uppercase text-accent hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Semua Alat
        </Link>
      </div>

      <section className="mb-10 max-w-3xl space-y-4">
        <p className="font-mono text-xs font-medium uppercase text-accent">
          Universal Compressor
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Compress All Files
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Kompres gambar dengan Before/After slider, perkecil PDF dengan preset DPI, hapus
          metadata EXIF, atau bungkus banyak file apa pun ke `.zip` dan `.tar.gz`.
        </p>
      </section>

      <FileWorkspace
        initialTab="compress"
        initialPresetTarget={null}
        hideTabs
        toolKind="compress-all"
      />
    </div>
  );
}
