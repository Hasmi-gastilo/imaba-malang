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
`programs`, `pengurus`, `applications`, `article_submissions` (artikel kiriman pengunjung) (pendaftar; status `PENDING` / `ACTIVE` / `ALUMNI` / ditolak).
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

## Fitur Kirim Artikel

Pengunjung mengirim artikel di `kirim-artikel.html` (ketik/tempel teks, atau unggah file Word/PDF, maks. 5MB).
Admin meninjaunya di menu **Artikel Masuk**; menerima artikel teks otomatis membuat **draft** di menu Berita.

SQL satu kali di Supabase:

```sql
create table if not exists public.article_submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  author_name text not null,
  author_contact text not null,
  title text not null,
  content text,
  file_url text,
  file_name text,
  status text not null default 'PENDING'
);
alter table public.article_submissions enable row level security;

-- Pengunjung hanya boleh mengirim (status wajib PENDING), tidak boleh membaca.
create policy "kirim artikel" on public.article_submissions
  for insert to anon, authenticated
  with check (status = 'PENDING' and char_length(title) <= 200);

-- Admin boleh melihat/mengubah/menghapus.
create policy "admin kelola artikel" on public.article_submissions
  for all to authenticated
  using (exists (select 1 from public.users u where u.id = auth.uid() and u.role in ('SUPER_ADMIN','ADMIN','EDITOR')))
  with check (exists (select 1 from public.users u where u.id = auth.uid() and u.role in ('SUPER_ADMIN','ADMIN','EDITOR')));
```

Storage `uploads` harus mengizinkan unggah anonim ke folder `artikel/`.
