"use client";

import * as React from "react";
import {
  AlertTriangle,
  Archive,
  Braces,
  CheckCircle2,
  Cloud,
  Download,
  Eye,
  FileImage,
  FileText,
  FolderArchive,
  Loader2,
  QrCode,
  ShieldCheck,
  Trash2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { BeforeAfterSlider } from "@/components/before-after-slider";
import { ShareModal } from "@/components/share-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useWorkspace } from "@/components/workspace-context";
import dynamic from "next/dynamic";
import type { CompressionLevelPreset } from "@/lib/engines/archive-engine";
import type { StructuredFormat } from "@/lib/engines/data-engine";
import type { AspectPreset, SvgTraceMode } from "@/lib/engines/image-engine";

// Engine berat dimuat saat aksi dipakai, bukan di chunk awal setiap rute.
const archiveEngine = () => import("@/lib/engines/archive-engine");
const dataEngine = () => import("@/lib/engines/data-engine");
const exifEngine = () => import("@/lib/engines/exif-engine");
const imageEngine = () => import("@/lib/engines/image-engine");
const pdfEngine = () => import("@/lib/engines/pdf-engine");

const DataToolsPanel = dynamic(() =>
  import("@/components/workspace/data-tools-panel").then((mod) => mod.DataToolsPanel)
);
const PdfToolsPanel = dynamic(() =>
  import("@/components/workspace/pdf-tools-panel").then((mod) => mod.PdfToolsPanel)
);
import {
  classifyExtension,
  detectMagicFormat,
  getCompressLocation,
  getConvertTargets,
  isBlockedExecutable,
  type TargetOption,
} from "@/lib/formats";
import { cn, formatBytes, formatSavingsPercent, getExtension, stripExtension } from "@/lib/utils";
import { type JobStatus, type ProcessingLocation, type WorkspaceTab } from "@/types/common";

type CompressSubMode = "smart" | "zip" | "tar.gz" | "strip-exif";

interface QueueItem {
  id: string;
  file: File;
  sourcePreviewUrl?: string;
  detectedSignature: string | null;
  targetFormat: string;
  availableTargets: TargetOption[];
  status: JobStatus;
  progressText?: string;
  error?: string;
  resultBlob?: Blob;
  resultUrl?: string;
  resultFilename?: string;
  resultSize?: number;
  serverJobId?: string;
  shareToken?: string;
  expiresAt?: number;
  showCompare?: boolean;
}

const TABS: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
  { id: "convert", label: "Convert", icon: <FileImage className="h-4 w-4" /> },
  { id: "compress", label: "Compress", icon: <Archive className="h-4 w-4" /> },
  { id: "pdf", label: "PDF Tools", icon: <FileText className="h-4 w-4" /> },
  { id: "data", label: "Data", icon: <Braces className="h-4 w-4" /> },
];

export function FileWorkspace({
  initialTab,
  initialPresetTarget,
  hideTabs = false,
  accept,
  dropzoneTitle,
  dropzoneHint,
  toolKind,
}: {
  initialTab?: WorkspaceTab;
  initialPresetTarget?: string | null;
  hideTabs?: boolean;
  accept?: string;
  dropzoneTitle?: string;
  dropzoneHint?: string;
  toolKind?: "svg-trace" | "image" | "document" | "data" | "compress-all";
}): React.ReactElement {
  const {
    activeTab,
    setActiveTab,
    strictLocal,
    setStrictLocal,
    preferredTarget,
    setPreferredTarget,
  } = useWorkspace();

  const currentTab: WorkspaceTab =
    hideTabs && initialTab ? initialTab : activeTab;

  React.useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab, setActiveTab]);

  React.useEffect(() => {
    if (initialPresetTarget !== undefined) {
      setPreferredTarget(initialPresetTarget);
    }
  }, [initialPresetTarget, setPreferredTarget]);

  const [queue, setQueue] = React.useState<QueueItem[]>([]);
  const [isDragging, setIsDragging] = React.useState(false);
  const [globalNotice, setGlobalNotice] = React.useState<string | null>(null);

  // Convert options
  const [quality, setQuality] = React.useState<number>(85);
  const [aspectPreset, setAspectPreset] = React.useState<AspectPreset>("original");
  const [maxWidth, setMaxWidth] = React.useState<string>("");
  const [svgMode, setSvgMode] = React.useState<SvgTraceMode>("color");
  const [svgDetail, setSvgDetail] = React.useState<"low" | "medium" | "high">("medium");

  // Compress options
  const [compressMode, setCompressMode] = React.useState<CompressSubMode>("smart");
  const [pdfDpiPreset, setPdfDpiPreset] = React.useState<"screen" | "ebook" | "printer">("ebook");
  const [archiveLevel, setArchiveLevel] = React.useState<CompressionLevelPreset>("normal");

  // Share modal
  const [shareModalData, setShareModalData] = React.useState<{
    open: boolean;
    url: string;
    filename: string;
    expiresAt?: number;
  }>({ open: false, url: "", filename: "" });

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const getEffectiveTarget = React.useCallback(
    (item: QueueItem): { targets: TargetOption[]; targetFormat: string } => {
      const targets = getConvertTargets(item.file.name, strictLocal);
      const preferred =
        preferredTarget && targets.some((t) => t.value === preferredTarget)
          ? preferredTarget
          : undefined;
      const stillValid = targets.some((t) => t.value === item.targetFormat);
      return {
        targets,
        targetFormat: stillValid
          ? item.targetFormat
          : (preferred ?? targets[0]?.value ?? "zip"),
      };
    },
    [preferredTarget, strictLocal]
  );

  const addFiles = React.useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      setGlobalNotice(null);
      const nextItems: QueueItem[] = [];
      const rejected: string[] = [];

      for (const file of incoming) {
        if (isBlockedExecutable(file.name)) {
          rejected.push(`${file.name} (file executable ditolak)`);
          continue;
        }
        const sig = await detectMagicFormat(file);
        if (sig === "exe" || sig === "elf") {
          rejected.push(`${file.name} (signature executable terdeteksi)`);
          continue;
        }

        const targets = getConvertTargets(file.name, strictLocal);
        const defaultTarget =
          (preferredTarget && targets.find((t) => t.value === preferredTarget)?.value) ||
          targets[0]?.value ||
          "zip";

        const cat = classifyExtension(getExtension(file.name));
        const sourcePreviewUrl =
          cat === "image" || cat === "svg" ? URL.createObjectURL(file) : undefined;

        nextItems.push({
          id: crypto.randomUUID(),
          file,
          sourcePreviewUrl,
          detectedSignature: sig,
          targetFormat: defaultTarget,
          availableTargets: targets,
          status: "idle",
        });
      }

      if (rejected.length > 0) {
        setGlobalNotice(`Ditolak: ${rejected.join(", ")}`);
      }
      if (nextItems.length > 0) {
        setQueue((prev) => [...prev, ...nextItems]);
      }
    },
    [preferredTarget, strictLocal]
  );

  // Support Ctrl+V paste gambar di workspace
  React.useEffect(() => {
    const handlePaste = (e: ClipboardEvent): void => {
      if (activeTab !== "convert" && activeTab !== "compress") return;
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        void addFiles(files);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [activeTab, addFiles]);

  const updateItem = (id: string, patch: Partial<QueueItem>): void => {
    setQueue((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string): void => {
    setQueue((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.sourcePreviewUrl) URL.revokeObjectURL(target.sourcePreviewUrl);
      if (target?.resultUrl && target.resultUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.resultUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const runServerJob = async (
    item: QueueItem,
    action: "convert" | "compress",
    targetFormat: string
  ): Promise<void> => {
    if (strictLocal) {
      throw new Error(
        "Strict Local Mode aktif. Matikan toggle 'Local Only' di header untuk memakai Cloudflare R2 + Worker."
      );
    }

    updateItem(item.id, { status: "uploading", progressText: "Mengunggah ke R2..." });

    const presignRes = await fetch("/api/uploads/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: item.file.name,
        contentType: item.file.type || "application/octet-stream",
        size: item.file.size,
      }),
    });
    if (!presignRes.ok) {
      const err = (await presignRes.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || "Gagal meminta upload URL");
    }

    const presign = (await presignRes.json()) as {
      jobId: string;
      objectKey: string;
      uploadUrl: string;
    };

    const putRes = await fetch(presign.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": item.file.type || "application/octet-stream",
      },
      body: item.file,
    });
    if (!putRes.ok) {
      throw new Error("Gagal mengunggah file ke storage");
    }

    updateItem(item.id, {
      status: "processing",
      progressText: "Memproses di Worker...",
      serverJobId: presign.jobId,
    });

    const jobRes = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobId: presign.jobId,
        inputKey: presign.objectKey,
        inputFilename: item.file.name,
        inputSize: item.file.size,
        action,
        targetFormat,
        options: action === "compress" ? { qualityPreset: pdfDpiPreset } : {},
      }),
    });

    const jobData = (await jobRes.json()) as {
      error?: string;
      downloadUrl?: string;
      outputFilename?: string;
      outputSize?: number;
      shareToken?: string;
      expiresAt?: number;
    };

    if (!jobRes.ok || !jobData.downloadUrl) {
      throw new Error(jobData.error || "Pemrosesan server gagal");
    }

    updateItem(item.id, {
      status: "completed",
      progressText: "Selesai",
      resultUrl: jobData.downloadUrl,
      resultFilename: jobData.outputFilename || `${stripExtension(item.file.name)}.${targetFormat}`,
      resultSize: jobData.outputSize,
      shareToken: jobData.shareToken,
      expiresAt: jobData.expiresAt,
    });
  };

  const processSingleItem = async (item: QueueItem): Promise<void> => {
    updateItem(item.id, {
      status: "processing",
      error: undefined,
      progressText: "Memproses...",
    });

    try {
      const ext = getExtension(item.file.name);
      const cat = classifyExtension(ext);
      const parsedMaxWidth = maxWidth.trim() ? Number.parseInt(maxWidth, 10) : undefined;

      if (currentTab === "compress") {
        if (compressMode === "strip-exif") {
          const { stripFileMetadata } = await exifEngine();
          const stripped = await stripFileMetadata(item.file);
          const url = URL.createObjectURL(stripped.blob);
          updateItem(item.id, {
            status: "completed",
            progressText: stripped.summary,
            resultBlob: stripped.blob,
            resultUrl: url,
            resultFilename: stripped.filename,
            resultSize: stripped.blob.size,
          });
          return;
        }

        if (compressMode === "zip" || compressMode === "tar.gz") {
          const { compressFilesToArchive } = await archiveEngine();
          const blob = await compressFilesToArchive([item.file], compressMode, archiveLevel);
          const url = URL.createObjectURL(blob);
          updateItem(item.id, {
            status: "completed",
            progressText: "Selesai dikompres",
            resultBlob: blob,
            resultUrl: url,
            resultFilename: `${stripExtension(item.file.name)}.${compressMode}`,
            resultSize: blob.size,
          });
          return;
        }

        // Smart compress
        if (cat === "image" || cat === "svg" || cat === "heic") {
          const { compressImageFile } = await imageEngine();
          const compressed = await compressImageFile(item.file, quality, parsedMaxWidth);
          const url = URL.createObjectURL(compressed.blob);
          updateItem(item.id, {
            status: "completed",
            progressText: "Selesai di browser",
            resultBlob: compressed.blob,
            resultUrl: url,
            resultFilename: compressed.filename,
            resultSize: compressed.blob.size,
            showCompare: cat !== "svg",
          });
          return;
        }

        if (cat === "pdf") {
          await runServerJob(item, "compress", "pdf");
          return;
        }

        // Fallback untuk file lain: arsipkan menjadi .zip
        const { compressFilesToArchive } = await archiveEngine();
        const zipBlob = await compressFilesToArchive([item.file], "zip", archiveLevel);
        const url = URL.createObjectURL(zipBlob);
        updateItem(item.id, {
          status: "completed",
          progressText: "Dikemas ke ZIP",
          resultBlob: zipBlob,
          resultUrl: url,
          resultFilename: `${item.file.name}.zip`,
          resultSize: zipBlob.size,
        });
        return;
      }

      // Mode Convert
      const { targets: effectiveTargets, targetFormat: target } = getEffectiveTarget(item);
      const selectedTargetObj = effectiveTargets.find((t) => t.value === target);

      if (target === "zip" || target === "tar.gz") {
        const { compressFilesToArchive } = await archiveEngine();
        const blob = await compressFilesToArchive([item.file], target, archiveLevel);
        updateItem(item.id, {
          status: "completed",
          progressText: "Selesai",
          resultBlob: blob,
          resultUrl: URL.createObjectURL(blob),
          resultFilename: `${stripExtension(item.file.name)}.${target}`,
          resultSize: blob.size,
        });
        return;
      }

      if (selectedTargetObj?.location === "cloud") {
        await runServerJob(item, "convert", target);
        return;
      }

      // Client-side conversions
      if (cat === "image" || cat === "svg" || cat === "heic") {
        const { convertImageFile } = await imageEngine();
        const res = await convertImageFile(item.file, target, {
          quality,
          maxWidth: parsedMaxWidth,
          aspectPreset,
          svgTraceMode: svgMode,
          svgDetail,
        });
        const url = URL.createObjectURL(res.blob);
        updateItem(item.id, {
          status: "completed",
          progressText: "Selesai di browser",
          resultBlob: res.blob,
          resultUrl: url,
          resultFilename: res.filename,
          resultSize: res.blob.size,
        });
        return;
      }

      if (cat === "pdf") {
        if (target === "png-zip" || target === "jpeg-zip") {
          const fmt = target === "png-zip" ? "png" : "jpeg";
          const { convertPdfToImagesZip } = await pdfEngine();
          const zipBlob = await convertPdfToImagesZip(item.file, fmt);
          updateItem(item.id, {
            status: "completed",
            progressText: "Selesai di browser",
            resultBlob: zipBlob,
            resultUrl: URL.createObjectURL(zipBlob),
            resultFilename: `${stripExtension(item.file.name)}-${fmt}.zip`,
            resultSize: zipBlob.size,
          });
          return;
        }
        if (target === "txt") {
          const { extractPdfText } = await pdfEngine();
          const txtBlob = await extractPdfText(item.file);
          updateItem(item.id, {
            status: "completed",
            progressText: "Teks diekstrak",
            resultBlob: txtBlob,
            resultUrl: URL.createObjectURL(txtBlob),
            resultFilename: `${stripExtension(item.file.name)}.txt`,
            resultSize: txtBlob.size,
          });
          return;
        }
      }

      if (cat === "document" && (ext === "md" || ext === "markdown")) {
        const raw = await item.file.text();
        if (target === "html") {
          const { markdownToHtmlLocal } = await dataEngine();
          const html = markdownToHtmlLocal(raw, item.file.name);
          const blob = new Blob([html], { type: "text/html;charset=utf-8" });
          updateItem(item.id, {
            status: "completed",
            progressText: "Selesai di browser",
            resultBlob: blob,
            resultUrl: URL.createObjectURL(blob),
            resultFilename: `${stripExtension(item.file.name)}.html`,
            resultSize: blob.size,
          });
          return;
        }
        if (target === "txt") {
          const blob = new Blob([raw], { type: "text/plain;charset=utf-8" });
          updateItem(item.id, {
            status: "completed",
            progressText: "Selesai di browser",
            resultBlob: blob,
            resultUrl: URL.createObjectURL(blob),
            resultFilename: `${stripExtension(item.file.name)}.txt`,
            resultSize: blob.size,
          });
          return;
        }
      }

      if (cat === "data") {
        const srcFmt: StructuredFormat =
          ext === "yml" || ext === "yaml"
            ? "yaml"
            : ext === "csv"
              ? "csv"
              : ext === "xml"
                ? "xml"
                : ext === "xlsx"
                  ? "xlsx"
                  : "json";
        const input =
          srcFmt === "xlsx" ? new Uint8Array(await item.file.arrayBuffer()) : await item.file.text();
        const { parseStructuredInput, serializeStructuredOutput } = await dataEngine();
        const parsed = parseStructuredInput(input, srcFmt);
        const out = serializeStructuredOutput(parsed, target as StructuredFormat);
        updateItem(item.id, {
          status: "completed",
          progressText: "Selesai di browser",
          resultBlob: out.blob,
          resultUrl: URL.createObjectURL(out.blob),
          resultFilename: `${stripExtension(item.file.name)}.${target}`,
          resultSize: out.blob.size,
        });
        return;
      }

      throw new Error(`Kombinasi ${ext.toUpperCase()} → ${target.toUpperCase()} belum tersedia.`);
    } catch (err) {
      updateItem(item.id, {
        status: "error",
        error: err instanceof Error ? err.message : "Pemrosesan gagal",
        progressText: undefined,
      });
    }
  };

  const handleProcessAll = async (): Promise<void> => {
    for (const item of queue) {
      if (item.status === "idle" || item.status === "error") {
        await processSingleItem(item);
      }
    }
  };

  const handleCombineImagesToPdf = async (): Promise<void> => {
    const imageFiles = queue
      .filter((i) => {
        const cat = classifyExtension(getExtension(i.file.name));
        return cat === "image" || cat === "svg" || cat === "heic";
      })
      .map((i) => i.file);
    if (imageFiles.length === 0) return;

    try {
      const { imagesToPdfBlob } = await imageEngine();
      const pdfBlob = await imagesToPdfBlob(imageFiles);
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "enifiles-combined-images.pdf";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setGlobalNotice(err instanceof Error ? err.message : "Gagal menggabung gambar ke PDF");
    }
  };

  const handleBundleAllToArchive = async (fmt: "zip" | "tar.gz"): Promise<void> => {
    if (queue.length === 0) return;
    try {
      const { compressFilesToArchive } = await archiveEngine();
      const blob = await compressFilesToArchive(
        queue.map((q) => q.file),
        fmt,
        archiveLevel
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `enifiles-bundle.${fmt}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setGlobalNotice(err instanceof Error ? err.message : "Gagal membuat arsip batch");
    }
  };

  const handleDownloadAllResultsZip = async (): Promise<void> => {
    const completedLocal = queue.filter((q) => q.status === "completed" && q.resultBlob);
    if (completedLocal.length === 0) return;

    const files = completedLocal.map(
      (q) => new File([q.resultBlob!], q.resultFilename || q.file.name)
    );
    const { compressFilesToArchive } = await archiveEngine();
    const zipBlob = await compressFilesToArchive(files, "zip", "normal");
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "enifiles-results.zip";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDeleteFromServer = async (item: QueueItem): Promise<void> => {
    if (!item.serverJobId) return;
    await fetch(`/api/jobs/${item.serverJobId}`, { method: "DELETE" }).catch(() => undefined);
    removeItem(item.id);
  };

  const imageCount = queue.filter((q) => {
    const cat = classifyExtension(getExtension(q.file.name));
    return cat === "image" || cat === "svg" || cat === "heic";
  }).length;
  const completedWithBlobCount = queue.filter(
    (q) => q.status === "completed" && q.resultBlob
  ).length;

  const processingCount = queue.filter(
    (q) => q.status === "processing" || q.status === "uploading"
  ).length;
  const failedCount = queue.filter((q) => q.status === "error").length;
  const liveMessage =
    processingCount > 0
      ? `Memproses ${processingCount} file.`
      : failedCount > 0
        ? `${failedCount} file gagal diproses.`
        : completedWithBlobCount > 0
          ? `${completedWithBlobCount} file selesai diproses.`
          : "";

  const getItemLocation = (item: QueueItem): ProcessingLocation => {
    if (currentTab === "compress") {
      if (compressMode === "strip-exif") return "browser";
      return getCompressLocation(
        item.file.name,
        compressMode === "zip" || compressMode === "tar.gz" ? compressMode : "auto"
      );
    }
    const { targets, targetFormat } = getEffectiveTarget(item);
    return targets.find((t) => t.value === targetFormat)?.location ?? "browser";
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher (hanya di workspace utama) */}
      {!hideTabs && (
        <div
          role="tablist"
          aria-label="Mode Workspace EniFiles"
          className="inline-flex flex-wrap gap-1.5 rounded-xl bg-surface p-1.5"
        >
          {TABS.map((tab, index) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`workspace-tab-${tab.id}`}
                role="tab"
                type="button"
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                aria-controls={`workspace-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") {
                    e.preventDefault();
                    const next = TABS[(index + 1) % TABS.length]!;
                    setActiveTab(next.id);
                    document.getElementById(`workspace-tab-${next.id}`)?.focus();
                  } else if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    const prev = TABS[(index - 1 + TABS.length) % TABS.length]!;
                    setActiveTab(prev.id);
                    document.getElementById(`workspace-tab-${prev.id}`)?.focus();
                  } else if (e.key === "Home") {
                    e.preventDefault();
                    setActiveTab(TABS[0]!.id);
                    document.getElementById(`workspace-tab-${TABS[0]!.id}`)?.focus();
                  } else if (e.key === "End") {
                    e.preventDefault();
                    const last = TABS[TABS.length - 1]!;
                    setActiveTab(last.id);
                    document.getElementById(`workspace-tab-${last.id}`)?.focus();
                  }
                }}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-lg px-4 font-mono text-xs uppercase transition-colors cursor-pointer",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  active
                    ? "bg-accent-soft text-accent-hover"
                    : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                )}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      <div
        role={!hideTabs ? "tabpanel" : undefined}
        id={!hideTabs ? `workspace-panel-${currentTab}` : undefined}
        aria-labelledby={!hideTabs ? `workspace-tab-${currentTab}` : undefined}
        className="space-y-6"
      >
        <p role="status" aria-live="polite" className="sr-only">
          {liveMessage}
        </p>

      {/* Quick Compression Mode Selector untuk /compress */}
      {toolKind === "compress-all" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              {
                id: "smart",
                title: "Smart Compress",
                desc: "Otomatis optimasi Gambar & PDF",
              },
              {
                id: "zip",
                title: "Arsip .ZIP",
                desc: "Bungkus semua file jadi ZIP",
              },
              {
                id: "tar.gz",
                title: "Arsip .TAR.GZ",
                desc: "Kompresi Gzip untuk banyak file",
              },
              {
                id: "strip-exif",
                title: "Hapus EXIF & Metadata",
                desc: "Bersihkan GPS foto & info PDF",
              },
            ] as const
          ).map((mode) => {
            const active = compressMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setCompressMode(mode.id)}
                className={cn(
                  "rounded-xl p-4 text-left transition-colors cursor-pointer",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  active
                    ? "bg-accent-soft"
                    : "bg-surface-muted hover:bg-surface"
                )}
              >
                <div
                  className={cn(
                    "text-sm font-semibold",
                    active ? "text-accent-hover" : "text-foreground"
                  )}
                >
                  {mode.title}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{mode.desc}</div>
              </button>
            );
          })}
        </div>
      )}

      {strictLocal && toolKind === "document" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-warning-bg px-4 py-3 text-sm text-warning">
          <span>
            <strong>Strict Local Mode aktif:</strong> Konversi DOCX/Office → PDF membutuhkan
            Cloud R2 + LibreOffice Worker.
          </span>
          <Button variant="secondary" size="sm" onClick={() => setStrictLocal(false)}>
            Aktifkan Hybrid Mode
          </Button>
        </div>
      )}

      {strictLocal && toolKind !== "document" && (
        <div className="flex items-center gap-2.5 rounded-xl bg-success-bg px-4 py-3 text-sm text-success">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            <strong>Strict Local Mode aktif:</strong> Semua proses dikunci di browser Anda
            (0 byte dikirim ke server/R2).
          </span>
        </div>
      )}

      {currentTab === "pdf" && <PdfToolsPanel />}
      {currentTab === "data" && <DataToolsPanel />}

        {(currentTab === "convert" || currentTab === "compress") && (
          <>
            {/* Unified Dropzone */}
            <Card
              className={cn(
                "border border-dashed p-8 text-center transition-colors sm:p-10",
                isDragging
                  ? "border-accent bg-accent-soft"
                  : "border-border-strong/50 bg-surface hover:border-accent/60"
              )}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void addFiles(e.dataTransfer.files);
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={accept}
                multiple
                onChange={(e) => {
                  if (e.target.files) void addFiles(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
              <div className="mx-auto flex max-w-lg flex-col items-center gap-3">
                <h2 className="inline-flex items-center justify-center gap-2.5 text-lg font-semibold tracking-tight text-foreground">
                  <UploadCloud className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                  <span>
                    {dropzoneTitle ??
                      (currentTab === "convert"
                        ? "Tarik & lepas file apa saja untuk dikonversi"
                        : compressMode === "zip"
                          ? "Tarik & lepas file apa saja untuk dikemas menjadi .ZIP"
                          : compressMode === "tar.gz"
                            ? "Tarik & lepas file apa saja untuk dikemas menjadi .TAR.GZ"
                            : compressMode === "strip-exif"
                              ? "Tarik & lepas foto atau PDF untuk menghapus metadata/EXIF"
                              : "Tarik & lepas gambar, PDF, atau file untuk dikompresi")}
                  </span>
                </h2>
                <p className="text-sm text-muted-foreground">
                  {dropzoneHint ?? (
                    <>
                      Mendukung gambar (PNG, JPG, WebP, AVIF, HEIC, SVG), dokumen (DOCX, XLSX, PPTX,
                      MD, PDF), data (CSV, JSON, YAML, XML), hingga arsip ZIP/TAR.GZ. Anda juga bisa
                      paste gambar (<kbd className="rounded border border-border px-1.5 py-0.5 text-xs">Ctrl+V</kbd>).
                    </>
                  )}
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-3">
                  <Button variant="primary" onClick={() => fileInputRef.current?.click()}>
                    Pilih File dari Perangkat
                  </Button>
                </div>
              </div>
            </Card>

            {globalNotice && (
              <div role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger">
                {globalNotice}
              </div>
            )}

          {/* Contextual Controls */}
          <Card variant="muted" className="p-4 sm:p-5">
            {currentTab === "convert" && toolKind === "document" ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    Pipeline Dokumen: LibreOffice + pdf2docx + Cloudflare R2
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Format didukung: DOCX, DOC, ODT, RTF, XLSX, PPTX, MD, HTML, TXT → PDF / HTML / TXT.
                    PDF → DOCX memakai pdf2docx (maks 50 MB; PDF scan butuh OCR lebih dulu).
                    File sementara otomatis terhapus dari storage setelah TTL.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="accent">Output Default: PDF</Badge>
                  <Badge variant="outline">Auto-Hapus 1 Jam</Badge>
                </div>
              </div>
            ) : currentTab === "convert" && toolKind === "svg-trace" ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="conv-svg-mode" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Mode Warna Vector Tracing
                  </label>
                  <Select
                    id="conv-svg-mode"
                    value={svgMode}
                    onChange={(e) => setSvgMode(e.target.value as SvgTraceMode)}
                  >
                    <option value="color">Color (Multi-warna)</option>
                    <option value="mono">Monochrome (Hitam-Putih)</option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="conv-svg-detail" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Tingkat Detail Path
                  </label>
                  <Select
                    id="conv-svg-detail"
                    value={svgDetail}
                    onChange={(e) =>
                      setSvgDetail(e.target.value as "low" | "medium" | "high")
                    }
                  >
                    <option value="low">Low (Path Sederhana)</option>
                    <option value="medium">Medium (Seimbang)</option>
                    <option value="high">High (Detail Tinggi)</option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="conv-aspect" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Crop / Rasio
                  </label>
                  <Select
                    id="conv-aspect"
                    value={aspectPreset}
                    onChange={(e) => setAspectPreset(e.target.value as AspectPreset)}
                  >
                    <option value="original">Asli (Original)</option>
                    <option value="1:1">1:1 (Square)</option>
                    <option value="16:9">16:9 (Widescreen)</option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="conv-maxw" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Max Lebar Trace (px)
                  </label>
                  <Input
                    id="conv-maxw"
                    type="number"
                    min={16}
                    max={2048}
                    placeholder="Default: 1024"
                    value={maxWidth}
                    onChange={(e) => setMaxWidth(e.target.value)}
                  />
                </div>
              </div>
            ) : currentTab === "convert" ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="conv-quality" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Kualitas Output ({quality}%)
                  </label>
                  <input
                    id="conv-quality"
                    type="range"
                    min={10}
                    max={100}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="h-11 w-full cursor-pointer accent-accent"
                  />
                </div>

                <div>
                  <label htmlFor="conv-aspect" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Crop / Rasio Gambar
                  </label>
                  <Select
                    id="conv-aspect"
                    value={aspectPreset}
                    onChange={(e) => setAspectPreset(e.target.value as AspectPreset)}
                  >
                    <option value="original">Asli (Original)</option>
                    <option value="1:1">1:1 (Square)</option>
                    <option value="16:9">16:9 (Widescreen)</option>
                    <option value="og-1200x630">OG Image (1200×630)</option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="conv-maxw" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Max Lebar (px, opsional)
                  </label>
                  <Input
                    id="conv-maxw"
                    type="number"
                    min={16}
                    max={8000}
                    placeholder="Contoh: 1920"
                    value={maxWidth}
                    onChange={(e) => setMaxWidth(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="conv-svg" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Tracing SVG (PNG/JPG → SVG)
                  </label>
                  <div className="flex gap-2">
                    <Select
                      id="conv-svg"
                      value={svgMode}
                      onChange={(e) => setSvgMode(e.target.value as SvgTraceMode)}
                    >
                      <option value="color">Color</option>
                      <option value="mono">Monochrome</option>
                    </Select>
                    <Select
                      aria-label="Detail SVG"
                      value={svgDetail}
                      onChange={(e) =>
                        setSvgDetail(e.target.value as "low" | "medium" | "high")
                      }
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </Select>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="comp-mode" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Metode Kompresi
                  </label>
                  <Select
                    id="comp-mode"
                    value={compressMode}
                    onChange={(e) => setCompressMode(e.target.value as CompressSubMode)}
                  >
                    <option value="smart">Smart Compress (Per Jenis File)</option>
                    <option value="zip">Universal Archive (.zip)</option>
                    <option value="tar.gz">Universal Archive (.tar.gz)</option>
                    <option value="strip-exif">Hapus EXIF &amp; Metadata Saja</option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="comp-quality" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Kualitas Gambar ({quality}%)
                  </label>
                  <input
                    id="comp-quality"
                    type="range"
                    min={10}
                    max={100}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="h-11 w-full cursor-pointer accent-accent"
                  />
                </div>

                <div>
                  <label htmlFor="comp-pdf" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Preset Kompresi PDF
                  </label>
                  <Select
                    id="comp-pdf"
                    value={pdfDpiPreset}
                    onChange={(e) =>
                      setPdfDpiPreset(e.target.value as "screen" | "ebook" | "printer")
                    }
                  >
                    <option value="screen">Smallest (72 dpi)</option>
                    <option value="ebook">Balanced (150 dpi)</option>
                    <option value="printer">High Quality (300 dpi)</option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="comp-zip" className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Level Arsip ZIP / TAR.GZ
                  </label>
                  <Select
                    id="comp-zip"
                    value={archiveLevel}
                    onChange={(e) => setArchiveLevel(e.target.value as CompressionLevelPreset)}
                  >
                    <option value="fast">Fast</option>
                    <option value="normal">Normal</option>
                    <option value="best">Best (Terkecil)</option>
                  </Select>
                </div>
              </div>
            )}
          </Card>

          {/* Queue & Batch Actions */}
          {queue.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-medium text-foreground">
                  Antrian File ({queue.length})
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {imageCount >= 2 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleCombineImagesToPdf()}
                    >
                      <FileText className="h-4 w-4" />
                      Gabung Gambar → PDF
                    </Button>
                  )}

                  {queue.length >= 2 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void handleBundleAllToArchive(
                          compressMode === "tar.gz" ? "tar.gz" : "zip"
                        )
                      }
                    >
                      <FolderArchive className="h-4 w-4" />
                      Arsipkan Semua ({compressMode === "tar.gz" ? ".tar.gz" : ".zip"})
                    </Button>
                  )}

                  {completedWithBlobCount >= 2 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleDownloadAllResultsZip()}
                    >
                      <Download className="h-4 w-4" />
                      Download All (.zip)
                    </Button>
                  )}

                  <Button
                    variant="primary"
                    size="sm"
                    aria-busy={processingCount > 0}
                    onClick={() => void handleProcessAll()}
                  >
                    {currentTab === "convert" ? "Convert Semua" : "Compress Semua"}
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      queue.forEach((q) => {
                        if (q.sourcePreviewUrl) URL.revokeObjectURL(q.sourcePreviewUrl);
                        if (q.resultUrl && q.resultUrl.startsWith("blob:")) {
                          URL.revokeObjectURL(q.resultUrl);
                        }
                      });
                      setQueue([]);
                    }}
                  >
                    Bersihkan
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                {queue.map((item) => {
                  const location = getItemLocation(item);
                  const { targets: availableTargets, targetFormat: activeTargetFormat } =
                    getEffectiveTarget(item);
                  const targetObj = availableTargets.find(
                    (t) => t.value === activeTargetFormat
                  );
                  const isImageLike =
                    classifyExtension(getExtension(item.file.name)) === "image" ||
                    classifyExtension(getExtension(item.file.name)) === "svg";

                  return (
                    <Card key={item.id} className="p-4">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        {/* File Identity */}
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-xs font-bold uppercase text-muted-foreground">
                            {getExtension(item.file.name).slice(0, 4) || "FILE"}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {item.file.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="text-muted-foreground">
                                {formatBytes(item.file.size)}
                              </span>
                              {item.resultSize !== undefined && (
                                <>
                                  <span className="text-muted-foreground">→</span>
                                  <span className="font-semibold text-foreground">
                                    {formatBytes(item.resultSize)}
                                  </span>
                                  <Badge variant="success">
                                    {formatSavingsPercent(item.file.size, item.resultSize)}
                                  </Badge>
                                </>
                              )}
                              <Badge variant={location === "browser" ? "success" : "accent"}>
                                {location === "browser" ? (
                                  <>
                                    <ShieldCheck className="h-3 w-3" />
                                    Browser (Privat)
                                  </>
                                ) : (
                                  <>
                                    <Cloud className="h-3 w-3" />
                                    Cloud R2 (Auto-hapus)
                                  </>
                                )}
                              </Badge>
                            </div>
                          </div>
                        </div>

                        {/* Target & Actions */}
                        <div className="flex flex-wrap items-center gap-2">
                          {currentTab === "convert" && availableTargets.length > 0 && (
                            <div className="flex items-center gap-2">
                              <Select
                                aria-label={`Format target untuk ${item.file.name}`}
                                value={activeTargetFormat}
                                onChange={(e) =>
                                  updateItem(item.id, {
                                    targetFormat: e.target.value,
                                    status: "idle",
                                    error: undefined,
                                  })
                                }
                                className="w-48"
                              >
                                {availableTargets.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    → {opt.label}
                                  </option>
                                ))}
                              </Select>

                              {queue.length > 1 && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Terapkan format target ini ke item sejenis"
                                  onClick={() => {
                                    const chosen = activeTargetFormat;
                                    setQueue((prev) =>
                                      prev.map((other) =>
                                        getConvertTargets(other.file.name, strictLocal).some(
                                          (t) => t.value === chosen
                                        )
                                          ? { ...other, targetFormat: chosen }
                                          : other
                                      )
                                    );
                                  }}
                                >
                                  Terapkan ke semua
                                </Button>
                              )}
                            </div>
                          )}

                          {item.status === "idle" || item.status === "error" ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => void processSingleItem(item)}
                            >
                              {currentTab === "convert" ? "Convert" : "Compress"}
                            </Button>
                          ) : null}

                          {item.status === "uploading" || item.status === "processing" ? (
                            <Badge variant="accent">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              {item.progressText || "Memproses..."}
                            </Badge>
                          ) : null}

                          {item.status === "completed" && item.resultUrl && (
                            <>
                              {isImageLike &&
                                item.sourcePreviewUrl &&
                                item.resultBlob &&
                                item.resultBlob.type.startsWith("image/") && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() =>
                                      updateItem(item.id, { showCompare: !item.showCompare })
                                    }
                                  >
                                    <Eye className="h-4 w-4" />
                                    {item.showCompare ? "Tutup Slider" : "Bandingkan"}
                                  </Button>
                                )}

                              {item.shareToken && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() =>
                                    setShareModalData({
                                      open: true,
                                      url: `${window.location.origin}/api/share/${item.shareToken}`,
                                      filename: item.resultFilename || item.file.name,
                                      expiresAt: item.expiresAt,
                                    })
                                  }
                                >
                                  <QrCode className="h-4 w-4" />
                                  Share QR
                                </Button>
                              )}

                              <a
                                href={item.resultUrl}
                                download={item.resultFilename}
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent-solid px-4 py-2 text-sm font-medium text-accent-foreground shadow-sm transition-colors hover:bg-accent-solid-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                              >
                                <Download className="h-4 w-4" />
                                Download
                              </a>
                            </>
                          )}

                          {item.serverJobId ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Hapus langsung dari Cloudflare R2"
                              aria-label="Hapus dari server R2"
                              onClick={() => void handleDeleteFromServer(item)}
                            >
                              <Trash2 className="h-4 w-4 text-danger" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Hapus dari antrian"
                              onClick={() => removeItem(item.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Contextual Warning (mis. PNG -> SVG) */}
                      {currentTab === "convert" && targetObj?.warning && (
                        <div className="mt-3 flex items-start gap-2 rounded-lg bg-warning-bg px-3 py-2 text-xs text-warning">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{targetObj.warning}</span>
                        </div>
                      )}

                      {/* Status Messages */}
                      {item.status === "completed" && item.progressText && (
                        <div className="mt-3 flex items-center gap-2 text-xs text-success">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {item.progressText}, <strong>{item.resultFilename}</strong>
                          </span>
                        </div>
                      )}

                      {item.status === "error" && item.error && (
                        <div className="mt-3 flex items-start gap-2 rounded-lg bg-danger-bg px-3 py-2 text-xs text-danger">
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{item.error}</span>
                        </div>
                      )}

                      {/* Before/After Visual Slider */}
                      {item.showCompare && item.sourcePreviewUrl && item.resultUrl && (
                        <div className="mt-4">
                          <BeforeAfterSlider
                            beforeUrl={item.sourcePreviewUrl}
                            afterUrl={item.resultUrl}
                            beforeSize={item.file.size}
                            afterSize={item.resultSize ?? item.file.size}
                          />
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
      </div>

      <ShareModal
        open={shareModalData.open}
        onClose={() => setShareModalData((prev) => ({ ...prev, open: false }))}
        shareUrl={shareModalData.url}
        filename={shareModalData.filename}
        expiresAt={shareModalData.expiresAt}
      />
    </div>
  );
}
