"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Command, FileCode2, Moon, ShieldCheck, ShieldOff, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { useWorkspace } from "@/components/workspace-context";
import { cn } from "@/lib/utils";

const emptySubscribe = (): (() => void) => () => {};

export function Header(): React.ReactElement {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const {
    strictLocal,
    toggleStrictLocal,
    openCommandPalette,
    setActiveTab,
    setPreferredTarget,
  } = useWorkspace();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const navItems = [
    { href: "/convert/png-to-svg", label: "PNG → SVG" },
    { href: "/convert/docx-to-pdf", label: "DOCX → PDF" },
    { href: "/compress", label: "Compress All" },
    { href: "/pdf-tools", label: "PDF Tools" },
    { href: "/data", label: "Data" },
  ] as const;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-4 lg:gap-6">
          <Link
            href="/"
            onClick={() => {
              setActiveTab("convert");
              setPreferredTarget(null);
            }}
            className="flex min-h-11 items-center gap-2.5 rounded-lg px-1 text-foreground transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/25 bg-accent-soft text-accent">
              <FileCode2 className="h-5 w-5" />
            </span>
            <span className="text-base font-bold tracking-tight">EniFiles</span>
          </Link>

          <nav aria-label="Navigasi Utama" className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:px-3",
                    isActive
                      ? "bg-accent-soft text-accent"
                      : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openCommandPalette}
            aria-label="Buka Command Palette (Ctrl+K)"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer"
          >
            <Command className="h-4 w-4" />
            <span className="hidden lg:inline">Cari Alat</span>
            <kbd className="hidden rounded border border-border bg-surface-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground lg:inline">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleStrictLocal}
            aria-pressed={strictLocal}
            title={
              strictLocal
                ? "Strict Local Mode Aktif: 0 byte dikirim ke server"
                : "Hybrid Mode: File ringan di browser, dokumen berat via cloud R2 sementara"
            }
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              strictLocal
                ? "border-success/30 bg-success-bg text-success"
                : "border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            )}
          >
            {strictLocal ? (
              <ShieldCheck className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldOff className="h-4 w-4 shrink-0" />
            )}
            <span className="hidden lg:inline">
              {strictLocal ? "Local Only" : "Hybrid"}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              mounted && theme === "light"
                ? "Ganti ke mode gelap"
                : "Ganti ke mode terang"
            }
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-surface text-warning transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer"
          >
            {mounted && theme === "light" ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
