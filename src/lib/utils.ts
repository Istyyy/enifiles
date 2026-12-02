import { type ClassValue } from "@/types/common";

export function cn(...inputs: ClassValue[]): string {
  return inputs.filter(Boolean).join(" ");
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"] as const;
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** idx;
  const unit = units[idx] ?? "B";
  return `${value >= 100 || idx === 0 ? Math.round(value) : value.toFixed(1)} ${unit}`;
}

export function formatSavingsPercent(beforeBytes: number, afterBytes: number): string {
  if (beforeBytes <= 0) return "0%";
  const diff = ((beforeBytes - afterBytes) / beforeBytes) * 100;
  if (Math.abs(diff) < 0.5) return "0%";
  const rounded = Math.round(diff);
  return rounded > 0 ? `-${rounded}%` : `+${Math.abs(rounded)}%`;
}

export function stripExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot <= 0) return filename;
  return filename.slice(0, lastDot);
}

export function getExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot <= 0 || lastDot === filename.length - 1) return "";
  return filename.slice(lastDot + 1).toLowerCase();
}
