import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DataToolsPanel } from "@/components/workspace/data-tools-panel";

export const metadata: Metadata = {
  title: "Data Converter: CSV, JSON, YAML, XML & XLSX",
  description:
    "Konversi format data terstruktur antara JSON, CSV, YAML, XML, dan Excel XLSX secara instan di browser lengkap dengan preview tabel.",
};

export default function DataPage(): React.ReactElement {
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
          Structured Data Tools
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Data Converter (JSON · CSV · YAML · XML · XLSX)
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Paste data mentah atau unggah file untuk mengonversi format data terstruktur beserta
          preview tabel, diproses 100% di browser.
        </p>
      </section>

      <DataToolsPanel />
    </div>
  );
}
