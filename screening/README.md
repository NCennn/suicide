# Model riset dan ONNX Runtime Web

Model sumber: ../../results/multimodal_riset/model.joblib. Model terpilih adalah
rata_visual_teks: rata-rata probabilitas regresi logistik teks dan visual_mean.
Urutan kelas sumber: tidak_krisis, krisis, percobaan. Kelas terakhir dipetakan
ke percobaan_bunuh_diri untuk enum database dan template laporan yang sudah ada.
Ambang operasional tetap berasal dari artefak (saat ini 0.4729812151476905),
bukan argmax tiga kelas.

Server memakai CLIP ViT-B-32, sampling dan normalisasi embedding, Whisper lokal,
penyaringan transkripsi, TF-IDF char_wb + word, imputer, serta scaler asli dari
modul pelatihan. Audio eGeMAPS, wajah, pose, dan optical flow tidak dijalankan
karena tidak dipakai model terpilih. Ekstraktor ekspresi antarmuka tetap terpisah.

Browser menjalankan dua regresi logistik, softmax, fallback prior modalitas
kosong, dan penggabungan probabilitas dalam satu graph ONNX. Worker WASM satu
thread menjaga antarmuka tetap responsif tanpa persyaratan COOP/COEP.
Model ONNX sekitar 118 KB; runtime WASM sekitar 14.9 MB sebelum kompresi dan
dapat di-cache browser. Model, loader .mjs, dan .wasm masuk build Vite dengan
nama ber-hash; tidak ada unduhan runtime dari CDN.

## Menjalankan lokal

Dari folder kalbu-web:

1. Pasang dependency Node dengan npm install.
2. Buat environment Python dan pasang dependency:

   ```bash
   python3.11 -m venv screening/.venv
   screening/.venv/bin/python -m pip install -r screening/requirements.txt
   ```

   FFmpeg dan FFprobe harus tersedia di PATH. PyTorch dan bobot CLIP/Whisper
   tetap memerlukan RAM/CPU server; pemindahan head ke browser tidak menghilangkan
   kebutuhan tersebut.

3. Atur backend/.env (path relatif terhadap folder backend):

   ```dotenv
   SCREENING_DIR=../screening
   SCREENING_MODEL_DIR=../../results/multimodal_riset
   ```

   Folder model harus memuat model.joblib, fitur_multimodal.py,
   latih_multimodal.py, assets/clip.pt, dan seluruh assets/whisper/.
   Hanya muat joblib dari artefak tepercaya milik proyek.

4. Bila model sumber berubah, ekspor dan verifikasi ulang:

   ```bash
   screening/.venv/bin/python screening/export_web_model.py
   screening/.venv/bin/python screening/check_web_model.py
   npm run build
   ```

   Commit kedua artefak frontend/src/models/multimodal.onnx dan multimodal.json
   bersama kode, lalu deploy frontend dan model server yang sesuai.

5. Jalankan npm run dev:backend dan npm run dev:frontend di terminal terpisah.
   Rekam video melalui halaman Tes. Setelah rekaman disimpan, analisis browser
   dilanjutkan dengan verifikasi dan penyimpanan laporan di server.

## Alur API dan keamanan

- POST /api/v1/videos/sessions/:sessionId/screening/features hanya untuk pasien
  pemilik rekaman yang sudah tersimpan. Respons fitur memakai Cache-Control:
  no-store. Fitur/transkrip tidak ditulis ke log atau penyimpanan browser.
- POST /api/v1/videos/sessions/:sessionId/screening menerima modelId dan tiga
  probabilitas ONNX. Server menghitung probabilitas asli, memeriksa identitas
  model dan selisih maksimum 1e-5, lalu menyimpan laporan dari server dalam
  transaksi yang sama dengan alur konsultasi. Prediksi dari klien tidak dipercaya.
- Permintaan tanpa hasil browser memakai model sumber di server. Ini juga
  fallback otomatis jika Worker/WASM tidak didukung atau gagal dimuat.
- Coba ulang hasil yang sudah tersimpan mengembalikan laporan lama. Fitur
  sementara hanya di memori worker (maksimum delapan sesi; entri lebih dari
  sepuluh menit dibersihkan pada permintaan berikutnya). Setelah final, cache
  sesi dibuang. Rekaman asli tetap privat dan tidak dihapus oleh inferensi.
- Potongan rekaman tidak lagi diunggah oleh UI: Whisper riset menilai video
  final utuh. Endpoint potongan lama tetap kompatibel untuk klien lama.

## Verifikasi dan batasan

check_web_model.py membandingkan jalur dua head dan ONNX terhadap predict_all
asli pada 16 kasus sintetis, termasuk teks kosong, Unicode, visual hilang, dan
nilai visual sebagian NaN. Engine ONNX Runtime Python dan ONNX Runtime Web WASM
(melalui Node) diperiksa pada kasus yang sama. Keputusan di sekitar ambang,
pemetaan percobaan, dan cache/protokol worker juga diperiksa. Uji browser nyata
dan video utuh tetap diperlukan sebelum rilis.

Browser menggunakan float32; keputusan dan laporan kanonis tetap dihitung
server dengan ambang asli. Kecepatan total terutama dipengaruhi decoding,
CLIP, Whisper, dan panjang rekaman. Belum ada klaim peningkatan latensi atau
kapasitas pengguna serentak. Worker masih berurutan; gunakan antrean/proses
terpisah bila hasil uji beban memerlukannya.

Deployment mengikuti cPanel tanpa Docker dan MySQL/MariaDB. Hosting harus
mengizinkan proses Python persisten beserta resource ML; bila tidak, praproses
memerlukan layanan komputasi terpisah. Sajikan file .wasm sebagai
application/wasm, aktifkan kompresi aset bila tersedia, dan izinkan Worker dari
origin aplikasi jika CSP diatur oleh hosting.

Model tetap merupakan model riset, bukan diagnosis. Kartu model sumber mencatat
keterbatasan generalisasi dan kebutuhan validasi klinis serta pemeriksaan
lisensi sebelum penggunaan produk.

Referensi: [konfigurasi ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html),
[path runtime WASM](https://onnxruntime.ai/docs/api/js/interfaces/Env.WasmFilePaths.html),
dan [batas konversi char_wb](https://onnx.ai/sklearn-onnx/_modules/skl2onnx/operator_converters/text_vectoriser.html).
