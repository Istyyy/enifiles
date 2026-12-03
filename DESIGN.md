# DESIGN TEMPLATE — Color Palette & Tokens

Template desain mandiri (bukan spesifik portofolio). Berisi palet warna, token tema terang/gelap, tipografi, spacing, radius, dan resep komponen. Bisa dipakai ulang untuk website atau produk apa pun.

| Item | Nilai |
|---|---|
| **Nama Template** | Calm Technical Blue |
| **Karakter** | Bersih, teknis, tenang, kontras tinggi, satu aksen |
| **Mode** | Terang & gelap (token simetris) |
| **Font** | Inter |
| **Aksen** | Blue |
| **Netral** | Slate |

---

## 1. Konsep

- **Satu aksen, banyak netral.** Biru hanya untuk aksi, tautan, dan status aktif. Sisanya skala slate.
- **Permukaan berlapis.** `background` → `surface` → `surface-muted` memberi kedalaman tanpa shadow tebal.
- **Border sebagai pemisah.** Card dan input memakai border 1px, bukan bayangan.
- **Dua tema setara.** Terang dan gelap sama-sama dirancang, bukan hasil inversi otomatis.
- **Warna status terbatas.** Hijau (sukses), merah (error), amber (peringatan/nav toggle). Tidak ada warna dekoratif lain.

---

## 2. Palet Inti

### 2.1 Skala Netral — Slate

| Step | Hex | RGB | Peran umum |
|---|---|---|---|
| 50 | `#f8fafc` | 248 250 252 | Background terang |
| 100 | `#f1f5f9` | 241 245 249 | Surface muted terang |
| 200 | `#e2e8f0` | 226 232 240 | Border terang |
| 300 | `#cbd5e1` | 203 213 225 | Border kuat / divider |
| 400 | `#94a3b8` | 148 163 184 | Text muted gelap |
| 500 | `#64748b` | 100 116 139 | Teks sekunder netral |
| 600 | `#475569` | 71 85 105 | Text muted terang |
| 700 | `#334155` | 51 65 85 | Teks kuat di surface terang |
| 800 | `#1e293b` | 30 41 59 | Border gelap |
| 900 | `#0f172a` | 15 23 42 | Surface gelap / text terang |
| 950 | `#020617` | 2 6 23 | Latar paling gelap |

**Custom gelap:** background `#070b14` (lebih dalam dari slate-950, sedikit biru) dan surface-muted `#162033` (biru-slate).

### 2.2 Skala Aksen — Blue

| Step | Hex | RGB | Peran |
|---|---|---|---|
| 50 | `#eff6ff` | 239 246 255 | Latar aksen sangat lembut |
| 100 | `#dbeafe` | 219 234 254 | Hover lembut |
| 200 | `#bfdbfe` | 191 219 254 | Border aksen terang |
| 300 | `#93c5fd` | 147 197 253 | Aksen gelap (hover) |
| 400 | `#60a5fa` | 96 165 250 | Aksen hover mode gelap |
| 500 | `#3b82f6` | 59 130 246 | Aksen mode gelap |
| 600 | `#2563eb` | 37 99 235 | **Aksen utama mode terang** |
| 700 | `#1d4ed8` | 29 78 216 | Hover mode terang |
| 800 | `#1e40af` | 30 64 175 | Aksen pekat |
| 900 | `#1e3a8a` | 30 58 138 | Latar aksen gelap |
| 950 | `#172554` | 23 37 84 | Latar aksen paling pekat |

### 2.3 Warna Semantik

| Status | Light (teks/bg) | Dark (teks/bg) | Pemakaian |
|---|---|---|---|
| Sukses | `#047857` di `#ecfdf5` | `#6ee7b7` di `rgba(16,185,129,.10)` | Form sukses, indikator online |
| Error | `#b91c1c` di `#fef2f2` | `#fca5a5` di `rgba(239,68,68,.10)` | Validasi gagal, error state |
| Warning | `#b45309` di `#fffbeb` | `#fbbf24` di `rgba(251,191,36,.10)` | Peringatan, ikon tema |
| Info | `#2563eb` di `#eff6ff` | `#60a5fa` di `rgba(59,130,246,.14)` | Catatan netral (sama dengan aksen) |

### 2.4 Netral Tambahan

| Nama | Hex | Peran |
|---|---|---|
| Putih | `#ffffff` | Teks di atas aksen, surface terang |
| Hitam | `#000000` | Hanya untuk overlay/backdrop |
| Transparan putih | `rgba(255,255,255,.85)` | Header blur di latar gelap terang |

---

## 3. Pemetaan Token Tema

| Token | Light | Dark | Tailwind utility |
|---|---|---|---|
| `--bg` | `#f8fafc` | `#070b14` | `bg-background` |
| `--surface` | `#ffffff` | `#0f172a` | `bg-surface` |
| `--surface-muted` | `#f1f5f9` | `#162033` | `bg-surface-muted` |
| `--text` | `#0f172a` | `#f1f5f9` | `text-foreground` |
| `--text-muted` | `#475569` | `#94a3b8` | `text-muted-foreground` |
| `--border` | `#e2e8f0` | `#1e293b` | `border-border` |
| `--accent` | `#2563eb` | `#3b82f6` | `text-accent` / `bg-accent` |
| `--accent-hover` | `#1d4ed8` | `#60a5fa` | `hover:bg-accent-hover` |
| `--accent-foreground` | `#ffffff` | `#ffffff` | `text-accent-foreground` |
| `--accent-soft` | `rgba(37,99,235,.10)` | `rgba(59,130,246,.14)` | `bg-accent-soft` |

**Aturan tema:** default gelap; tema terang hanya jika `localStorage.theme === "light"`. Kelas `.dark` pada `<html>` + `color-scheme` disetel agar scrollbar/form native ikut tema.

---

## 4. CSS Variables (siap pakai)

```css
:root {
  --bg: #f8fafc;
  --surface: #ffffff;
  --surface-muted: #f1f5f9;
  --text: #0f172a;
  --text-muted: #475569;
  --border: #e2e8f0;
  --accent: #2563eb;
  --accent-hover: #1d4ed8;
  --accent-foreground: #ffffff;
  --accent-soft: rgba(37, 99, 235, 0.1);

  --success: #047857;
  --success-bg: #ecfdf5;
  --danger: #b91c1c;
  --danger-bg: #fef2f2;
  --warning: #b45309;
  --warning-bg: #fffbeb;
}

.dark {
  --bg: #070b14;
  --surface: #0f172a;
  --surface-muted: #162033;
  --text: #f1f5f9;
  --text-muted: #94a3b8;
  --border: #1e293b;
  --accent: #3b82f6;
  --accent-hover: #60a5fa;
  --accent-foreground: #ffffff;
  --accent-soft: rgba(59, 130, 246, 0.14);

  --success: #6ee7b7;
  --success-bg: rgba(16, 185, 129, 0.1);
  --danger: #fca5a5;
  --danger-bg: rgba(239, 68, 68, 0.1);
  --warning: #fbbf24;
  --warning-bg: rgba(251, 191, 36, 0.1);
}
```

### Pemetaan Tailwind v4

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

@theme inline {
  --color-background: var(--bg);
  --color-surface: var(--surface);
  --color-surface-muted: var(--surface-muted);
  --color-foreground: var(--text);
  --color-muted-foreground: var(--text-muted);
  --color-border: var(--border);
  --color-accent: var(--accent);
  --color-accent-hover: var(--accent-hover);
  --color-accent-foreground: var(--accent-foreground);
  --color-accent-soft: var(--accent-soft);
  --font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;
}
```

---

## 5. Tipografi

- **Font:** Inter (variable), fallback `ui-sans-serif, system-ui, -apple-system, sans-serif`.
- **Karakter:** heading `tracking-tight`; label kecil `uppercase tracking-wider`.

| Peran | Ukuran | Berat | Kelas acuan |
|---|---|---|---|
| Display / H1 hero | 30 → 48px | 700 | `text-3xl sm:text-5xl font-bold tracking-tight` |
| H1 halaman | 30 → 36px | 700 | `text-3xl sm:text-4xl font-bold tracking-tight` |
| H2 section | 24 → 30px | 600 | `text-2xl sm:text-3xl font-semibold tracking-tight` |
| H3 kartu | 16px | 600 | `text-base font-semibold tracking-tight` |
| Body | 14 → 16px | 400 | `text-sm sm:text-base leading-relaxed` |
| Body besar | 16 → 18px | 400 | `text-base sm:text-lg leading-relaxed` |
| Eyebrow | 12px | 600 | `text-xs font-semibold uppercase tracking-wider text-accent` |
| Caption / meta | 12px | 400 | `text-xs text-muted-foreground` |
| Tombol | 14px | 500 | `text-sm font-medium` |
| Badge | 12px | 500 | `text-xs font-medium` |

**Warna teks:** utama `--text`, sekunder `--text-muted`, aksen `--accent`, di atas aksen `--accent-foreground`.

---

## 6. Spacing, Radius, Shadow

### Spacing
| Skala | Nilai | Pemakaian |
|---|---|---|
| 1 | 4px | Ikon–teks rapat |
| 2 | 8px | Jarak elemen kecil |
| 3 | 12px | Padding badge/kontrol |
| 4 | 16px | Gap grid mobile |
| 5 | 20px | Padding kartu kecil |
| 6 | 24px | Padding kartu / gap grid |
| 8 | 32px | Padding panel besar |
| 12 | 48px | Jarak blok |
| 16 | 64px | Padding vertikal halaman |
| 20 | 80px | Jarak antar-section besar |

Container: `max-w-6xl` (72rem) untuk umum, `max-w-4xl`/`max-w-3xl` untuk konten baca. Padding halaman: `px-4 py-12 sm:px-6 sm:py-16`.

### Radius
| Token | Nilai | Pemakaian |
|---|---|---|
| `rounded-md` | 6px | Badge, chip |
| `rounded-lg` | 8px | Tombol, input, item nav |
| `rounded-xl` | 12px | Card, gambar, panel |
| `rounded-2xl` | 16px | Bingkai avatar, ikon besar |
| `rounded-full` | 9999px | Pill, toggle, indikator |

### Shadow
| Token | Nilai | Pemakaian |
|---|---|---|
| `shadow-sm` | `0 1px 2px rgba(0,0,0,.05)` | Tombol primary, bingkai |
| `shadow-md` | `0 4px 12px rgba(0,0,0,.08)` | Dropdown/menu mobile (opsional) |
| `shadow-none` | — | Card default (pakai border) |

---

## 7. Resep Komponen (Warna)

### Button
| Varian | Background | Teks | Border | Hover |
|---|---|---|---|---|
| Primary | `--accent` | `--accent-foreground` | — | `--accent-hover` |
| Secondary | `--surface` | `--text` | `--border` | `--surface-muted` |
| Ghost | transparan | `--text-muted` | — | `--surface-muted` + teks `--text` |
| Destructive | `#dc2626` | `#ffffff` | — | `#b91c1c` |

- Focus: ring 2px `--accent`, offset 2px.
- Tinggi minimum 44px; radius 8px; teks 14px medium.

### Badge
| Varian | Background | Teks | Border |
|---|---|---|---|
| Default | `--surface-muted` | `--text` | `--border` |
| Accent | `--accent-soft` | `--accent` | `accent 20%` |
| Outline | transparan | `--text-muted` | `--border` |
| Success | `--success-bg` | `--success` | `success 30%` |
| Danger | `--danger-bg` | `--danger` | `danger 30%` |

Radius 6px, padding `px-2.5 py-1`, teks 12px.

### Card
- Background `--surface`, border 1px `--border`, radius 12px, tanpa shadow.
- Hover interaktif: border `accent 50%`, translate Y −2px.
- Varian muted: background `--surface-muted`.
- Varian highlight: gradient `surface → accent-soft 40%` + border `accent 25%`.

### Input / Textarea
- Background `--bg`, border `--border`, teks `--text`, placeholder `--text-muted`.
- Focus: ring 2px `--accent`; radius 8px; tinggi minimum 44px.
- Error: border `#dc2626` + ring `#dc2626 20%`.
- Disabled: opacity 50%.

### Link
- Default `--accent`, hover underline; visited tetap `--accent` (jangan ungu).
- Link di dalam teks mengikuti warna aksen.

### Navigasi
- Item aktif: background `--accent-soft`, teks `--accent`, radius 8px.
- Item pasif: teks `--text-muted`, hover background `--surface-muted`, teks `--text`.

### Overlay / Blur
- Header sticky: `background` dengan opacity 85% + `backdrop-blur`.
- Overlay gambar: `background/85` + blur untuk badge di atas gambar.
- Modal backdrop: hitam 50%.

---

## 8. Aturan Pemakaian Warna

**Do**
- Gunakan aksen hanya untuk aksi, tautan, fokus, dan status aktif.
- Gunakan `surface` untuk kartu di atas `background`; `surface-muted` untuk elemen sekunder.
- Gunakan border untuk memisahkan permukaan, bukan shadow.
- Gunakan warna status sesuai makna (jangan hijau untuk dekorasi).

**Don't**
- Jangan memakai lebih dari satu warna aksen dalam satu tampilan.
- Jangan memakai hex langsung di komponen — selalu token.
- Jangan memakai teks muted untuk konten utama (hanya pendukung).
- Jangan memakai gradient selain highlight card/CTA.
- Jangan menaruh teks putih di atas aksen 400/300 (kontras rendah); gunakan aksen 600+ atau teks gelap.

---

## 9. Checklist Kontras & Aksesibilitas

- [ ] Teks utama di `background`/`surface`: kontras ≥ 4.5:1 (light `#0f172a` di `#f8fafc` ≈ 16:1; dark `#f1f5f9` di `#070b14` ≈ 17:1)
- [ ] Teks muted: ≥ 4.5:1 (`#475569` di `#ffffff` ≈ 7.5:1; `#94a3b8` di `#0f172a` ≈ 7:1)
- [ ] Teks di atas tombol primary: putih di `#2563eb` ≈ 5.2:1 (lolos AA)
- [ ] Jangan memakai putih di atas `#3b82f6` untuk teks kecil (≈ 3.7:1) — gunakan `#1d4ed8`/`#1e40af` atau teks gelap
- [ ] Fokus terlihat: ring 2px aksen + offset 2px
- [ ] Target sentuh ≥ 44×44px
- [ ] Warna tidak menjadi satu-satunya penanda status (sertakan ikon/teks)
- [ ] Uji di mode terang dan gelap, termasuk `prefers-reduced-motion`

---

## 10. Ringkasan Palet (Cheat Sheet)

```
Background   Light #f8fafc   Dark #070b14
Surface      Light #ffffff   Dark #0f172a
Surface+     Light #f1f5f9   Dark #162033
Border       Light #e2e8f0   Dark #1e293b
Text         Light #0f172a   Dark #f1f5f9
Text muted   Light #475569   Dark #94a3b8
Accent       Light #2563eb   Dark #3b82f6
Accent hover Light #1d4ed8   Dark #60a5fa
Success      #047857 / #6ee7b7
Danger       #b91c1c / #fca5a5
Warning      #b45309 / #fbbf24
```

---

## 11. Bahasa Visual Footer (v2)

Referensi: `FOOTER.md`. Diterapkan ke seluruh frontend, bukan hanya footer.

| Keputusan | Aturan | Alasan satu baris |
|---|---|---|
| Label mikro | mono, uppercase, 12px, tracking normal | Memisahkan metadata teknis dari heading sans, dan memberi kontras skala ekstrem ala referensi |
| Permukaan datar | Card tanpa border dan tanpa shadow | Border 1.22:1 tidak terbaca (WCAG 1.4.11), shadow di semua komponen menghapus hierarki |
| Border | Hanya untuk kontrol form (`--border-strong`, 4.55:1) dan affordance fungsional (dropzone, tabel, handle slider) | Batas kontrol wajib 3:1, dekorasi tidak |
| Wordmark | Teks raksasa dengan gradient dan fade kanan di footer | Motif identitas tunggal yang diulang, bukan dekorasi per section |
| Aksen | Satu biru, dipakai untuk aksi, tautan, status aktif | Aksen di mana-mana berhenti jadi aksen |
| Tema | Gelap default, terang setara | Produk file utility, bukan konten editorial |

**Dial:** ENERGY 1 / RHYTHM 2 / MOTION 1.

**Aksesibilitas:** teks aksen di atas `accent-soft` memakai `text-accent-hover` (5.82:1 terang, 5.90:1 gelap). `text-accent` di atas `accent-soft` hanya 4.49:1 dan gagal AA.

