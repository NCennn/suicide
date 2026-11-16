// Redaksi PHQ-9 Indonesia: https://pdskji.org/phq.html (diakses 16 November 2026).
// Ubah versi bersama backend jika redaksi, urutan, atau pilihan jawaban berubah.
export const phq9Version = "phq9-id-v1";
export const phq9Questions = [
  "Kurang tertarik atau bergairah dalam melakukan apapun",
  "Merasa murung, muram atau putus asa",
  "Sulit tidur atau mudah terbangun, atau terlalu banyak tidur",
  "Merasa lelah atau kurang bertenaga",
  "Kurang nafsu makan atau makan terlalu banyak",
  "Kurang percaya diri, atau merasa gagal maupun mengecewakan diri sendiri atau keluarga",
  "Sulit berkonsentrasi pada sesuatu, misalnya membaca koran atau menonton televisi",
  "Bergerak atau berbicara sangat lambat sehingga orang lain memperhatikan, atau sebaliknya merasa resah atau gelisah sehingga lebih sering bergerak dari biasanya",
  "Merasa lebih baik mati atau melukai diri sendiri dengan cara apapun"
] as const;
export const phq9Options = [
  { value: 0, label: "Tidak sama sekali dalam 2 minggu" },
  { value: 1, label: "Beberapa hari dalam 2 minggu" },
  { value: 2, label: "Lebih dari separuh waktu dalam 2 minggu" },
  { value: 3, label: "Hampir setiap hari dalam 2 minggu" }
] as const;
