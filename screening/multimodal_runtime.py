"""Praproses asli dan dua head yang dipilih model riset, tanpa ekstraktor yang tidak dipakai."""
import hashlib
import sys
from pathlib import Path

import joblib
import numpy as np

LABELS = ("tidak_krisis", "krisis", "percobaan_bunuh_diri")
DISCLAIMER = "Bukan diagnosis. Sinyal skrining untuk ditinjau tenaga profesional."
HEADS = ("teks", "visual_mean")


class ResearchModel:
    def __init__(self, directory):
        self.directory = Path(directory).resolve()
        sys.path.insert(0, str(self.directory))
        from fitur_multimodal import Extractor, decode_audio, norm, probe, sample_frames
        from latih_multimodal import decide, predict_one

        model_file = self.directory / "model.joblib"
        self.model_id = hashlib.sha256(model_file.read_bytes()).hexdigest()
        self.saved = joblib.load(model_file)  # Hanya artefak lokal milik proyek, bukan unggahan pengguna.
        if self.saved["chosen"] != "rata_visual_teks" or tuple(self.saved["classes"]) != ("tidak_krisis", "krisis", "percobaan"):
            raise ValueError("Ekspor web hanya mendukung rata_visual_teks dengan tiga kelas riset asli")
        self.heads = {name: self.saved["bundle"]["base"][name] for name in HEADS}
        for fitted in self.heads.values():
            if fitted["model"] is None or list(fitted["model"].classes_) != [0, 1, 2]:
                raise ValueError("Head model tidak kompatibel dengan ekspor web")
        self.decide, self.predict_one = decide, predict_one
        self.extractor = None

        class VisualTextExtractor(Extractor):
            def __init__(extractor):
                import open_clip
                import torch
                extractor.assets = self.directory / "assets"
                extractor.config = self.saved["config"]
                extractor.device, extractor.asr = "cpu", None
                torch.set_num_threads(extractor.config["cpu_threads"])
                extractor.clip, _, extractor.preprocess = open_clip.create_model_and_transforms(
                    "ViT-B-32", pretrained=str(extractor.assets / "clip.pt"), device="cpu")
                extractor.clip.eval().requires_grad_(False)

            def extract(extractor, video):
                _, has_audio = probe(video)
                embeddings, last_visual = [], -np.inf
                # Tetap memakai grid waktu pelatihan, termasuk untuk video dengan FPS tidak bulat.
                for time_s, frame in sample_frames(video, extractor.config["fps"]):
                    if time_s - last_visual + 1e-6 >= 1 / extractor.config["visual_fps"]:
                        embeddings.append(extractor.visual_vector(frame))
                        last_visual = time_s
                if not embeddings:
                    raise ValueError("Tidak ada frame video yang dapat didekode")
                transcript, flag, confidence = (extractor.transcribe(decode_audio(video)) if has_audio
                                                 else ("", "tanpa_audio", np.nan))
                text = norm(transcript)
                reliable = bool(text) and flag == "ok" and (not np.isfinite(confidence) or confidence >= -1)
                return {"teks": text if reliable else "", "visual_mean": np.stack(embeddings).mean(0),
                        "transcript": transcript}

        self.extractor_class = VisualTextExtractor

    def prepare_record(self, record):
        inputs, probabilities = {}, []
        for name, fitted in self.heads.items():
            value = record[name]
            available = bool(value) if name == "teks" else bool(np.isfinite(value).any())
            pipeline = fitted["model"]
            if available:
                raw = np.asarray([value], dtype=object if name == "teks" else np.float32)
                if name != "teks":
                    raw = raw[:, fitted["columns"]]
                transformed = pipeline[:-1].transform(raw)
                if hasattr(transformed, "toarray"):
                    transformed = transformed.toarray()
                vector = np.asarray(transformed, dtype=np.float32).reshape(-1)
            else:
                vector = np.zeros(pipeline[-1].n_features_in_, dtype=np.float32)
            if vector.shape != (pipeline[-1].n_features_in_,) or not np.isfinite(vector).all():
                raise ValueError("Fitur model tidak sah")
            inputs[name] = vector.tolist()
            inputs[name + "_available"] = available
            probabilities.append(self.predict_one(fitted, {name: np.asarray([value], dtype=object if name == "teks" else np.float32)})[0])
        return {"modelId": self.model_id, "inputs": inputs}, np.mean(probabilities, axis=0)

    def prepare_video(self, video):
        if self.extractor is None:
            self.extractor = self.extractor_class()
        record = self.extractor.extract(video)
        features, probability = self.prepare_record(record)
        decision = self.decide(probability, self.saved["threshold"])
        prediction = LABELS[("tidak_krisis", "krisis", "percobaan").index(decision["tingkat"])]
        report = {
            "results": [{"model": "multimodal-riset (rata_visual_teks)", "prediction": prediction,
                         "probabilities": dict(zip(LABELS, probability.tolist())), "model_test_scores": None}],
            "modelId": self.model_id, "threshold": self.saved["threshold"],
            "decision": decision["keputusan"], "confidence": decision["keyakinan"],
            "modalities": {"teks": features["inputs"]["teks_available"], "visual": True},
            "transcript": record["transcript"], "whisper_model": self.saved["config"]["asr"],
            "disclaimer": DISCLAIMER,
        }
        return features, report
