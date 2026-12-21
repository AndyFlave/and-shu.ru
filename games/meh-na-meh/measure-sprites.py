"""Measure WebP transfer size and the exact-lossless atlas tradeoff for the locomotion pilot."""

import io
import json
from pathlib import Path

from PIL import Image


ASSETS = Path(__file__).resolve().parents[2] / "public" / "games" / "meh-na-meh" / "assets"


def encode_lossless(image):
    with io.BytesIO() as output:
        image.save(output, "WEBP", lossless=True, quality=100, method=6, exact=True)
        return output.getvalue()


def measure_clip(pattern):
    paths = sorted(ASSETS.glob(pattern))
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
    atlas = Image.new("RGBA", (columns * width, rows * height))
    positions = [(i % columns * width, i // columns * height) for i in range(len(frames))]
    for frame, position in zip(frames, positions):
        atlas.paste(frame, position)

    encoded = encode_lossless(atlas)
    with Image.open(io.BytesIO(encoded)) as decoded:
        exact = all(
            decoded.crop((x, y, x + width, y + height)).convert("RGBA").tobytes() == frame.tobytes()
            for frame, (x, y) in zip(frames, positions)
        )
    return {
        "pattern": pattern,
        "frames": len(frames),
        "currentBytes": sum(path.stat().st_size for path in paths),
        "losslessFramesBytes": sum(len(encode_lossless(frame)) for frame in frames),
        "losslessAtlasBytes": len(encoded),
        "decodedBytes": len(frames) * width * height * 4,
        "atlasPixelsExact": exact,
    }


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
    print(json.dumps({
        "inventory": inventory(),
        "clips": [measure_clip(pattern) for pattern in (
            "nikitos-walk-forward-*.webp",
            "nikitos-run-forward-*.webp",
            "nikitos-*-settle-*.webp",
        )],
    }, indent=2))
