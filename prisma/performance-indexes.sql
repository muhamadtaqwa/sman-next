-- Indeks tambahan untuk optimasi query SMAN Next pada MariaDB/MySQL.
-- Jalankan manual pada database tujuan (bukan `prisma db push`) bila belum ada.

CREATE INDEX siswas_status_gender_idx ON siswas (status, jenis_kelamin);
CREATE INDEX siswas_nama_lengkap_idx ON siswas (nama_lengkap);
CREATE INDEX siswas_qr_code_idx ON siswas (qr_code);

CREATE INDEX pembayaran_nis_idx ON pembayaran (nis);
CREATE INDEX pembayaran_jenis_idx ON pembayaran (jenis);
CREATE INDEX pembayaran_status_verifikasi_idx ON pembayaran (status_verifikasi);
CREATE INDEX pembayaran_created_at_idx ON pembayaran (created_at);

CREATE INDEX logins_created_at_idx ON logins (created_at);

CREATE INDEX presensi_guru_tanggal_idx ON presensi_guru (tanggal);
CREATE INDEX presensi_guru_guru_tanggal_idx ON presensi_guru (guru_id, tanggal);

CREATE INDEX presensi_siswa_tanggal_idx ON presensi_siswa (tanggal);
CREATE INDEX presensi_siswa_nis_tanggal_idx ON presensi_siswa (nis, tanggal);

CREATE INDEX next_sessions_last_activity_idx ON next_sessions (last_activity);
