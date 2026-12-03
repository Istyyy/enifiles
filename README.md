# EniFiles

Workspace web untuk konversi dan kompresi file: gambar, dokumen, PDF, data terstruktur, dan arsip. Proses ringan berjalan 100% di browser; proses berat (DOCX → PDF, kompres PDF) memakai worker + Cloudflare R2 dengan penyimpanan sementara yang terhapus otomatis. Tanpa akun, tanpa iklan.

## Instalasi

Butuh Node.js 20+ dan npm.

```bash
git clone <url-repo> enifiles
cd enifiles
npm install
```

Salin konfigurasi environment:

```bash
cp .env.example .env
```

Untuk development, biarkan `STORAGE_PROVIDER=local`. Tidak perlu kredensial R2.

Jalankan:

```bash
npm run dev
```

Buka `http://localhost:3000`.

## Perintah

```bash
npm run dev        # development
npm run build      # build produksi
npm run start      # jalankan hasil build
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
```

## Opsional

Konversi dokumen/PDF berat membutuhkan worker dan `WORKER_URL` yang aktif (lihat `docker-compose.yml`). Tanpa worker, fitur browser tetap berjalan normal.


