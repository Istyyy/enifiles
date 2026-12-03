import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PdfToolsPanel } from "@/components/workspace/pdf-tools-panel";

export const metadata: Metadata = {
  title: "PDF Tools — Merge, Split, Reorder, Rotate & Protect PDF",
  description:
    "Gabung beberapa PDF, pisah halaman ke ZIP, urutkan ulang dan putar halaman secara visual di browser, serta enkripsi atau buka password PDF.",
};

export default function PdfToolsPage(): React.ReactElement {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Semua Alat
        </Link>
      </div>

      <section className="mb-10 max-w-3xl space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">
          PDF Utility Toolkit
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          PDF Merge, Split, Reorder &amp; Security
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Atur ulang halaman, putar, gabungkan, atau pecah file PDF secara privat di browser,
          serta tambah atau hapus password PDF melalui cloud worker.
        </p>
      </section>

      <PdfToolsPanel />
    </div>
  );
}
