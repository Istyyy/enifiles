"use client";

import * as React from "react";
import { Check, Copy, QrCode, X } from "lucide-react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useModalFocus } from "@/lib/use-modal-focus";

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  shareUrl: string;
  filename: string;
  expiresAt?: number;
}

export function ShareModal({
  open,
  onClose,
  shareUrl,
  filename,
  expiresAt,
}: ShareModalProps): React.ReactElement | null {
  const [qrDataUrl, setQrDataUrl] = React.useState<string>("");
  const [copied, setCopied] = React.useState(false);
  const [copyError, setCopyError] = React.useState<string | null>(null);
  const panelRef = useModalFocus<HTMLDivElement>(open, onClose);

  React.useEffect(() => {
    if (!open || !shareUrl) return;
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [open, shareUrl]);

  if (!open) return null;

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyError(null);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError("Penyalinan otomatis diblokir browser. Salin manual dari kolom URL di bawah.");
    }
  };

  const expiryText = expiresAt
    ? new Date(expiresAt).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "1 jam";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-xl bg-surface p-6 shadow-md focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <Badge variant="accent" className="mb-2">
              <QrCode className="h-3.5 w-3.5" />
              Expiring Share Link
            </Badge>
            <h3
              id="share-modal-title"
              className="text-base font-semibold tracking-tight text-foreground"
            >
              {filename}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Link sementara berlaku hingga {expiryText} sebelum dihapus otomatis dari R2.
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Tutup modal bagikan"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="mt-5 flex justify-center rounded-xl bg-white p-4">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt="QR Code Share Link" className="h-48 w-48" />
          ) : (
            <div
              role="status"
              className="flex h-48 w-48 items-center justify-center text-xs text-slate-500"
            >
              Membuat QR Code...
            </div>
          )}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {copied ? "Link tersalin ke clipboard." : ""}
        </p>

        {copyError && (
          <div role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-xs text-danger">
            {copyError}
          </div>
        )}

        <div className="mt-4 flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label="URL Share Sementara"
            className="min-h-11 flex-1 rounded-lg border border-border-strong bg-background px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <Button variant="primary" onClick={handleCopy}>
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Salin
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
