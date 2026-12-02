"use client";

import * as React from "react";
import { ArrowLeftRight, Check, Copy, Download, ShieldCheck, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import {
  parseStructuredInput,
  serializeStructuredOutput,
  type StructuredFormat,
} from "@/lib/engines/data-engine";
import { getExtension, stripExtension } from "@/lib/utils";

const FORMATS: Array<{ value: StructuredFormat; label: string }> = [
  { value: "json", label: "JSON" },
  { value: "csv", label: "CSV" },
  { value: "yaml", label: "YAML" },
  { value: "xml", label: "XML" },
  { value: "xlsx", label: "XLSX (Excel)" },
];

const SAMPLE_JSON = `[
  { "id": 1, "nama": "EniFiles", "kategori": "Converter", "mode": "Browser" },
  { "id": 2, "nama": "Cloudflare R2", "kategori": "Storage", "mode": "Ephemeral" }
]`;

export function DataToolsPanel(): React.ReactElement {
  const [sourceFormat, setSourceFormat] = React.useState<StructuredFormat>("json");
  const [targetFormat, setTargetFormat] = React.useState<StructuredFormat>("csv");
  const [rawText, setRawText] = React.useState<string>(SAMPLE_JSON);
  const [binaryInput, setBinaryInput] = React.useState<Uint8Array | null>(null);
  const [baseName, setBaseName] = React.useState<string>("enifiles-data");
  const [copied, setCopied] = React.useState(false);

  const fileRef = React.useRef<HTMLInputElement>(null);

  const conversion = React.useMemo(() => {
    try {
      const input = sourceFormat === "xlsx" && binaryInput ? binaryInput : rawText;
      const parsed = parseStructuredInput(input, sourceFormat);
      const result = serializeStructuredOutput(parsed, targetFormat);
      return {
        outputText: result.textPreview,
        previewRows: result.rows.slice(0, 10),
        outputBlob: result.blob,
        error: null as string | null,
      };
    } catch (err) {
      return {
        outputText: "",
        previewRows: [] as Array<Record<string, unknown>>,
        outputBlob: null as Blob | null,
        error: err instanceof Error ? err.message : "Gagal mengonversi format data",
      };
    }
  }, [binaryInput, rawText, sourceFormat, targetFormat]);

  const { outputText, previewRows, outputBlob, error } = conversion;

  const handleFileUpload = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    const ext = getExtension(file.name);
    setBaseName(stripExtension(file.name));

    if (ext === "xlsx") {
      const buf = new Uint8Array(await file.arrayBuffer());
      setBinaryInput(buf);
      setSourceFormat("xlsx");
      setRawText(`[File Excel dimuat: ${file.name}]`);
      return;
    }

    const mapped: StructuredFormat =
      ext === "csv"
        ? "csv"
        : ext === "yaml" || ext === "yml"
          ? "yaml"
          : ext === "xml"
            ? "xml"
            : "json";
    setBinaryInput(null);
    setSourceFormat(mapped);
    setRawText(await file.text());
  };

  const handleDownload = (): void => {
    if (!outputBlob) return;
    const url = URL.createObjectURL(outputBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${baseName}.${targetFormat}`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopy = async (): Promise<void> => {
    if (!outputText) return;
    await navigator.clipboard.writeText(outputText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const tableHeaders = React.useMemo(() => {
    if (previewRows.length === 0) return [];
    const set = new Set<string>();
    for (const row of previewRows) {
      for (const k of Object.keys(row)) set.add(k);
    }
    return Array.from(set).slice(0, 8);
  }, [previewRows]);

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Structured Data Converter
          </h2>
          <p className="text-xs text-muted-foreground">
            Konversi instan CSV ↔ JSON ↔ YAML ↔ XML ↔ XLSX beserta preview tabel.
          </p>
        </div>
        <Badge variant="success">
          <ShieldCheck className="h-3.5 w-3.5" />
          100% di Browser (Privat)
        </Badge>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="data-source" className="mb-1.5 block text-xs font-medium text-muted-foreground">
            Format Sumber
          </label>
          <Select
            id="data-source"
            value={sourceFormat}
            onChange={(e) => setSourceFormat(e.target.value as StructuredFormat)}
          >
            {FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
        </div>

        <Button
          variant="secondary"
          size="icon"
          aria-label="Tukar format sumber dan target"
          onClick={() => {
            if (sourceFormat === "xlsx") return;
            const prevSrc = sourceFormat;
            setSourceFormat(targetFormat);
            setTargetFormat(prevSrc);
            if (outputText && targetFormat !== "xlsx") {
              setRawText(outputText);
            }
          }}
        >
          <ArrowLeftRight className="h-4 w-4" />
        </Button>

        <div>
          <label htmlFor="data-target" className="mb-1.5 block text-xs font-medium text-muted-foreground">
            Format Target
          </label>
          <Select
            id="data-target"
            value={targetFormat}
            onChange={(e) => setTargetFormat(e.target.value as StructuredFormat)}
          >
            {FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,.yaml,.yml,.xml,.xlsx"
            onChange={(e) => void handleFileUpload(e.target.files?.[0])}
            className="hidden"
          />
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" />
            Upload File
          </Button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-danger/30 bg-danger-bg px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="data-input-text" className="text-xs font-medium text-muted-foreground">
            Input ({sourceFormat.toUpperCase()})
          </label>
          <textarea
            id="data-input-text"
            value={rawText}
            onChange={(e) => {
              setBinaryInput(null);
              setRawText(e.target.value);
            }}
            rows={11}
            spellCheck={false}
            className="w-full rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="data-output-text" className="text-xs font-medium text-muted-foreground">
              Output ({targetFormat.toUpperCase()})
            </label>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => void handleCopy()} disabled={!outputText}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Disalin" : "Salin"}
              </Button>
              <Button variant="primary" size="sm" onClick={handleDownload} disabled={!outputBlob}>
                <Download className="h-3.5 w-3.5" />
                Download
              </Button>
            </div>
          </div>
          <textarea
            id="data-output-text"
            readOnly
            value={outputText}
            rows={11}
            spellCheck={false}
            className="w-full rounded-lg border border-border bg-surface-muted p-3 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
      </div>

      {tableHeaders.length > 0 && (
        <div className="mt-6 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Preview Tabel (maks. 10 baris pertama)
          </p>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-surface-muted text-muted-foreground">
                <tr>
                  {tableHeaders.map((h) => (
                    <th key={h} className="border-b border-border px-3 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {previewRows.map((row, idx) => (
                  <tr key={idx}>
                    {tableHeaders.map((h) => {
                      const val = row[h];
                      const display =
                        val === null || val === undefined
                          ? ""
                          : typeof val === "object"
                            ? JSON.stringify(val)
                            : String(val);
                      return (
                        <td key={h} className="max-w-48 truncate px-3 py-2 text-foreground">
                          {display}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
}
