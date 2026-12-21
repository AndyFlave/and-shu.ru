"""Measure WebP transfer size and the exact-lossless atlas tradeoff for the locomotion pilot."""

import argparse
import io
import json
import shutil
from pathlib import Path

from PIL import Image


ASSETS = Path(__file__).resolve().parents[2] / "public" / "games" / "meh-na-meh" / "assets"


def encode_lossless(image):
    with io.BytesIO() as output:
        image.save(output, "WEBP", lossless=True, quality=100, method=6, exact=True)
        return output.getvalue()


def measure_clip(pattern, output_dir=None):
    paths = sorted(ASSETS.glob(pattern), key=lambda path: (
        path.stem.rsplit("-", 1)[0], int(path.stem.rsplit("-", 1)[1])
    ))
    frames = []
    for path in paths:
        with Image.open(path) as image:
            frames.append(image.convert("RGBA"))
    if not frames:
        raise ValueError(f"No frames: {pattern}")

    width, height = frames[0].size
    if any(frame.size != (width, height) for frame in frames):
        raise ValueError(f"Frames have different canvas sizes: {pattern}")

    columns = min(4, len(frames))
    rows = (len(frames) + columns - 1) // columns
    padding = 2
    cell_width = width + padding * 2
    cell_height = height + padding * 2
    atlas = Image.new("RGBA", (columns * cell_width, rows * cell_height))
    positions = [
        (i % columns * cell_width + padding, i // columns * cell_height + padding)
        for i in range(len(frames))
    ]
    for frame, position in zip(frames, positions):
        atlas.paste(frame, position)

    encoded = encode_lossless(atlas)
    with Image.open(io.BytesIO(encoded)) as decoded:
        exact = all(
            decoded.crop((x, y, x + width, y + height)).convert("RGBA").tobytes() == frame.tobytes()
            for frame, (x, y) in zip(frames, positions)
        )
    result = {
        "pattern": pattern,
        "frames": len(frames),
        "currentBytes": sum(path.stat().st_size for path in paths),
        "losslessFramesBytes": sum(len(encode_lossless(frame)) for frame in frames),
        "losslessAtlasBytes": len(encoded),
        "decodedBytes": len(frames) * width * height * 4,
        "atlasDecodedBytes": atlas.width * atlas.height * 4,
        "atlasPixelsExact": exact,
    }
    if output_dir:
        atlas_name = pattern.replace("*", "atlas")
        (output_dir / atlas_name).write_bytes(encoded)
        for path in paths:
            shutil.copyfile(path, output_dir / path.name)
        result["atlas"] = atlas_name
        result["frameRects"] = [
            {"file": path.name, "x": x, "y": y, "width": width, "height": height}
            for path, (x, y) in zip(paths, positions)
        ]
    return result


def inventory():
    paths = list(ASSETS.glob("*.webp"))
    decoded_bytes = 0
    for path in paths:
        with Image.open(path) as image:
            decoded_bytes += image.width * image.height * 4
    return {
        "count": len(paths),
        "transferBytes": sum(path.stat().st_size for path in paths),
        "decodedBytes": decoded_bytes,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--atlas-dir", type=Path, help="Export browser benchmark fixtures")
    args = parser.parse_args()
    if args.atlas_dir:
        args.atlas_dir.mkdir(parents=True, exist_ok=True)
    report = {
        "inventory": inventory(),
        "clips": [measure_clip(pattern, args.atlas_dir) for pattern in (
            "nikitos-walk-forward-*.webp",
            "nikitos-run-forward-*.webp",
            "nikitos-*-settle-*.webp",
        )],
    }
    if args.atlas_dir:
        (args.atlas_dir / "manifest.json").write_text(json.dumps(report), encoding="utf-8")
        (args.atlas_dir / "index.html").write_text(
            '<!doctype html><meta charset="utf-8"><canvas></canvas>', encoding="utf-8"
        )
    print(json.dumps(report, indent=2))
