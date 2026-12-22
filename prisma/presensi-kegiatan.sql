-- Menambahkan kolom kegiatan pada tabel presensi_siswa untuk mendukung 8 kegiatan presensi.
-- Jalankan pada MariaDB/MySQL bila kolom kegiatan belum ada.

ALTER TABLE presensi_siswa
  ADD COLUMN kegiatan VARCHAR(32) NOT NULL DEFAULT 'kehadiran' AFTER nis;

CREATE INDEX presensi_siswa_tgl_kegiatan_idx ON presensi_siswa (tanggal, kegiatan);
CREATE INDEX presensi_siswa_nis_tgl_kegiatan_idx ON presensi_siswa (nis, tanggal, kegiatan);
