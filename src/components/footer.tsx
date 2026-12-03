import * as React from "react";
import Link from "next/link";

// Layout from FOOTER.md: mono uppercase top bar (brand + link columns), giant
// fading wordmark at the bottom, no dividers, no social icons (EniFiles has no
// accounts to link, so they would be dead controls, R-24/R-26).
const LINK_COLUMNS = [
  [
    { href: "/convert/png-to-svg", label: "PNG ke SVG" },
    { href: "/convert/png-to-webp", label: "PNG ke WebP" },
    { href: "/convert/docx-to-pdf", label: "DOCX ke PDF" },
  ],
  [{ href: "/compress", label: "Compress All Files" }],
  [
    { href: "/pdf-tools", label: "PDF Tools" },
    { href: "/data", label: "Data Converter" },
  ],
] as const;

const linkClass =
  "inline-flex min-h-11 items-center font-mono text-xs uppercase text-muted-foreground transition-colors hover:text-foreground hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-footer";

export function Footer(): React.ReactElement {
  return (
    <footer className="mt-24 overflow-hidden bg-footer text-foreground">
      <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <p className="font-mono text-xs font-medium uppercase text-foreground">
            EniFiles
          </p>

          <nav
            aria-label="Navigasi Footer"
            className="grid grid-cols-2 gap-x-10 sm:grid-cols-3 md:gap-x-16"
          >
            {LINK_COLUMNS.map((column, index) => (
              <ul key={index} className="flex flex-col">
                {column.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClass}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            ))}
          </nav>
        </div>
      </div>

      {/* Decorative wordmark: the brand name is already read above. */}
      <div className="mx-auto mt-16 max-w-6xl px-4 pb-8 sm:px-6" aria-hidden="true">
        <p className="pointer-events-none select-none whitespace-nowrap bg-gradient-to-tr from-foreground via-muted-foreground to-transparent bg-clip-text text-[clamp(3.5rem,25vw,18rem)] font-semibold uppercase leading-[0.8] tracking-tight text-transparent [mask-image:linear-gradient(to_right,#000_35%,transparent_88%)]">
          EniFiles
        </p>
      </div>
    </footer>
  );
}
