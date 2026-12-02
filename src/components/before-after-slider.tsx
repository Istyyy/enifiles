"use client";

import * as React from "react";
import { formatBytes, formatSavingsPercent } from "@/lib/utils";

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeSize: number;
  afterSize: number;
  beforeLabel?: string;
  afterLabel?: string;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeSize,
  afterSize,
  beforeLabel = "Asli",
  afterLabel = "Hasil",
}: BeforeAfterSliderProps): React.ReactElement {
  const [position, setPosition] = React.useState(50);

  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface-muted p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-muted-foreground">
          {beforeLabel}: <strong className="text-foreground">{formatBytes(beforeSize)}</strong>
        </span>
        <span className="rounded-md border border-success/30 bg-success-bg px-2 py-0.5 font-semibold text-success">
          {formatSavingsPercent(beforeSize, afterSize)}
        </span>
        <span className="font-medium text-muted-foreground">
          {afterLabel}: <strong className="text-foreground">{formatBytes(afterSize)}</strong>
        </span>
      </div>

      <div className="relative h-64 w-full overflow-hidden rounded-lg border border-border bg-background select-none">
        {/* After image (full width) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={afterUrl}
          alt={afterLabel}
          className="h-full w-full object-contain"
        />

        {/* Before image clipped by slider position */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={beforeUrl}
            alt={beforeLabel}
            className="h-full w-full object-contain"
          />
        </div>

        {/* Vertical divider line */}
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-accent"
          style={{ left: `${position}%` }}
        >
          <div className="absolute top-1/2 -left-3 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-accent bg-surface text-xs font-bold text-accent shadow-sm">
            ↔
          </div>
        </div>

        <span className="pointer-events-none absolute top-2 left-2 rounded-md bg-background/85 px-2 py-0.5 text-xs font-medium text-foreground backdrop-blur">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute top-2 right-2 rounded-md bg-background/85 px-2 py-0.5 text-xs font-medium text-foreground backdrop-blur">
          {afterLabel}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <label htmlFor="ba-slider" className="text-xs font-medium text-muted-foreground">
          Geser Pembanding
        </label>
        <input
          id="ba-slider"
          type="range"
          min={0}
          max={100}
          value={position}
          onChange={(e) => setPosition(Number(e.target.value))}
          className="h-2 flex-1 cursor-pointer accent-accent"
        />
      </div>
    </div>
  );
}
