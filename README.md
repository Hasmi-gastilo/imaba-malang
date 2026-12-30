# DPW IMABA Malang

Website resmi dan sistem informasi **Dewan Perwakilan Wilayah Ikatan Mahasiswa Bata-Bata Malang**.

## Arsitektur

Situs **statis** (HTML + CSS + JavaScript murni, tanpa build step). Tidak ada server sendiri:
browser langsung berbicara dengan **Supabase** (Postgres, Auth, Storage) lewat `supabase-js` dari CDN.

```
index.html, berita*.html, agenda*.html, program.html, profil.html, ...   halaman publik
daftar.html, verifikasi.html, login.html                                  pendaftaran & login
admin/*.html                                                              panel admin (CMS)
js/supabase-init.js   klien Supabase (URL + anon key)
js/api.js             kelas API: semua akses data & auth (window.api)
js/main_v2.js         UI halaman publik
js/admin-shared.js    helper umum panel admin
js/sanitize.js        esc(), safeUrl(), sanitizeHTML() — pencegah XSS
css/                  style.css, responsive.css, admin-common.css
```

### Tabel Supabase yang dipakai
`users` (profil + `role`), `homepage_data`, `news`, `pages` (slug `profil`, `sejarah`), `events`,
`programs`, `pengurus`, `applications` (pendaftar; status `PENDING` / `ACTIVE` / `ALUMNI` / ditolak).
Storage bucket: `uploads`.

### Role
`SUPER_ADMIN`, `ADMIN` (akses panel admin), `EDITOR`, `KADERISASI_ADMIN`, `MEMBER`.
Role dibaca **hanya** dari kolom `users.role`.

## Keamanan — baca sebelum deploy

- Anon key di `js/supabase-init.js` memang publik. **Keamanan data sepenuhnya bergantung pada Row Level Security (RLS)**.
  Guard di sisi browser (`requireAdmin`) hanya soal tampilan; jangan dianggap batas keamanan.
- Kebijakan RLS minimal yang harus ada:
  - Semua tabel: `RLS enabled`.
  - `news`, `events`, `programs`, `pengurus`, `pages`, `homepage_data`: `SELECT` publik; `INSERT/UPDATE/DELETE` hanya untuk user yang `users.role` ∈ (`SUPER_ADMIN`, `ADMIN`).
  - `applications`: `INSERT` publik **dengan `WITH CHECK (status = 'PENDING')`**; `SELECT/UPDATE/DELETE` hanya admin.
    (Tabel ini berisi data pribadi; pertimbangkan view publik terbatas untuk daftar anggota.)
  - Storage `uploads`: upload publik hanya ke folder `pendaftaran/`; selebihnya admin.
- Semua data dari database yang disisipkan ke `innerHTML` wajib lewat `esc()` / `safeUrl()`;
  HTML kaya (isi berita, profil, sejarah) lewat `sanitizeHTML()` (DOMPurify).
- Jangan commit kunci rahasia (`firebase-key.json`, `.env`, service-role key). Hanya anon key yang boleh ada di frontend.

## Menjalankan lokal

Cukup layani folder ini dengan server statis, mis.:

```bash
npx serve .
# atau
python -m http.server 8000
```

Lalu buka `http://localhost:8000`. Panel admin ada di `/admin/` (login lewat `login.html`).

## Deploy

Unggah seluruh folder ke hosting statis (Vercel, Netlify, GitHub Pages, dll.).
Setelah mengubah file JS/CSS, naikkan query `?v=` pada tag `<script>`/`<link>` agar cache browser diperbarui.

## Menulis Artikel & Cerpen

Admin punya menu terpisah: **Artikel** dan **Cerpen** (selain **Berita**). Isi bisa diketik/ditempel,
atau diimpor dari file Word (.docx) atau PDF lewat tombol "Impor dari Word (.docx) atau PDF". Pilih **Publish Sekarang** supaya
tampil di beranda (bagian "Artikel" dan "Cerpen"). Keduanya disimpan di tabel `news` dengan kolom
`category` = `Artikel` / `Cerpen`, jadi tidak perlu tabel baru.

Format isi: tombol **B** / **I** / **Judul** di formulir (atau ketik `**tebal**`, `*miring*`, `## judul`).
Baris kosong = paragraf baru. Impor Word membawa tebal/miring/judul; impor PDF mengenali judul dari ukuran huruf.
