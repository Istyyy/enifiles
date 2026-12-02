"use client";

import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  FileText,
  Lock,
  Plus,
  RotateCw,
  Scissors,
  ShieldCheck,
  Trash2,
  Unlock,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/components/workspace-context";
import {
  buildEditedPdf,
  renderPdfThumbnails,
  splitPdfIntoZip,
  type PdfPageThumbnail,
} from "@/lib/engines/pdf-engine";
import { formatBytes } from "@/lib/utils";

type PdfSubMode = "organize" | "split" | "security";

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PdfToolsPanel(): React.ReactElement {
  const { strictLocal } = useWorkspace();
  const [subMode, setSubMode] = React.useState<PdfSubMode>("organize");
  const [sourceFiles, setSourceFiles] = React.useState<File[]>([]);
  const [pages, setPages] = React.useState<PdfPageThumbnail[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  // Split options
  const [splitRange, setSplitRange] = React.useState("");

  // Security options
  const [secAction, setSecAction] = React.useState<"protect-pdf" | "unlock-pdf">("protect-pdf");
  const [pdfPassword, setPdfPassword] = React.useState("");
  const [secResultUrl, setSecResultUrl] = React.useState<string | null>(null);
  const [secResultName, setSecResultName] = React.useState<string>("");

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleAddPdfFiles = async (fileList: FileList | null): Promise<void> => {
    if (!fileList || fileList.length === 0) return;
    const pdfs = Array.from(fileList).filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    if (pdfs.length === 0) {
      setError("Pilih file berformat .pdf");
      return;
    }

    setError(null);
    setStatusMessage(null);
    setLoading(true);
    try {
      const startIndex = sourceFiles.length;
      const newThumbs = await renderPdfThumbnails(pdfs, startIndex);
      setSourceFiles((prev) => [...prev, ...pdfs]);
      setPages((prev) => [...prev, ...newThumbs]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membaca file PDF");
    } finally {
      setLoading(false);
    }
  };

  const movePage = (index: number, delta: -1 | 1): void => {
    const target = index + delta;
    if (target < 0 || target >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      const current = copy[index];
      const swapped = copy[target];
      if (!current || !swapped) return prev;
      copy[index] = swapped;
      copy[target] = current;
      return copy;
    });
  };

  const rotatePage = (index: number): void => {
    setPages((prev) =>
      prev.map((p, i) =>
        i === index ? { ...p, rotation: ((p.rotation + 90) % 360) as 0 | 90 | 180 | 270 } : p
      )
    );
  };

  const deletePage = (index: number): void => {
    setPages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleExportOrganizedPdf = async (): Promise<void> => {
    if (pages.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const blob = await buildEditedPdf(sourceFiles, pages);
      triggerDownload(blob, "enifiles-organized.pdf");
      setStatusMessage(
        `Berhasil mengekspor ${pages.length} halaman (${formatBytes(blob.size)})`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyusun PDF");
    } finally {
      setLoading(false);
    }
  };

  const handleSplitPdf = async (): Promise<void> => {
    const targetFile = sourceFiles[0];
    if (!targetFile) return;
    setLoading(true);
    setError(null);
    try {
      const zipBlob = await splitPdfIntoZip(targetFile, splitRange);
      triggerDownload(zipBlob, `${targetFile.name.replace(/\.pdf$/i, "")}-split.zip`);
      setStatusMessage("Berhasil memisahkan halaman PDF ke arsip ZIP");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memecah PDF");
    } finally {
      setLoading(false);
    }
  };

  const handleSecurityProcess = async (): Promise<void> => {
    const targetFile = sourceFiles[0];
    if (!targetFile) return;
    if (strictLocal) {
      setError("Nonaktifkan Strict Local Mode untuk Protect/Unlock PDF via cloud worker.");
      return;
    }
    if (!pdfPassword.trim()) {
      setError("Masukkan password PDF terlebih dahulu.");
      return;
    }

    setLoading(true);
    setError(null);
    setSecResultUrl(null);

    try {
      const presignRes = await fetch("/api/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: targetFile.name,
          contentType: "application/pdf",
          size: targetFile.size,
        }),
      });
      if (!presignRes.ok) {
        const d = (await presignRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error || "Gagal meminta upload URL");
      }
      const presign = (await presignRes.json()) as {
        jobId: string;
        objectKey: string;
        uploadUrl: string;
      };

      const uploadRes = await fetch(presign.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
        body: targetFile,
      });
      if (!uploadRes.ok) throw new Error("Upload PDF ke storage gagal");

      const jobRes = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: presign.jobId,
          inputKey: presign.objectKey,
          inputFilename: targetFile.name,
          inputSize: targetFile.size,
          action: secAction,
          targetFormat: "pdf",
          options: { password: pdfPassword },
        }),
      });
      const jobData = (await jobRes.json()) as {
        error?: string;
        downloadUrl?: string;
        outputFilename?: string;
      };
      if (!jobRes.ok || !jobData.downloadUrl) {
        throw new Error(jobData.error || "Proses keamanan PDF gagal");
      }
      setSecResultUrl(jobData.downloadUrl);
      setSecResultName(jobData.outputFilename || "output.pdf");
      setStatusMessage("Operasi keamanan PDF selesai.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Proses keamanan PDF gagal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <Button
              variant={subMode === "organize" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setSubMode("organize")}
            >
              <FileText className="h-4 w-4" />
              Merge &amp; Reorder Halaman
            </Button>
            <Button
              variant={subMode === "split" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setSubMode("split")}
            >
              <Scissors className="h-4 w-4" />
              Split PDF
            </Button>
            <Button
              variant={subMode === "security" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setSubMode("security")}
            >
              <Lock className="h-4 w-4" />
              Protect / Unlock
            </Button>
          </div>

          <Badge variant={subMode === "security" ? "accent" : "success"}>
            <ShieldCheck className="h-3.5 w-3.5" />
            {subMode === "security"
              ? "Cloud R2 Worker (Auto-hapus 1 jam)"
              : "100% di Browser (Privat)"}
          </Badge>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple={subMode === "organize"}
            onChange={(e) => void handleAddPdfFiles(e.target.files)}
            className="hidden"
          />
          <Button
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
          >
            <Plus className="h-4 w-4" />
            {sourceFiles.length === 0 ? "Pilih File PDF" : "Tambah File PDF"}
          </Button>

          {sourceFiles.length > 0 && (
            <Button
              variant="ghost"
              onClick={() => {
                setSourceFiles([]);
                setPages([]);
                setStatusMessage(null);
                setError(null);
                setSecResultUrl(null);
              }}
            >
              <Trash2 className="h-4 w-4" />
              Reset
            </Button>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-danger/30 bg-danger-bg px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="mt-4 rounded-lg border border-success/30 bg-success-bg px-4 py-3 text-sm text-success">
            {statusMessage}
          </div>
        )}

        {subMode === "organize" && pages.length > 0 && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Total <strong className="text-foreground">{pages.length}</strong> halaman dari{" "}
                <strong className="text-foreground">{sourceFiles.length}</strong> file PDF.
              </p>
              <Button
                variant="primary"
                onClick={() => void handleExportOrganizedPdf()}
                disabled={loading}
              >
                <Download className="h-4 w-4" />
                {loading ? "Menyusun..." : "Export PDF Gabungan"}
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {pages.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex flex-col rounded-xl border border-border bg-surface-muted p-3"
                >
                  <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-lg border border-border bg-background">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.thumbnailUrl}
                      alt={`Halaman ${p.pageNumber}`}
                      style={{ transform: `rotate(${p.rotation}deg)` }}
                      className="max-h-full max-w-full object-contain transition-transform"
                    />
                    <span className="absolute top-1.5 left-1.5 rounded bg-background/85 px-1.5 py-0.5 text-xs font-semibold text-foreground backdrop-blur">
                      #{idx + 1}
                    </span>
                  </div>
                  <p className="mt-2 truncate text-xs text-muted-foreground" title={p.sourceFileName}>
                    {p.sourceFileName} (hal. {p.pageNumber})
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => movePage(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Geser ke kiri"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => rotatePage(idx)}
                      aria-label="Putar 90 derajat"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => movePage(idx, 1)}
                      disabled={idx === pages.length - 1}
                      aria-label="Geser ke kanan"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deletePage(idx)}
                      aria-label="Hapus halaman"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {subMode === "split" && sourceFiles[0] && (
          <div className="mt-6 space-y-4 rounded-xl border border-border bg-surface-muted p-4">
            <p className="text-sm text-foreground">
              File aktif: <strong>{sourceFiles[0].name}</strong> ({pages.length} halaman)
            </p>
            <div className="space-y-2">
              <label htmlFor="split-range" className="block text-xs font-medium text-muted-foreground">
                Rentang Halaman (kosongkan untuk pecah semua halaman, contoh: 1-3, 5, 8-10)
              </label>
              <Input
                id="split-range"
                placeholder="Contoh: 1-3, 5"
                value={splitRange}
                onChange={(e) => setSplitRange(e.target.value)}
              />
            </div>
            <Button
              variant="primary"
              onClick={() => void handleSplitPdf()}
              disabled={loading}
            >
              <Scissors className="h-4 w-4" />
              {loading ? "Memproses..." : "Split & Download (.zip)"}
            </Button>
          </div>
        )}

        {subMode === "security" && sourceFiles[0] && (
          <div className="mt-6 space-y-4 rounded-xl border border-border bg-surface-muted p-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={secAction === "protect-pdf" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setSecAction("protect-pdf")}
              >
                <Lock className="h-4 w-4" />
                Enkripsi / Protect PDF
              </Button>
              <Button
                variant={secAction === "unlock-pdf" ? "primary" : "secondary"}
                size="sm"
                onClick={() => setSecAction("unlock-pdf")}
              >
                <Unlock className="h-4 w-4" />
                Buka Password / Unlock PDF
              </Button>
            </div>

            <div className="space-y-2">
              <label htmlFor="pdf-password" className="block text-xs font-medium text-muted-foreground">
                {secAction === "protect-pdf"
                  ? "Password Baru untuk PDF"
                  : "Password PDF Saat Ini"}
              </label>
              <Input
                id="pdf-password"
                type="password"
                placeholder="Masukkan password..."
                value={pdfPassword}
                onChange={(e) => setPdfPassword(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                onClick={() => void handleSecurityProcess()}
                disabled={loading || strictLocal}
              >
                {loading ? "Memproses..." : "Jalankan"}
              </Button>

              {secResultUrl && (
                <a
                  href={secResultUrl}
                  download={secResultName}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-success/30 bg-success-bg px-4 text-sm font-medium text-success hover:opacity-90"
                >
                  <Download className="h-4 w-4" />
                  Download {secResultName}
                </a>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
