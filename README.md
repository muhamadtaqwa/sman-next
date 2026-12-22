# SMAN Next

Aplikasi sistem informasi dan administrasi **SMAN 13 Semarang** dengan tema gradasi ungu.

Aplikasi administrasi sekolah dengan Next.js App Router, TypeScript, Prisma, MariaDB, Zod, Tailwind CSS, shadcn/ui (Radix), Lucide React, dan Framer Motion.

## Menjalankan secara lokal

1. Nyalakan MariaDB XAMPP dan pastikan database `sman_next` tersedia.
2. Jika `.env` belum ada, salin `.env.example` dan isi `DATABASE_URL`.
3. Jalankan perintah berikut dari direktori proyek.

```powershell
npm.cmd ci
npm.cmd run db:generate
npm.cmd run dev
```

Buka [http://localhost:3000](http://localhost:3000). Akun pada salinan database memakai username dan password Laravel yang sama. Di Windows, gunakan `npm.cmd run build` dan `npm.cmd start` untuk menjalankan hasil build produksi.

## Menyiapkan database di komputer lain

- Buat database tujuan kosong dan impor ekspor database Laravel. Aplikasi memakai tabel data Laravel yang sudah ada, dengan tabel `next_sessions` untuk sesi Next.js. Jalankan SQL di `prisma/next-sessions.sql` pada database tujuan setelah impor.
- Untuk instalasi tanpa data lama, jalankan `npx.cmd prisma db push` pada database kosong dan buat akun admin dengan hash bcrypt melalui proses provisioning setempat. Jangan menjalankan `db push` pada database Laravel yang dipakai bersama.
- Salin PDF dari direktori Laravel `storage/app/public/rpp` ke `data/rpp`. Setel `RPP_STORAGE_DIR` jika folder PDF disimpan di lokasi lain.
- Untuk deployment di belakang reverse proxy, setel `APP_ORIGIN` ke origin publik, misalnya `https://sekolah.example`. Kamera dan GPS memakai izin browser dan memerlukan HTTPS atau localhost.

## Verifikasi

```powershell
npm.cmd run typecheck
npm.cmd run build
```
