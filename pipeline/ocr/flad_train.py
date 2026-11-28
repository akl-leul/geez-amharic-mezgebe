"""Fine-tune Tesseract's Amharic model (tessdata_best/amh) on Flad 1872 Ge'ez lines built by ocr.flad_gt.

    python -m ocr.flad_train --iterations 3000
Writes raw/tessdata/flad.traineddata and raw/flad1872/train/report.json.

Held-out pages (every 10th Ge'ez canvas) are never trained on; they measure the result.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import cv2

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ocr.flad_gt import GT_DIR, RAW, TESSDATA, TESSERACT  # noqa: E402

TOOLS = Path(TESSERACT).parent
WORK = RAW / "train"
BASE = "amh"
OUT_NAME = "flad"


def run(args: list, **kw) -> subprocess.CompletedProcess:
    env = {**os.environ, "TESSDATA_PREFIX": str(TESSDATA), "OMP_THREAD_LIMIT": "1"}
    return subprocess.run([str(a) for a in args], capture_output=True, env=env, **kw)


def ensure_configs() -> None:
    """lstm.train config lives in tessdata/configs; copy Tesseract's configs into our local tessdata."""
    src, dst = TOOLS / "tessdata" / "configs", TESSDATA / "configs"
    if not dst.exists():
        shutil.copytree(src, dst)


def make_lstmf(png: Path) -> Path | None:
    """One line image + its .gt.txt -> WordStr box file -> .lstmf (Tesseract's training sample format)."""
    gt = png.with_suffix("").with_suffix(".gt.txt").read_text(encoding="utf-8").strip()
    h, w = cv2.imread(str(png), cv2.IMREAD_GRAYSCALE).shape
    box = png.with_suffix(".box")
    # newline="\n": on Windows the default "\r\n" corrupts box and list files for the Tesseract tools
    box.write_text(f"WordStr 0 0 {w} {h} 0 #{gt}\n\t 0 0 {w} {h} 0\n", encoding="utf-8", newline="\n")
    stem = png.with_suffix("")
    r = run([TESSERACT, png, stem, "--psm", "13", "-l", BASE, "lstm.train"])
    out = stem.with_suffix(".lstmf")
    return out if out.exists() else None


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--iterations", type=int, default=3000)
    ap.add_argument("--holdout-every", type=int, default=10)
    a = ap.parse_args()

    ensure_configs()
    WORK.mkdir(parents=True, exist_ok=True)
    pngs = sorted(GT_DIR.glob("c*_l*.png"))
    canvases = sorted({p.name[1:4] for p in pngs})
    held = set(canvases[::a.holdout_every])
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=16) as ex:
        made = list(ex.map(make_lstmf, pngs))
    train, evl = [], []
    for p, f in zip(pngs, made):
        if f:
            (evl if p.name[1:4] in held else train).append(f)
    (WORK / "train.txt").write_text("\n".join(map(str, train)) + "\n", encoding="utf-8", newline="\n")
    (WORK / "eval.txt").write_text("\n".join(map(str, evl)) + "\n", encoding="utf-8", newline="\n")
    print(f"train lines {len(train)}, eval lines {len(evl)} (held-out canvases {sorted(held)})")

    base_td = TESSDATA / f"{BASE}.traineddata"
    base_lstm = WORK / f"{BASE}.lstm"
    run([TOOLS / "combine_tessdata.exe", "-e", base_td, base_lstm], check=True)

    def evaluate(model: Path, traineddata: Path) -> str:
        r = run([TOOLS / "lstmeval.exe", "--model", model, "--traineddata", traineddata,
                 "--eval_listfile", WORK / "eval.txt"])
        return (r.stderr + r.stdout).decode("utf-8", "replace").strip().splitlines()[-1]

    before = evaluate(base_lstm, base_td)
    print("before:", before, flush=True)

    ckpt = WORK / OUT_NAME
    r = run([TOOLS / "lstmtraining.exe", "--model_output", ckpt, "--continue_from", base_lstm,
             "--traineddata", base_td, "--train_listfile", WORK / "train.txt",
             "--eval_listfile", WORK / "eval.txt", "--max_iterations", a.iterations,
             "--target_error_rate", "0.005"])
    log = (r.stderr + r.stdout).decode("utf-8", "replace")
    (WORK / "lstmtraining.log").write_text(log, encoding="utf-8")
    print("\n".join(log.strip().splitlines()[-6:]), flush=True)

    best = WORK / f"{OUT_NAME}_checkpoint"
    out_td = TESSDATA / f"{OUT_NAME}.traineddata"
    run([TOOLS / "lstmtraining.exe", "--stop_training", "--continue_from", best,
         "--traineddata", base_td, "--model_output", out_td], check=True)
    after = evaluate(best, base_td)
    print("after:", after)
    (WORK / "report.json").write_text(json.dumps({
        "train_lines": len(train), "eval_lines": len(evl), "held_out_canvases": sorted(held),
        "iterations": a.iterations, "before": before, "after": after}, indent=1), encoding="utf-8")
    print("wrote", out_td)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
