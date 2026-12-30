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
-- 2. Storage: pendaftar publik boleh unggah foto ke folder pendaftaran/
--    (bucket `uploads` harus sudah ada dan bersifat public untuk dibaca)
-- ---------------------------------------------------------------------
drop policy if exists "unggah publik artikel dan pendaftaran" on storage.objects;
create policy "unggah publik artikel dan pendaftaran" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'uploads'
    and name like 'pendaftaran/%'
  );

-- ---------------------------------------------------------------------
-- 3. Pendaftaran anggota: pendaftar publik hanya boleh berstatus PENDING
-- ---------------------------------------------------------------------
drop policy if exists "daftar anggota hanya pending" on public.applications;
create policy "daftar anggota hanya pending" on public.applications
  for insert to anon, authenticated
  with check (status = 'PENDING');

-- ---------------------------------------------------------------------
-- 4. Cek hasil
-- ---------------------------------------------------------------------
select 'admin' as cek, id::text, email, role from public.users
where id = 'bcee3b98-8d2a-4b97-a197-11e0d575d1fe';
