"""Worker JSON-lines: prepare menghasilkan fitur browser; final menghasilkan laporan tepercaya."""
import argparse
from collections import OrderedDict
import json
from pathlib import Path
import sys
import time

from multimodal_runtime import ResearchModel


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-dir", required=True)
    args = parser.parse_args()
    model = ResearchModel(args.model_dir)
    prepared = OrderedDict()
    print(json.dumps({"ready": True}), flush=True)
    for line in sys.stdin:
        message = {}
        try:
            message = json.loads(line)
            now = time.monotonic()
            for key, value in list(prepared.items()):
                if now - value[0] > 600:
                    del prepared[key]
            session = str(message["session"])
            if message.get("drop"):
                prepared.pop(session, None)
                reply = {"ok": True}
            elif message.get("prepare") or message.get("final"):
                video = Path(message["path"]).resolve()
                signature = (str(video), video.stat().st_size, video.stat().st_mtime_ns)
                cached = prepared.get(session)
                if cached is None or cached[1] != signature:
                    features, report = model.prepare_video(video)
                    cached = (time.monotonic(), signature, features, report)
                if message.get("final"):
                    prepared.pop(session, None)
                    reply = {"report": cached[3]}
                else:
                    prepared[session] = cached
                    prepared.move_to_end(session)
                    while len(prepared) > 8:
                        prepared.popitem(last=False)
                    reply = {"features": cached[2]}
            else:
                # Klien lama boleh mengirim potongan; ASR model riset memakai video final utuh.
                reply = {"ok": True}
        except Exception as error:
            prepared.pop(str(message.get("session")), None)
            detail = ":" + error.name if isinstance(error, ModuleNotFoundError) and error.name else ""
            reply = {"error": type(error).__name__ + detail}  # Jangan log video, transkrip, atau fitur.
        print(json.dumps({"id": message.get("id"), **reply}, ensure_ascii=False, allow_nan=False), flush=True)


if __name__ == "__main__":
    main()
