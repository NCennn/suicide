"""Cek joblib -> jalur terpilih -> ONNX dengan fitur sintetis, tanpa data pasien."""
import argparse
from contextlib import redirect_stdout
import io
import json
from pathlib import Path
import sys
import subprocess
import tempfile
from unittest.mock import Mock, patch

import numpy as np
import onnxruntime as ort

from multimodal_runtime import LABELS, ResearchModel


def check_worker_cache(directory):
    import screening_worker
    fake = Mock()
    fake.prepare_video.return_value = ({"modelId": "synthetic"}, {"results": []})
    with tempfile.TemporaryDirectory() as temporary:
        video = Path(temporary) / "synthetic.video"
        video.write_bytes(b"synthetic")
        base = {"session": "synthetic", "path": str(video)}
        messages = [{**base, "id": 1, "prepare": True}, {**base, "id": 2, "prepare": True},
                    {**base, "id": 3, "final": True}, {**base, "id": 4, "prepare": True},
                    {"id": 5, "session": "synthetic", "drop": True},
                    {**base, "id": 6, "prepare": True, "path": str(video) + ".missing"}]
        output = io.StringIO()
        with patch.object(screening_worker, "ResearchModel", return_value=fake), \
             patch.object(sys, "argv", ["screening_worker.py", "--model-dir", str(directory)]), \
             patch.object(sys, "stdin", io.StringIO("\n".join(json.dumps(m) for m in messages) + "\ninvalid\n")), \
             redirect_stdout(output):
            screening_worker.main()
        replies = [json.loads(line) for line in output.getvalue().splitlines()]
        assert replies[0] == {"ready": True}
        assert replies[1]["features"] == replies[2]["features"]
        assert replies[3] == {"id": 3, "report": {"results": []}}
        assert replies[5] == {"id": 5, "ok": True}
        assert replies[6]["error"] == "FileNotFoundError" and replies[7]["error"] == "JSONDecodeError"
        assert fake.prepare_video.call_count == 2


def check(directory, onnx_path, browser_fixture=None):
    model = ResearchModel(directory)
    from fitur_multimodal import DIMS, norm, pack
    from latih_multimodal import decide, predict_all

    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    session = ort.InferenceSession(str(onnx_path), options, providers=["CPUExecutionProvider"])
    rng = np.random.default_rng(51)
    maximum_error, fixture, cases = 0.0, None, []
    texts = ["hari ini saya merasa tenang", "", "saya membutuhkan teman berbicara", "😊 É\u0301 saya baik"]
    for index in range(16):
        record = {name: np.full(width, np.nan, np.float32) for name, width in DIMS.items()}
        record.update(teks=norm(texts[index % 4]), shortcut_kata=np.zeros(1, np.float32),
                      shortcut_durasi=np.ones(1, np.float32), shortcut_kualitas=np.ones(4, np.float32),
                      avail=np.zeros(7, np.float32))
        if index % 5:
            vector = rng.normal(size=512).astype(np.float32)
            record["visual_mean"] = vector / np.linalg.norm(vector)
            if index == 6:
                record["visual_mean"][0] = np.nan
        record["avail"][[0, 4]] = [bool(record["teks"]), np.isfinite(record["visual_mean"]).any()]
        features, trusted = model.prepare_record(record)
        original = predict_all(model.saved["bundle"], pack([record]))[model.saved["chosen"]][0]
        np.testing.assert_allclose(trusted, original, atol=1e-12, rtol=0)
        feeds = {name: np.array([[value]], np.bool_) if isinstance(value, bool)
                 else np.array([value], np.float32) for name, value in features["inputs"].items()}
        actual = session.run(None, feeds)[0][0]
        np.testing.assert_allclose(actual, original, atol=1e-5, rtol=0)
        assert decide(actual, model.saved["threshold"])["tingkat"] == decide(original, model.saved["threshold"])["tingkat"]
        maximum_error = max(maximum_error, float(np.max(np.abs(actual - original))))
        cases.append({"features": features, "expected": original.tolist()})
        if index == 2:
            fixture = {"features": features, "expected": original.tolist()}
    threshold = model.saved["threshold"]
    assert decide(np.array([1 - threshold, threshold, 0]), threshold)["keputusan"] == "Ya"
    assert decide(np.array([1 - threshold + 1e-8, threshold - 1e-8, 0]), threshold)["keputusan"] == "Tidak"
    # Laporan memakai ambang asli dan enum database, termasuk subtype percobaan.
    model.extractor = type("FixtureExtractor", (), {"extract": lambda _, path: {**record, "transcript": "sintetis"}})()
    _, report = model.prepare_video("synthetic")
    assert report["results"][0]["prediction"] in LABELS
    assert report["threshold"] == threshold and report["modelId"] == features["modelId"]
    with patch.object(model, "prepare_record", return_value=(features, np.array([0.1, 0.2, 0.7]))):
        _, report = model.prepare_video("synthetic")
        assert report["results"][0]["prediction"] == "percobaan_bunuh_diri"
        assert report["decision"] == "Ya"
    check_worker_cache(directory)
    # Jalankan engine web yang sama tanpa memerlukan browser, port HTTP, atau data pasien.
    wasm_check = """
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as ort from 'onnxruntime-web';
const cases = JSON.parse(fs.readFileSync(0, 'utf8'));
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
const session = await ort.InferenceSession.create(fs.readFileSync(process.argv[1]), {executionProviders: ['wasm']});
let maximumError = 0;
for (const {features, expected} of cases) {
  const feeds = {};
  for (const name of ['teks', 'visual_mean']) {
    const values = features.inputs[name];
    feeds[name] = new ort.Tensor('float32', Float32Array.from(values), [1, values.length]);
    feeds[name + '_available'] = new ort.Tensor('bool', Uint8Array.of(Number(features.inputs[name + '_available'])), [1, 1]);
  }
  const output = await session.run(feeds);
  const probabilities = Array.from(output.probabilities.data);
  assert.equal(probabilities.length, 3);
  maximumError = Math.max(maximumError, ...probabilities.map((p, i) => Math.abs(p - expected[i])));
}
assert.ok(maximumError <= 0.00001, 'Web WASM differs from joblib: ' + maximumError);
await session.release();
console.log(JSON.stringify({cases: cases.length, max_probability_error: maximumError}));
"""
    result = subprocess.run(["node", "--input-type=module", "-e", wasm_check, str(Path(onnx_path).resolve())],
                            input=json.dumps(cases).encode(), capture_output=True, check=True,
                            cwd=Path(__file__).resolve().parents[1])
    wasm_result = json.loads(result.stdout)
    if browser_fixture:
        Path(browser_fixture).write_text(json.dumps(fixture))
    print(json.dumps({"cases": 16, "max_probability_error": maximum_error, "web_wasm": wasm_result,
                      "worker_cache": "ok", "modelId": model.model_id}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-dir", default=str(Path(__file__).resolve().parents[2] / "results/multimodal_riset"))
    parser.add_argument("--onnx", default=str(Path(__file__).resolve().parents[1] / "frontend/src/models/multimodal.onnx"))
    parser.add_argument("--browser-fixture")
    args = parser.parse_args()
    check(args.model_dir, args.onnx, args.browser_fixture)
