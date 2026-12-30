-- =====================================================================
-- DPW IMABA Malang — setup database (jalankan SEKALI di Supabase > SQL Editor)
-- Aman dijalankan ulang (idempotent).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Profil admin (supaya login admin dikenali sebagai SUPER_ADMIN)
-- ---------------------------------------------------------------------
insert into public.users (id, email, role)
select id, email, 'SUPER_ADMIN'
from auth.users
where id = 'bcee3b98-8d2a-4b97-a197-11e0d575d1fe'
on conflict (id) do update set role = 'SUPER_ADMIN';

alter table public.users enable row level security;
drop policy if exists "baca profil sendiri" on public.users;
create policy "baca profil sendiri" on public.users
  for select using (auth.uid() = id);

-- ---------------------------------------------------------------------
-- 2. Artikel kiriman pengunjung
-- ---------------------------------------------------------------------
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

drop policy if exists "kirim artikel" on public.article_submissions;
create policy "kirim artikel" on public.article_submissions
  for insert to anon, authenticated
  with check (status = 'PENDING' and char_length(title) <= 200);

drop policy if exists "admin kelola artikel" on public.article_submissions;
create policy "admin kelola artikel" on public.article_submissions
  for all to authenticated
  using (exists (select 1 from public.users u where u.id = auth.uid() and u.role in ('SUPER_ADMIN','ADMIN','EDITOR')))
  with check (exists (select 1 from public.users u where u.id = auth.uid() and u.role in ('SUPER_ADMIN','ADMIN','EDITOR')));

-- ---------------------------------------------------------------------
-- 3. Storage: pengunjung boleh unggah ke folder artikel/ dan pendaftaran/
--    (bucket `uploads` harus sudah ada dan bersifat public untuk dibaca)
-- ---------------------------------------------------------------------
drop policy if exists "unggah publik artikel dan pendaftaran" on storage.objects;
create policy "unggah publik artikel dan pendaftaran" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'uploads'
    and (name like 'artikel/%' or name like 'pendaftaran/%')
  );

-- ---------------------------------------------------------------------
-- 4. Pendaftaran anggota: pendaftar publik hanya boleh berstatus PENDING
-- ---------------------------------------------------------------------
drop policy if exists "daftar anggota hanya pending" on public.applications;
create policy "daftar anggota hanya pending" on public.applications
  for insert to anon, authenticated
  with check (status = 'PENDING');

-- ---------------------------------------------------------------------
-- 5. Cek hasil
-- ---------------------------------------------------------------------
select 'admin' as cek, id::text, email, role from public.users
where id = 'bcee3b98-8d2a-4b97-a197-11e0d575d1fe';
