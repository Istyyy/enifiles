# PRODUCT — EniFiles

## What it is

EniFiles is a single workspace for converting and compressing files: images, documents, PDFs, structured data, and archives. One drag-and-drop surface, no account, no ads, no permanent server storage.

## Who it is for

- Office workers and students converting DOCX/PPTX/XLSX to PDF and shrinking PDFs to fit upload limits.
- Designers and web developers converting PNG/JPG to WebP/AVIF, tracing PNG to SVG, and compressing image assets before deploy.
- General users merging or compressing many files into a ZIP, or converting HEIC/PNG/JPEG photos.

## Jobs the product owns

1. Convert an image, document, or data file to another format.
2. Compress an image, PDF, or a batch of mixed files.
3. Organize PDFs: merge, reorder, rotate, split, protect, unlock, extract text, render pages to images.
4. Convert structured data between JSON, CSV, YAML, XML, and XLSX with a table preview.
5. Strip EXIF/metadata from photos and PDFs.
6. Share a finished result through a short-lived, expiring link and QR code.

## Processing model

- **Browser-first.** Images, SVG tracing, EXIF stripping, archives, PDF organization, PDF text extraction, and data conversion run locally. Zero bytes leave the device for these paths.
- **Ephemeral cloud when a native binary is required.** DOCX/Office to PDF, PDF compression, and PDF security run through an isolated worker with Cloudflare R2 as temporary storage. Objects expire by TTL and are deleted automatically.
- **Privacy modes.** Hybrid is the default: light work stays local, heavy work uses the ephemeral cloud. Strict Local blocks every server path and tells the user which conversions become unavailable.

## Surfaces

- `/` — unified workspace with Convert, Compress, PDF Tools, and Data tabs.
- `/convert/[pair]` — SEO landing routes that open the workspace with a preset target.
- `/compress`, `/pdf-tools`, `/data` — focused single-tool pages.
- Command palette (`Ctrl+K`) as the keyboard-first entry to every tool.

## Product truth and constraints

- No accounts, no saved history, no permanent file storage.
- Uploaded files are never stored inside the Next.js server; only R2 or a local dev temp directory.
- Every file path must state where processing happens: browser or ephemeral cloud.
- The interface language is Indonesian; technical labels stay in their canonical form.
- Accessibility is a product requirement: keyboard reachable, visible focus, 44px touch targets, WCAG AA contrast in both themes.

## Non-goals

- Media editing (video/audio), collaborative workspaces, cloud drive sync, and long-term file hosting.
- Accounts, billing, or usage dashboards in the current scope.

## Success signals

- First conversion reachable in ≤2 actions from the landing surface.
- ≥98% of jobs finish without an unhandled error.
- ≥30% average size reduction for images and PDFs on the Balanced preset.
- Zero orphan objects left in R2 beyond the configured TTL.

## Source documents

- `PRD.md` — requirements, storage architecture, deployment.
- `DESIGN.md` — visual system and tokens.
- `DEPLOY.md` — production setup.
