"""Proses skrining yang tetap hidup untuk backend: model dimuat sekali, transkripsi berjalan selama merekam.

Protokol: satu JSON per baris di stdin, satu balasan JSON per baris di stdout (id yang sama).
  {"id": 1, "session": "<id>", "path": "<rekaman sejauh ini>"}                 -> {"id": 1, "ok": true}
  {"id": 2, "session": "<id>", "path": "<video final>", "final": true}         -> {"id": 2, "report": {...}}
  {"id": 3, "session": "<id>", "drop": true}                                  -> {"id": 3, "ok": true}

Transkrip: Whisper per potongan sampai jeda bicara terakhir (sama dengan worker Kalbu).
Klasifikasi: SVM multimodal (Model/app.py): fitur ResNet50 ONNX dari frame pertama + rata-rata 13 MFCC dari
10 detik pertama audio, digabung (2061 fitur).

HASIL INI BUKAN DIAGNOSIS. Teks transkrip hanya keluar lewat pipe ke backend, tidak pernah dicetak ke konsol.
    python screening_worker.py --svm ../../Model/haf/multimodal_svm_model.pkl \
        --onnx ../../Model/onnx/resnet50_visual_extractor.onnx [--self-check video.webm]
"""
import argparse
import io
import json
import os
import sys

import cv2
import joblib
import librosa
import numpy as np
import onnxruntime as ort
from PIL import Image

SR = 16000
# Urutan = indeks kelas SVM (classes_ = [0, 1, 2]): '1.krisis', '2.tidak krisis', '3.percobaan bunuh diri' di app.py.
# Nama = nilai enum depression_status di database.
LABELS = ["krisis", "tidak_krisis", "percobaan_bunuh_diri"]
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)
DISCLAIMER = "Bukan diagnosis. Sinyal skrining untuk ditinjau tenaga profesional."


def preprocess(img):
    """= torchvision Resize(256) + CenterCrop(224) + ToTensor + Normalize (app.py), tanpa memuat torch."""
    w, h = img.size
    short, long = (w, h) if w <= h else (h, w)
    size = (256, int(256 * long / short)) if w <= h else (int(256 * long / short), 256)
    img = img.resize(size, Image.BILINEAR)
    w, h = img.size
    top, left = int(round((h - 224) / 2.0)), int(round((w - 224) / 2.0))
    x = np.asarray(img.crop((left, top, left + 224, top + 224)), dtype=np.float32) / 255.0
    return ((x - MEAN) / STD).transpose(2, 0, 1)[None]


class Classifier:
    def __init__(self, svm_path, onnx_path):
        self.svm = joblib.load(svm_path)
        self.onnx = ort.InferenceSession(onnx_path)
        assert self.svm.n_features_in_ == 2048 + 13, self.svm.n_features_in_
        assert list(self.svm.classes_) == [0, 1, 2], self.svm.classes_

    def visual(self, image_bytes):
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        out = self.onnx.run(None, {self.onnx.get_inputs()[0].name: preprocess(img)})
        return np.squeeze(out[0]).flatten()

    def features(self, video_path):
        cap = cv2.VideoCapture(video_path)
        ok, frame = cap.read()
        cap.release()
        # app.py mengisi nol bila gagal; di sini gagal = error, agar tidak ada laporan dari fitur palsu.
        if not ok:
            raise ValueError("frame video tidak bisa dibaca")
        v = self.visual(cv2.imencode(".jpg", frame)[1].tobytes())  # lewat JPEG seperti app.py
        y, sr = librosa.load(video_path, sr=None, duration=10)
        a = np.mean(librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13), axis=1) if len(y) else np.zeros(13, dtype=np.float32)
        return np.concatenate([v, a]).reshape(1, -1)

    def result(self, video_path):
        proba = self.svm.predict_proba(self.features(video_path))[0]
        return {
            "model": "multimodal-svm (resnet50+mfcc)",
            "probabilities": {label: round(float(p), 4) for label, p in zip(LABELS, proba)},
            "prediction": LABELS[int(proba.argmax())],
            "model_test_scores": None,  # belum ada metrik evaluasi dari pemilik model; jangan dikarang
        }


def new_state():
    return {"done": 0.0, "texts": []}


def transcribe(model, audio):
    segments, info = model.transcribe(audio, language="id", task="transcribe", beam_size=5, vad_filter=True,
                                      vad_parameters={"min_silence_duration_ms": 500},
                                      condition_on_previous_text=False)  # mengurangi halusinasi berulang
    return [s.text.strip() for s in segments]


def advance(model, state, audio, final=False):
    """Transkripsi audio sejak state["done"] (detik) sampai jeda terakhir, atau sampai habis bila final."""
    from faster_whisper.vad import VadOptions, get_speech_timestamps
    new = audio[int(state["done"] * SR):]
    if final:
        cut = len(new)
    else:
        speech = get_speech_timestamps(new, VadOptions(min_silence_duration_ms=500))
        if not speech:  # hening: sisakan 1 s ujung untuk ucapan yang baru mulai
            state["done"] += max(0, len(new) - SR) / SR
            return
        if len(speech) < 2:  # ucapan terakhir mungkin belum selesai
            return
        cut = (speech[-2]["end"] + speech[-1]["start"]) // 2
    if cut == 0:
        return
    state["texts"] += transcribe(model, new[:cut])
    state["done"] += cut / SR


def final_report(classifier, model, whisper_name, state, path):
    from faster_whisper import decode_audio
    advance(model, state, decode_audio(path), final=True)
    return {"results": [classifier.result(path)], "transcript": " ".join(state["texts"]),
            "whisper_model": whisper_name, "disclaimer": DISCLAIMER}


def self_check(classifier, video):
    """Cek bentuk fitur dan keluaran SVM tanpa Whisper. Isi prediksi tidak dicek (tergantung video)."""
    fused = classifier.features(video)
    assert fused.shape == (1, 2061), fused.shape
    r = classifier.result(video)
    assert r["prediction"] in LABELS and abs(sum(r["probabilities"].values()) - 1) < 1e-3, r
    print(json.dumps({"self_check": "ok", "result": r}))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--svm", required=True)
    parser.add_argument("--onnx", required=True)
    parser.add_argument("--whisper-model", default="large-v3-turbo")
    parser.add_argument("--self-check", metavar="VIDEO")
    args = parser.parse_args()

    classifier = Classifier(args.svm, args.onnx)
    if args.self_check:
        return self_check(classifier, args.self_check)

    from faster_whisper import WhisperModel, decode_audio
    model = WhisperModel(args.whisper_model, device="cpu", compute_type="int8", cpu_threads=os.cpu_count() or 4)
    states = {}
    print(json.dumps({"ready": True}), flush=True)
    for line in sys.stdin:
        msg = json.loads(line)
        try:
            if msg.get("drop"):
                states.pop(msg["session"], None)
                reply = {"ok": True}
            elif msg.get("final"):
                state = states.pop(msg["session"], None) or new_state()
                reply = {"report": final_report(classifier, model, args.whisper_model, state, msg["path"])}
            else:
                advance(model, states.setdefault(msg["session"], new_state()), decode_audio(msg["path"]))
                reply = {"ok": True}
        except Exception as error:  # satu rekaman rusak tidak boleh mematikan worker untuk sesi lain
            states.pop(msg.get("session"), None)
            reply = {"error": f"{type(error).__name__}: {str(error)[:300]}"}
        print(json.dumps({"id": msg.get("id"), **reply}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
