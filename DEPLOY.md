# Panduan Deployment & Koneksi Cloudflare R2 — EniFiles

Dokumen ini menjelaskan cara menghubungkan **Cloudflare R2** dan men-deploy **EniFiles** menggunakan **Docker Compose + Caddy** di VPS.

---

## 1. Setup Cloudflare R2

1. Buka **Cloudflare Dashboard → R2 Object Storage → Create bucket**.
2. Buat bucket baru (misalnya `enifiles-temp`) dalam mode **Private** (jangan aktifkan Public Access).
3. **Buat API Token:**
   - Masuk ke **R2 → Manage R2 API Tokens → Create API Token**.
   - Pilih permission **Object Read & Write** dan batasi ke bucket `enifiles-temp`.
   - Simpan `Access Key ID`, `Secret Access Key`, dan `Account ID`.
4. **Konfigurasi CORS Bucket (Wajib untuk Direct Presigned Upload):**
   Masuk ke tab **Settings → CORS Policy** pada bucket `enifiles-temp`, lalu isi:
   ```json
   [
     {
       "AllowedOrigins": [
         "https://enifiles.domainkamu.com",
         "http://localhost:3000"
       ],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
5. **Konfigurasi Object Lifecycle Rule (Safety Net Auto-Delete):**
   - Masuk ke tab **Settings → Object Lifecycle Rules → Add Rule**.
   - Rule 1: Prefix `uploads/` → Delete objects after **1 day**.
   - Rule 2: Prefix `outputs/` → Delete objects after **1 day**.
   *(Catatan: Worker juga otomatis menghapus objek R2 yang berumur > `FILE_TTL_SECONDS`, default 3600 detik / 1 jam).*

---

## 2. Konfigurasi Environment (`.env`)

Salin `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```

Isi variabel produksi:
```env
NEXT_PUBLIC_APP_URL=https://enifiles.domainkamu.com
DOMAIN=enifiles.domainkamu.com
STORAGE_PROVIDER=r2

R2_ACCOUNT_ID=<account-id>
R2_ACCESS_KEY_ID=<access-key-id>
R2_SECRET_ACCESS_KEY=<secret-access-key>
R2_BUCKET_NAME=enifiles-temp

WORKER_URL=http://worker:4000
WORKER_SHARED_SECRET=<generate-random-64-char-secret>
FILE_TTL_SECONDS=3600
```

---

## 3. Deploy dengan Docker + Caddy

1. Arahkan DNS record `A`/`AAAA` domain ke IP VPS Anda.
   - Jika memakai proxy Cloudflare (awan oranye), pastikan **SSL/TLS encryption mode** di Cloudflare disetel ke **Full (strict)**.
2. Jalankan build & container:
   ```bash
   docker compose up -d --build
   ```
3. Verifikasi status service:
   ```bash
   docker compose ps
   curl https://enifiles.domainkamu.com/api/health
   ```
   Pastikan `"storageProvider": "r2"`, `"r2Configured": true`, dan `"workerHealthy": true`.
