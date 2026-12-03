import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FileWorkspace } from "@/components/workspace/file-workspace";
import { SEO_CONVERSION_PAIRS } from "@/lib/formats";

interface ConvertPairPageProps {
  params: Promise<{ pair: string }>;
}

export function generateStaticParams(): Array<{ pair: string }> {
  return SEO_CONVERSION_PAIRS.map((item) => ({ pair: item.slug }));
}

export async function generateMetadata({
  params,
}: ConvertPairPageProps): Promise<Metadata> {
  const { pair } = await params;
  const info = SEO_CONVERSION_PAIRS.find((p) => p.slug === pair);
  if (!info) {
    return { title: "Konversi File" };
  }
  return {
    title: info.title,
    description: info.description,
  };
}

export default async function ConvertPairPage({
  params,
}: ConvertPairPageProps): Promise<React.ReactElement> {
  const { pair } = await params;
  const info = SEO_CONVERSION_PAIRS.find((p) => p.slug === pair);
  if (!info) {
    notFound();
  }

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
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">
            {info.sourceLabel} → {info.targetLabel}
          </Badge>
          <Badge variant="outline">{info.modeNote}</Badge>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {info.title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {info.description}
        </p>
      </section>

      <FileWorkspace
        initialTab={info.defaultTab}
        initialPresetTarget={info.presetTarget ?? null}
        hideTabs
        accept={info.accept}
        dropzoneTitle={info.dropzoneTitle}
        dropzoneHint={info.dropzoneHint}
        toolKind={info.toolKind}
      />
    </div>
  );
}
