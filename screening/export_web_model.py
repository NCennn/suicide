"""Ekspor dua LR dan rata-rata ke ONNX standar; praproses tetap memakai pipeline asli di server."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np

from multimodal_runtime import ResearchModel


def export(directory, target):
    model = ResearchModel(directory)
    nodes, initializers, inputs, widths = [], [], [], {}

    def tensor(name, values):
        values = np.asarray(values, dtype=np.float32)
        initializers.append({"name": name, "dataType": 1, "dims": list(values.shape),
                             "floatData": values.reshape(-1).tolist()})

    def value(name, width, dtype=1):
        return {"name": name, "type": {"tensorType": {"elemType": dtype,
                "shape": {"dim": [{"dimValue": 1}, {"dimValue": width}]}}}}

    for name, fitted in model.heads.items():
        classifier = fitted["model"][-1]
        widths[name] = classifier.n_features_in_
        inputs.extend([value(name, widths[name]), value(name + "_available", 1, 9)])
        tensor(name + "_weights", classifier.coef_.T)
        tensor(name + "_bias", classifier.intercept_)
        tensor(name + "_prior", fitted["prior"].reshape(1, 3))
        nodes.extend([
            {"opType": "MatMul", "input": [name, name + "_weights"], "output": [name + "_dot"]},
            {"opType": "Add", "input": [name + "_dot", name + "_bias"], "output": [name + "_logits"]},
            {"opType": "Softmax", "input": [name + "_logits"], "output": [name + "_probability"],
             "attribute": [{"name": "axis", "type": 2, "i": 1}]},
            {"opType": "Where", "input": [name + "_available", name + "_probability", name + "_prior"],
             "output": [name + "_selected"]},
        ])
    tensor("two", [2])
    nodes.extend([
        {"opType": "Add", "input": ["teks_selected", "visual_mean_selected"], "output": ["sum"]},
        {"opType": "Div", "input": ["sum", "two"], "output": ["probabilities"]},
    ])
    graph = {"irVersion": 8, "producerName": "kalbu", "opsetImport": [{"domain": "", "version": 13}],
             "graph": {"name": "rata_visual_teks", "input": inputs, "output": [value("probabilities", 3)],
                       "initializer": initializers, "node": nodes}}
    # shortcut: skema protobuf bawaan ORT 1.31.1; periksa lokasi ini saat memperbarui dependency ORT.
    serializer = """
const fs = require('node:fs');
const {onnx} = require('./node_modules/onnxruntime-web/lib/onnxjs/ort-schema/protobuf/onnx.js');
const model = onnx.ModelProto.fromObject(JSON.parse(fs.readFileSync(0, 'utf8')));
const error = onnx.ModelProto.verify(model);
if (error) throw new Error(error);
process.stdout.write(onnx.ModelProto.encode(model).finish());
"""
    result = subprocess.run(["node", "-e", serializer], input=json.dumps(graph).encode(),
                            capture_output=True, check=True, cwd=Path(__file__).resolve().parents[1])
    target = Path(target)
    target.mkdir(parents=True, exist_ok=True)
    (target / "multimodal.onnx").write_bytes(result.stdout)
    metadata = {"modelId": model.model_id, "chosen": model.saved["chosen"],
                "threshold": model.saved["threshold"], "classes": list(model.saved["classes"]), "widths": widths}
    (target / "multimodal.json").write_text(json.dumps(metadata, indent=2) + "\n")
    print(json.dumps({"exported": str(target), "bytes": len(result.stdout), "modelId": model.model_id}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-dir", default=str(Path(__file__).resolve().parents[2] / "results/multimodal_riset"))
    parser.add_argument("--output", default=str(Path(__file__).resolve().parents[1] / "frontend/src/models"))
    args = parser.parse_args()
    export(args.model_dir, args.output)
