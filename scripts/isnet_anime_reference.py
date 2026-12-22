#!/usr/bin/env python3
"""Generate reproducible CPU reference tensors/masks for the pinned IS-Net-Anime ONNX.

Reference contract: rembg v2.0.94 (MIT), dis_anime.py + BaseSession.normalize.
This script is intentionally opt-in and is not part of normal app startup/CI.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import urllib.request
from pathlib import Path

EXPECTED_MODEL_BYTES = 176_069_933
EXPECTED_MODEL_SHA256 = "f15622d853e8260172812b657053460e20806f04b9e05147d49af7bed31a6e99"
MODEL_URL = "https://huggingface.co/BritishWerewolf/IS-Net-Anime/resolve/99b14ab0ce4311317febbfad1d2fc00da5ea6d90/onnx/model.onnx"
REMBG_REFERENCE = "v2.0.94"
MODEL_INPUT_NAME = "img"
MODEL_SIZE = (1024, 1024)
MEAN = (0.485, 0.456, 0.406)
STD = (1.0, 1.0, 1.0)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def ensure_pinned_model(path: Path) -> str:
    """Download the immutable model revision only when no local model exists."""
    if not path.is_file():
        path.parent.mkdir(parents=True, exist_ok=True)
        partial = path.with_suffix(path.suffix + ".partial")
        request = urllib.request.Request(
            MODEL_URL,
            headers={"User-Agent": "ASTRIX-Pocket-Worlds-ISNet-Parity/1.0"},
        )
        digest = hashlib.sha256()
        byte_count = 0
        try:
            with urllib.request.urlopen(request, timeout=60) as response, partial.open("wb") as target:
                while True:
                    chunk = response.read(1024 * 1024)
                    if not chunk:
                        break
                    target.write(chunk)
                    digest.update(chunk)
                    byte_count += len(chunk)
                target.flush()
                os.fsync(target.fileno())
            if byte_count != EXPECTED_MODEL_BYTES or digest.hexdigest() != EXPECTED_MODEL_SHA256:
                partial.unlink(missing_ok=True)
                raise SystemExit(
                    "Downloaded model failed pinned integrity check: "
                    f"bytes={byte_count}, sha256={digest.hexdigest()}"
                )
            partial.replace(path)
        except Exception:
            partial.unlink(missing_ok=True)
            raise
    byte_count = path.stat().st_size
    digest_hex = sha256_file(path)
    if byte_count != EXPECTED_MODEL_BYTES or digest_hex != EXPECTED_MODEL_SHA256:
        raise SystemExit(
            "Refusing to run an unpinned model artifact: "
            f"size={byte_count}, sha256={digest_hex}"
        )
    return digest_hex


def rembg_v2_0_94_input(image, np, Image):
    """Mirror BaseSession.normalize exactly for IS-Net-Anime."""
    rgb = image.convert("RGB").resize(MODEL_SIZE, Image.Resampling.LANCZOS)
    pixels = np.asarray(rgb)
    levels = np.arange(256, dtype=np.float64) / max(float(pixels.max()), 1e-6)
    tensor = np.empty((1, 3, rgb.height, rgb.width), dtype=np.float32)
    for channel in range(3):
        lookup = ((levels - MEAN[channel]) / STD[channel]).astype(np.float32)
        tensor[0, channel] = lookup[pixels[:, :, channel]]
    return tensor


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, help="Optional local model.onnx; downloads the pinned artifact if omitted or missing")
    parser.add_argument("--output", required=True, type=Path, help="Directory for local reference artifacts")
    parser.add_argument("images", nargs="+", type=Path, help="Licensed local fixture images")
    args = parser.parse_args()

    try:
        import numpy as np
        import onnxruntime as ort
        from PIL import Image
    except ImportError as exc:
        raise SystemExit("Install numpy, Pillow and onnxruntime before running this reference harness.") from exc

    args.output.mkdir(parents=True, exist_ok=True)
    model_path = args.model or (args.output / "model.onnx")
    model_hash = ensure_pinned_model(model_path)
    model_size = model_path.stat().st_size

    session = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])
    inputs = session.get_inputs()
    outputs = session.get_outputs()
    if len(inputs) != 1 or inputs[0].name != MODEL_INPUT_NAME:
        raise SystemExit(f"Unexpected ONNX inputs: {[(x.name, x.type, x.shape) for x in inputs]}")
    if inputs[0].type != "tensor(float)" or inputs[0].shape != [1, 3, 1024, 1024]:
        raise SystemExit(f"Unexpected ONNX input contract: {inputs[0].type} {inputs[0].shape}")
    if len(outputs) != 1:
        raise SystemExit(f"Expected one raw ONNX output, got: {[(x.name, x.type, x.shape) for x in outputs]}")

    manifest = {
        "reference": f"rembg {REMBG_REFERENCE}",
        "model": {
            "bytes": model_size,
            "sha256": model_hash,
            "url": MODEL_URL,
            "input": {"name": inputs[0].name, "type": inputs[0].type, "shape": inputs[0].shape},
            "raw_output": {
                "name": outputs[0].name,
                "type": outputs[0].type,
                "shape": outputs[0].shape,
            },
        },
        "fixtures": [],
        "notes": [
            "Input path: RGB conversion, direct 1024x1024 stretch, Pillow LANCZOS.",
            "Normalization: image-wide maximum byte denominator with 1e-6 guard, then mean/std.",
            "Raw output and preprocessed input are stored as little-endian float32 binaries.",
            "Final mask path: output channel zero, global min-max normalization, uint8 conversion, Pillow LANCZOS resize to original dimensions.",
            "This reference records the exact pinned artifact; it does not prove browser parity until browser tensors and masks are compared numerically.",
        ],
    }

    for image_path in args.images:
        if not image_path.is_file():
            raise SystemExit(f"Fixture does not exist: {image_path}")
        with Image.open(image_path) as source:
            original_size = source.size
            if original_size[0] < 1 or original_size[1] < 1:
                raise SystemExit(f"Invalid image dimensions: {image_path}")
            if original_size[0] * original_size[1] > 4_194_304:
                raise SystemExit(f"Fixture exceeds the current 4-megapixel mask limit: {image_path}")
            tensor = rembg_v2_0_94_input(source, np, Image)

        raw = session.run(None, {inputs[0].name: tensor})[0]
        if raw.dtype != np.float32 or raw.ndim != 4 or raw.shape[0] != 1 or raw.shape[1] != 1 or raw.shape[2:] != (1024, 1024):
            raise SystemExit(
                "Raw output does not match rembg's [1,1,1024,1024] float32 indexing contract: "
                f"dtype={raw.dtype}, shape={raw.shape}"
            )

        pred = raw[:, 0, :, :]
        minimum = float(np.min(pred))
        maximum = float(np.max(pred))
        with np.errstate(divide="ignore", invalid="ignore"):
            normalized = (pred - minimum) / (maximum - minimum)
        gray = Image.fromarray((np.squeeze(normalized) * 255).astype("uint8"), mode="L")
        mask = gray.resize(original_size, Image.Resampling.LANCZOS)

        stem = image_path.stem
        input_file = f"{stem}.input.f32"
        raw_file = f"{stem}.raw-output.f32"
        mask_file = f"{stem}.reference-mask.png"
        (args.output / input_file).write_bytes(tensor.astype("<f4", copy=False).tobytes())
        (args.output / raw_file).write_bytes(raw.astype("<f4", copy=False).tobytes())
        mask.save(args.output / mask_file)

        manifest["fixtures"].append({
            "source_name": image_path.name,
            "source_size": list(original_size),
            "input_tensor": {"file": input_file, "dtype": "float32-le", "shape": list(tensor.shape)},
            "raw_output": {
                "file": raw_file,
                "dtype": str(raw.dtype),
                "shape": list(raw.shape),
                "minimum": minimum,
                "maximum": maximum,
            },
            "reference_mask": {"file": mask_file, "mode": "L", "size": list(original_size)},
        })

    (args.output / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps({
        "model_sha256": model_hash,
        "raw_output": manifest["model"]["raw_output"],
        "fixtures_written": len(manifest["fixtures"]),
        "output_directory": str(args.output),
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
