import * as React from "react";
import Link from "next/link";

export function Footer(): React.ReactElement {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">EniFiles</p>
          <p className="text-xs text-muted-foreground">
            Konversi &amp; kompresi file dengan pemrosesan hibrida: privat di browser,
            atau cloud sementara Cloudflare R2 (auto-delete).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <Link
            href="/convert/png-to-svg"
            className="text-accent hover:underline"
          >
            PNG ke SVG
          </Link>
          <Link
            href="/convert/png-to-webp"
            className="text-accent hover:underline"
          >
            PNG ke WebP
          </Link>
          <Link
            href="/convert/docx-to-pdf"
            className="text-accent hover:underline"
          >
            DOCX ke PDF
          </Link>
          <Link
            href="/compress"
            className="text-accent hover:underline"
          >
            Compress Files
          </Link>
          <Link
            href="/pdf-tools"
            className="text-accent hover:underline"
          >
            PDF Tools
          </Link>
          <Link
            href="/data"
            className="text-accent hover:underline"
          >
            Data Converter
          </Link>
        </div>
      </div>
    </footer>
  );
}
