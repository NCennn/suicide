-- DEMO: semua nama, email, NIM, kampus, dan nomor di bawah ini fiktif.
-- Nomor memakai awalan 0810 (disimpan 62810...), yang tidak dipakai operator seluler Indonesia, jadi tidak mengarah ke orang sungguhan.
UPDATE users SET full_name = 'Admin Cemilan Kalbu' WHERE email = 'admin@kalbu.test';
UPDATE users SET full_name = 'Dr. Andini Rahmawati, M.Kes', whatsapp = '6281020260101' WHERE email = 'lecturer@kalbu.test';
UPDATE users SET full_name = 'Laras Wulandari, M.Psi., Psikolog', whatsapp = '6281020260102' WHERE email = 'psychologist@kalbu.test';
UPDATE users SET full_name = 'Yoga Prasetyo, M.Psi., Psikolog', whatsapp = '6281020260103' WHERE email = 'external-psychologist@kalbu.test';
UPDATE users SET full_name = 'dr. Hendra Saputra, Sp.KJ', whatsapp = '6281020260104' WHERE email = 'psychiatrist@kalbu.test';

-- Akun pasien bawaan seeder dipakai sebagai mahasiswa tambahan agar daftar pasien dan statistik tidak kosong.
UPDATE users SET full_name = 'Raka Firmansyah' WHERE email = 'patient@kalbu.test';
UPDATE patient_profiles p JOIN users u ON u.id = p.user_id
SET p.student_id = '2301003', p.sex = 'male', p.university = 'Universitas Kalbu Nusantara', p.faculty = 'Fakultas Ilmu Kesehatan',
    p.study_program = 'S1 Keperawatan', p.phone = '6281020260213', p.parent_whatsapp = '6281020260203'
WHERE u.email = 'patient@kalbu.test';

INSERT INTO campus_leader_contacts (name, level, faculty, study_program, whatsapp) VALUES
  ('Prof. Dr. Sri Hartati, M.Kes.', 'rector', NULL, NULL, '6281020260301'),
  ('Dr. Agus Wibowo, M.Kep.', 'dean', 'Fakultas Ilmu Kesehatan', NULL, '6281020260302'),
  ('Ns. Maya Anggraini, M.Kep.', 'head_of_program', 'Fakultas Ilmu Kesehatan', 'S1 Keperawatan', '6281020260303');
