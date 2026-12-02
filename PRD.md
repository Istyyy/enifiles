# Product Requirements Document (PRD) — EniFiles

**Versi:** 1.1  
**Tanggal:** 2 Desember 2026  
**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript (`strict: true`), Tailwind CSS v4  
**Design System:** Calm Technical Blue ([DESIGN.md](./DESIGN.md))

---

## 1. Ringkasan Eksekutif

**EniFiles** adalah aplikasi web untuk mengonversi dan mengompresi berbagai jenis file (gambar, dokumen, arsip, serta media pada fase lanjutan) dalam satu antarmuka yang cepat, bersih, dan tenang sesuai standar visual **Calm Technical Blue**.

Produk ini dirancang dengan **arsitektur pemrosesan hibrida**:
1. **Client-side Processing (Browser / WASM):** Untuk konversi dan kompresi ringan (gambar raster, PNG→SVG tracing, ZIP archive) langsung di browser pengguna tanpa mengirim file ke server.
2. **Server-side / Worker Processing + Cloudflare R2:** Untuk konversi berat yang membutuhkan binary native (seperti `DOCX → PDF` via LibreOffice, kompresi PDF via Ghostscript, atau batch besar) dengan penyimpanan sementara (*ephemeral storage*) di **Cloudflare R2**.

---

## 2. Masalah & Tujuan

### 2.1 Masalah Pengguna
- Situs konverter/kompresor file di internet sering penuh iklan agresif, pop-up, batas ukuran yang membingungkan, dan UI yang berantakan.
- Pengguna ragu mengunggah dokumen sensitif (DOCX, PDF) ke server pihak ketiga yang tidak jelas kebijakan penghapusan filenya.
- Pengguna harus berpindah-pindah situs berbeda untuk konversi gambar, konversi dokumen, dan kompresi file.

### 2.2 Tujuan Produk
- Menyediakan **satu workspace terpadu** untuk **Convert** dan **Compress** berbagai format file dengan alur drag-and-drop yang instan.
- Memberikan **transparansi privasi**: menandai dengan jelas file mana yang diproses **100% di browser (lokal)** dan file mana yang diproses di **cloud sementara (auto-delete)**.
- Menerapkan antarmuka **Calm Technical Blue** yang fokus pada kejelasan status, kontras tinggi, mode gelap/terang setara, dan aksesibilitas penuh.

### 2.3 Metrik Keberhasilan (KPI)
- **Time-to-First-Convert:** Pengguna dapat mengunggah dan memulai konversi dalam ≤ 2 klik (atau 1 drag-and-drop).
- **Success Rate:** ≥ 98% job konversi/kompresi selesai tanpa error tak tertangani.
- **Compression Efficiency:** Rata-rata penghematan ukuran file ≥ 30% untuk gambar & PDF pada preset *Balanced*.
- **Zero Orphan Files:** 100% file di Cloudflare R2 terhapus otomatis maksimal sesuai TTL (mis. 1–24 jam).

---

## 3. Target Pengguna

1. **Pekerja Kantoran & Mahasiswa:** Mengubah DOCX/PPTX/XLSX ke PDF, mengompres PDF agar lolos batas unggah formulir/email.
2. **Desainer & Web Developer:** Mengonversi PNG/JPG ke WebP/AVIF atau melakukan vector tracing PNG ke SVG, serta mengompres aset gambar sebelum deploy.
3. **Pengguna Umum:** Menggabungkan atau mengompres banyak file menjadi ZIP, mengubah format foto (HEIC/PNG/JPEG).

---

## 4. Arsitektur Penyimpanan File & Cloudflare R2

### 4.1 Dimana File Upload Disimpan?

File **tidak disimpan permanen** dan **tidak disimpan di dalam server Next.js**. Penyimpanan dibagi berdasarkan jenis proses:

| Jalur Proses | Lokasi File | Contoh Tugas | Keuntungan |
|---|---|---|---|
| **Client-side (In-Browser)** | RAM / Blob URL browser pengguna (tidak di-upload ke server) | PNG ↔ JPEG ↔ WebP ↔ AVIF, PNG → SVG (tracing), Compress gambar ringan, Buat/ekstrak ZIP | 0 biaya storage/bandwidth, instan, privasi maksimal |
| **Server-side (Ephemeral Cloud)** | **Cloudflare R2** (Object Storage sementara dengan Auto-Delete TTL) | DOCX ↔ PDF, PPTX/XLSX → PDF, PDF compression (Ghostscript), PDF → PNG/JPG multi-halaman, Batch besar | Tidak membebani limit payload Next.js, bebas biaya egress, aman & scalable |
| **Development Lokal** | Direktori temp lokal (`/tmp/enifiles`) melalui abstraction interface `StorageProvider` | Pengujian lokal tanpa koneksi cloud | Developer bisa menjalankan seluruh alur tanpa setup bucket terlebih dahulu |

### 4.2 Mengapa Cloudflare R2 Cocok?
1. **Gratis Biaya Egress (Zero Egress Fee):** Aplikasi converter/compressor memiliki trafik download (*egress*) yang sangat tinggi karena setiap upload pasti diikuti download hasil. S3 biasa mahal di egress, sedangkan R2 gratis.
2. **Kompatibel S3 API:** Bisa langsung memakai `@aws-sdk/client-s3` dan `@aws-sdk/s3-request-presigner` dengan TypeScript strict.
3. **Presigned URL (Direct Upload & Download):** File diunggah **langsung dari browser ke Cloudflare R2**, sehingga tidak membentur batas ukuran body request (mis. 4.5 MB pada Vercel Serverless Function).
4. **Object Lifecycle Rules:** Bucket R2 mendukung aturan otomatis menghapus objek pada prefix `uploads/` dan `outputs/` setelah `1 jam` atau `1 hari` (TTL) untuk menjamin privasi dan menekan biaya storage.
5. **CORS & Private Bucket:** Bucket tetap **private** (tanpa public URL). Akses hanya lewat Presigned URL berumur pendek (mis. 5–15 menit).

### 4.3 Alur Data (Cloudflare R2 + Worker)

```text
[Browser]
   │ 1. Request Presigned PUT URL (nama, ukuran, MIME)
   ▼
[Next.js 16 API Route: POST /api/uploads/presign]
   │ Validasi tipe & ukuran -> Generate jobId + Presigned PUT URL
   ▼
[Browser] ── 2. Upload langsung via HTTP PUT ──► [Cloudflare R2: uploads/{jobId}/input.ext]
   │
   │ 3. Trigger job: POST /api/jobs
   ▼
[Next.js 16 API] ── 4. Enqueue / Forward job ──► [Conversion Worker (Docker: LibreOffice, Ghostscript, Sharp, VTracer)]
                                                         │
                                                         ├── 5. Download input dari R2
                                                         ├── 6. Proses convert / compress
                                                         └── 7. Upload hasil ke R2: outputs/{jobId}/result.ext
   │
[Browser] ◄── 8. Polling / SSE status + Presigned GET URL ── [Next.js 16 API: GET /api/jobs/{jobId}]
   │
   └── 9. Download langsung dari Cloudflare R2 (via Presigned GET URL)
```

> **Catatan Arsitektur Penting:** Next.js App Router (terutama jika di-deploy di platform serverless seperti Vercel) **tidak cocok** menjalankan binary berat seperti LibreOffice (~300 MB+) atau proses konversi berdurasi lama secara langsung di API Route. Oleh karena itu, Next.js bertindak sebagai **Frontend + BFF/Orchestrator**, sedangkan pemrosesan dokumen berat dijalankan di **Worker Service terpisah** (container Docker di Fly.io / Railway / Cloud Run / VPS).

---

## 5. Ruang Lingkup Fitur (Functional Requirements)

### 5.1 Matriks Konversi & Kompresi (MVP — Phase 1)

#### A. Image Converter & Visual Tools
| Input | Output yang Didukung | Engine | Mode |
|---|---|---|---|
| `PNG`, `JPG/JPEG`, `WebP`, `AVIF`, `GIF`, `BMP`, `TIFF`, `HEIC/HEIF` | `PNG`, `JPEG`, `WebP`, `AVIF`, `ICO` | Canvas / `@jsquash/*` (WASM) / `heic2any` atau `sharp` (fallback) | Client-side (default) |
| `PNG`, `JPG/JPEG`, `WebP` | `SVG` (Vector Tracing) | `vtracer` (WASM/Native) / `potrace` | Client-side / Worker |
| `SVG` | `PNG`, `JPEG`, `WebP`, `PDF`, `SVG` (SVGO optimized) | Browser Canvas / `resvg-wasm` / `svgo` | Client-side |
| `PNG`, `SVG` (1 logo/ikon) | **Favicon & App Icon Pack** (`.zip`: `favicon.ico`, `apple-touch-icon`, `16×16`–`512×512`) | Canvas / `png-to-ico` + `fflate` | Client-side |
| Multi-Image (`PNG`, `JPG`, `WebP`) | `PDF` (Document Scan Builder: atur margin, A4/Letter, urutan halaman) | `pdf-lib` | Client-side |

> **Fitur Tambahan Gambar:** Mendukung **Bulk Resize & Aspect Ratio Presets** (`1:1`, `16:9`, `1200×630`, custom max-width) serta konversi **Base64 / Data URI**.  
> **Catatan Produk untuk PNG/JPG → SVG:** Konversi gambar raster ke SVG menggunakan *vector tracing*. Sistem wajib menampilkan **warning badge** (mengikuti token `--warning`) bahwa hasil SVG optimal untuk logo, ikon, dan ilustrasi datar, bukan foto kompleks. Disediakan opsi mode tracing (*Monochrome / Color*, *Detail Level*).

#### B. Document Converter
| Input | Output yang Didukung | Engine | Mode |
|---|---|---|---|
| `DOCX`, `DOC`, `ODT`, `RTF` | `PDF`, `HTML`, `TXT`, `MD` | LibreOffice Headless / Pandoc | Server Worker + R2 |
| `XLSX`, `CSV`, `PPTX` | `PDF`, `CSV` (untuk spreadsheet) | LibreOffice Headless | Server Worker + R2 |
| `MD` (Markdown), `HTML`, `TXT` | `PDF`, `DOCX`, `HTML` | Pandoc / WeasyPrint / Puppeteer | Server Worker + R2 |
| `PDF` | `PNG`, `JPEG` (per halaman → ZIP), `TXT` | `pdfjs-dist` / `pdftoppm` (Poppler) | Client-side / Worker |

#### C. Compress All Files
| Kategori File | Metode Kompresi | Preset / Kontrol | Output |
|---|---|---|---|
| **Gambar** (`PNG`, `JPG`, `WebP`, `AVIF`) | Lossy / Lossless optimization, resize opsional | Preset: *High Quality*, *Balanced*, *Smallest* + slider kualitas (10–100) | Format asli atau konversi ke WebP/AVIF + info `% penghematan` + **Before/After Visual Slider** |
| **Dokumen PDF** (`PDF`) | Downsample gambar & strip metadata (`Ghostscript` / `qpdf`) | Preset: *Screen (72 dpi)*, *Ebook (150 dpi)*, *Printer (300 dpi)* | `.pdf` terkompresi + info `% penghematan` |
| **Dokumen Office** (`DOCX`, `PPTX`, `XLSX`) | Re-kompres gambar internal & XML re-pack | Preset: *Balanced* / *Maximum* | Format asli |
| **Semua Jenis File (Universal Archive)** | Archiving & Deflate/Gzip/Zstd (`fflate`) | Level kompresi (Fast / Normal / Best) | `.zip` atau `.tar.gz` (single/multi-file) |

#### D. PDF Utility Toolkit (Client-Side)
| Fitur | Deskripsi | Engine | Mode |
|---|---|---|---|
| **Visual Page Organizer** | Merge beberapa PDF, Split per rentang halaman, drag-and-drop reorder, rotate, atau hapus halaman via thumbnail preview | `pdf-lib` + `pdfjs-dist` | Client-side |
| **Protect & Unlock PDF** | Tambah proteksi password enkripsi atau hapus password PDF (dengan input password pemilik) | `qpdf-wasm` / Worker | Client-side / Worker |

#### E. Privacy & Data Developer Utilities
| Fitur | Deskripsi | Engine | Mode |
|---|---|---|---|
| **EXIF / Metadata Stripper** | Menghapus data tersembunyi (lokasi GPS foto, info kamera, author/history pada PDF & gambar) dalam 1 klik | `piexifjs` / Canvas re-encode / `pdf-lib` | Client-side |
| **Structured Data Converter** | Konversi `CSV ↔ JSON ↔ YAML ↔ XML ↔ XLSX` lengkap dengan preview tabel/syntax | `papaparse`, `js-yaml`, `xlsx` | Client-side |
| **Strict Local / Offline Mode** | Saklar (*toggle*) di header untuk mengunci workspace agar hanya menampilkan & menjalankan proses 100% di browser (0 byte keluar ke server/R2) | State workspace | Client-side |

### 5.2 Phase 2 (Roadmap Lanjutan)
- **Audio & Video Converter/Compressor:** `MP4`, `WebM`, `MOV`, `MP3`, `WAV`, `AAC`, `OGG` menggunakan `FFmpeg` worker.
- **OCR (Image / Scanned PDF → Text / DOCX):** Ekstrak teks yang dapat disalin dari gambar atau PDF hasil scan (`tesseract.js` / worker).
- **Chained Workflow / Recipe (2-in-1):** Gabung beberapa aksi dalam satu drop, mis. `DOCX → PDF → Compress PDF` atau `PNG → Resize 1200px → WebP`.
- **PWA (Installable Offline App):** Mendukung instalasi desktop/mobile sehingga seluruh fitur client-side tetap berjalan saat offline.
- **Batch Presets & API Key:** Profil preset tersimpan dan REST API untuk developer.

### 5.3 Alur Pengguna Utama (User Flow)

1. **Landing / Workspace Langsung di Halaman Utama (`/`):**
   - Pengguna langsung disambut **Unified Dropzone** (tanpa perlu login).
   - Mode switcher di atas workspace: **`Convert`** | **`Compress`** | **`PDF Tools`** | **`Data`** (menggunakan style navigasi aktif `--accent-soft` + `--accent`).
   - Tersedia **Command Palette (`Ctrl+K` / `Cmd+K`)** untuk melompat cepat ke aksi tertentu (mis. ketik `"png to svg"`, `"compress pdf"`, `"strip exif"`).
   - Tersedia toggle **Strict Local Mode** di header bagi pengguna yang mewajibkan 0 komunikasi server.
2. **Upload / Pilih File:**
   - Drag & drop satu atau banyak file (batch), klik pilih file, atau paste dari clipboard (`Ctrl+V` untuk gambar).
   - Sistem otomatis mendeteksi tipe file (ekstensi + magic bytes) dan menampilkan **badge mode pemrosesan**:
     - `Diproses di Browser (Privat)` atau `Cloud Sementara (Auto-hapus 1 jam)`.
3. **Konfigurasi Output per File atau Batch:**
   - Pilih format target (mis. `PNG → SVG`, `DOCX → PDF`) atau preset kompresi, serta opsi tambahan (resize, strip EXIF/metadata, kualitas, DPI PDF, level ZIP).
   - Tombol **"Apply to all"** jika mengunggah banyak file sejenis.
4. **Proses & Progress:**
   - Progress bar real-time per item (`Queued` → `Uploading` → `Processing` → `Done` / `Error`).
   - Status memakai ikon + teks + warna semantik (`--success`, `--danger`, `--warning`, `--accent`).
5. **Hasil & Download:**
   - Menampilkan ukuran sebelum → sesudah dan persentase perubahan (mis. `4.2 MB → 680 KB (-84%)`).
   - **Before/After Visual Comparison Slider** untuk hasil kompresi/konversi gambar & preview SVG sebelum download.
   - Tombol **Download** per file dan **Download All (.zip)** untuk batch.
   - Opsi **Expiring Share Link + QR Code** (khusus file hasil cloud R2, aktif sesuai TTL 1 jam) agar mudah dipindahkan ke perangkat lain.
   - Tombol **Hapus Sekarang** untuk menghapus file lebih awal dari R2 sebelum masa TTL habis.

---

## 6. Kebutuhan Non-Fungsional

### 6.1 Keamanan & Privasi
- **Validasi File Ketat:** Cek magic bytes (file signature) di client dan worker sebelum memproses; tolak executable berbahaya (`.exe`, `.bat`, `.sh`, dll) kecuali saat diarsipkan ke `.zip` di mode archive client-side.
- **Sanitasi Nama File:** Hapus karakter traversal (`../`, null bytes) dan gunakan `jobId` (UUID v7 / nanoid) sebagai key di Cloudflare R2.
- **Sandboxing Worker:** LibreOffice & Ghostscript berjalan di container terisolasi tanpa akses jaringan internal/metadata cloud, dengan timeout eksekusi (mis. 60 detik) dan batas RAM/CPU per job.
- **Rate Limiting:** Batasi request presigned URL & pembuatan job per IP (mis. via Upstash Redis / Cloudflare Rate Limiting).
- **Kebijakan Retensi:** File di R2 otomatis dihapus via Lifecycle Rule (maks. 1–24 jam), dan pengguna dapat menekan tombol hapus manual kapan saja.

### 6.2 Batasan Ukuran & Kuota (Default MVP)
- **Client-side:** Maksimal 100 MB per file (bergantung memori browser) / maks. 20 file per batch.
- **Server-side (R2 + Worker):** Maksimal 50 MB per file (tier gratis/anonim) / maks. 10 file per batch.

### 6.3 Performa
- **First Contentful Paint (FCP):** < 1.2 detik (Server Components untuk shell & halaman statis; library WASM dimuat secara *lazy/dynamic import* hanya saat format terkait dipilih).
- **Web Worker:** Pemrosesan client-side (WASM image, SVG tracer, ZIP) wajib berjalan di **Web Worker** agar UI React 19 tetap responsif 60fps.

---

## 7. Spesifikasi Teknis (Tech Stack)

### 7.1 Frontend & Fullstack Framework
- **Next.js 16 (App Router):**
  - Halaman utama `/` (Workspace Convert & Compress), halaman rute SEO-friendly opsional seperti `/convert/[pair]` (mis. `/convert/png-to-svg`, `/convert/docx-to-pdf`) dan `/compress`.
  - Route Handlers (`app/api/...`) untuk presigned R2 URL, job orchestration, status polling/SSE, dan penghapusan manual.
- **React 19:**
  - Server Components sebagai default; Client Components khusus untuk dropzone, queue manager, Web Worker bridge, dan preview.
- **TypeScript (`strict: true`):**
  - `noUncheckedIndexedAccess: true`, validasi skema input/output API menggunakan `zod`.
- **Tailwind CSS v4:**
  - Konfigurasi CSS-first di `app/globals.css` dengan `@import "tailwindcss";`, `@custom-variant dark (&:where(.dark, .dark *));`, dan `@theme inline` sesuai Section 4 di [DESIGN.md](./DESIGN.md).

### 7.2 Penerapan Design System ([DESIGN.md](./DESIGN.md))
Semua komponen UI wajib mengikuti token **Calm Technical Blue**:
- **Tema Default:** Gelap (`--bg: #070b14`, `--surface: #0f172a`, `--surface-muted: #162033`). Tema terang (`--bg: #f8fafc`, `--surface: #ffffff`, `--surface-muted: #f1f5f9`) aktif jika `localStorage.theme === "light"`, dengan script anti-flicker di `<head>` untuk menyetel kelas `.dark` pada `<html>` dan `color-scheme`.
- **Tipografi:** Font `Inter` via `next/font/google` dengan CSS variable `--font-inter`.
- **Komponen:**
  - **Card & Dropzone:** Background `--surface`, border 1px `--border`, radius `rounded-xl` (12px), `shadow-none`.
  - **Button:** Tinggi minimal 44px (`min-h-11`), `rounded-lg` (8px), teks `text-sm font-medium`. Primary memakai `--accent` (`#2563eb` light / `#3b82f6` dark). *Catatan aksesibilitas dari DESIGN.md:* untuk teks kecil di atas tombol primary mode gelap, pastikan rasio kontras terpenuhi (gunakan `#2563eb`/`#1d4ed8` untuk background tombol teks putih atau teks gelap di atas `#3b82f6`).
  - **Badge Format & Status:** `rounded-md` (6px), `px-2.5 py-1`, `text-xs font-medium` menggunakan varian Default, Accent, Outline, Success, dan Danger.
  - **Kontainer:** `max-w-6xl`, padding halaman `px-4 py-12 sm:px-6 sm:py-16`.
  - **Aksesibilitas:** Focus ring 2px `--accent` + offset 2px, touch target ≥ 44×44px, dukung `prefers-reduced-motion`, status selalu disertai ikon + teks.

### 7.3 Kontrak API Inti (Next.js Route Handlers)

| Endpoint | Method | Fungsi |
|---|---|---|
| `/api/uploads/presign` | `POST` | Validasi metadata file (nama, ukuran, MIME), kembalikan `jobId`, `objectKey`, dan Presigned PUT URL R2 |
| `/api/jobs` | `POST` | Mendaftarkan job konversi/kompresi (source `objectKey`, `action`: `convert \| compress`, `targetFormat`, `options`) |
| `/api/jobs/[jobId]` | `GET` | Mengambil status job (`queued`, `processing`, `completed`, `failed`), metadata hasil (ukuran baru), Presigned GET URL, serta token expiring share link opsional |
| `/api/jobs/[jobId]` | `DELETE` | Menghapus input & output file lebih awal dari Cloudflare R2 |
| `/api/share/[token]` | `GET` | Redirect / serve Presigned GET URL sementara untuk fitur Expiring Share Link & QR Code |
| `/api/health` | `GET` | Healthcheck status aplikasi, koneksi R2, dan koneksi Worker |

---

## 8. Rencana Implementasi Bertahap (Milestones)

| Fase | Fokus Pekerjaan | Output |
|---|---|---|
| **M1 — Foundation & Design System** | Setup Next.js 16 + React 19 + TS strict + Tailwind v4, integrasi token `DESIGN.md`, theme switcher (dark/light), **Strict Local Mode toggle**, **Command Palette (`Ctrl+K`)**, layout header/footer, komponen dasar (`Button`, `Card`, `Badge`, `Input`). | Shell aplikasi & UI kit sesuai `DESIGN.md` |
| **M2 — Client-Side Engine (Zero Storage)** | Dropzone + Queue UI, Web Worker untuk Image Convert (PNG/JPG/WebP/AVIF/HEIC), PNG→SVG tracing, SVGO/Base64, Favicon Pack, Image Compress + **Before/After Slider**, **EXIF Stripper**, ZIP Archive (`fflate`), **Visual PDF Organizer** (`pdf-lib`), dan **Structured Data Converter** (`CSV/JSON/YAML/XML/XLSX`). | Seluruh fitur lokal berjalan penuh di browser tanpa backend storage |
| **M3 — Storage & Cloud Worker (R2 + Docs)** | Implementasi `StorageProvider` (`local` + Cloudflare R2 presigned URL), API routes `/api/uploads/presign`, `/api/jobs`, `/api/share/[token]`, Docker Worker (LibreOffice + Ghostscript + Sharp), R2 Lifecycle auto-delete + **Expiring Share Link/QR**. | Fitur DOCX/Office → PDF, PDF → Images, PDF Compress, & Share Link TTL |
| **M4 — Polish, SEO & Hardening** | Halaman khusus per pasangan konversi (`/convert/png-to-svg`, `/convert/docx-to-pdf`), rate limiting, validasi magic bytes, audit aksesibilitas & kontras (Section 9 `DESIGN.md`), end-to-end testing. | Aplikasi siap rilis produksi |

---

## 9. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| **PNG ke SVG pada foto kompleks menghasilkan file besar/kasar** | Pengguna kecewa dengan kualitas hasil | Tampilkan warning kontekstual + preview side-by-side + preset *Logo/Icon* vs *Illustration* sebelum download |
| **DOCX kompleks bergeser layout saat ke PDF** | Font tidak tersedia di Linux worker | Bundling font standar (Liberation, Noto Sans, Inter, Carlito/Caladea metrik-kompatibel Calibri) di image Docker LibreOffice |
| **Penyalahgunaan storage R2 (upload massal/spam)** | Biaya membengkak | Batasi ukuran file per request, enforce `Content-Length-Range` di presigned policy / verifikasi sebelum job jalan, rate limit IP, dan R2 Lifecycle TTL 1 jam |
| **Browser out-of-memory pada file client-side besar** | Tab browser crash | Terapkan batas ukuran client-side (mis. 100 MB), proses antrian secara sekuensial (concurrency 1–2 di Web Worker), dan bebaskan `URL.revokeObjectURL` setelah selesai |
