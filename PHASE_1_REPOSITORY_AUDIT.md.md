Audit Phase 1 dan rencana implementasi LennTera tersedia di PHASE_1_REPOSITORY_AUDIT.md (Docs/PHASE_1_REPOSITORY_AUDIT.md). Dokumen ini mencakup alur aktual dan usulan, inventaris API dan hak akses, kesenjangan modul M1–M12, strategi migrasi, serta file yang terdampak per tahap. Source code dan dokumentasi asli tetap utuh.



**Temuan prioritas**

- Konfigurasi skrining yang ada memungkinkan hasil model memulai alur pendampingan otomatis. Jalur video dan PHQ-9 memiliki endpoint tersendiri. Status aktivasi di produksi belum terverifikasi.
- Admin lama dapat membaca rekam peserta tanpa penugasan. Direktori akun wali dan pembentukan hubungan dari nomor profil juga perlu dibatasi melalui verifikasi hubungan.
- Jalur WhatsApp dapat mendistribusikan laporan ke luar aplikasi, termasuk melalui alur kampus lama. Transkripsi browser dapat beralih ke layanan cloud. Rencana Phase 2 mengusulkan pembatasan di server sebelum perubahan antarmuka.

**Verifikasi lokal:** build backend dan frontend lulus, serta 231 tes lulus. Lint backend gagal karena dua impor tidak terpakai. Verifikasi cPanel, migrasi MySQL/MariaDB di staging, dan validasi klinis belum dilakukan. Folder `Docs/` saat ini diabaikan Git, sehingga laporan tersedia di workspace lokal.



**Mohon konfirmasi sebelum Phase 2:** apakah cPanel tanpa Docker tetap menjadi target resmi meski CI/CD saat ini memakai Docker? Apakah Phase 2 boleh dimulai dengan menonaktifkan jalur eksperimental dan pengiriman sensitif, lalu mencabut akses akademik aktif sambil mempertahankan riwayatnya? Mohon sertakan panduan penelitian primer versi 5 Desember 2026 untuk mengonfirmasi instrumen, rekrutmen, dan aturan wali. Implementasi menunggu persetujuan Anda.