"""Export lossless browser soundtracks and verify every decoded PCM sample."""

import argparse
import io
import subprocess
import tempfile
import wave
from pathlib import Path


ASSETS = Path(__file__).resolve().parents[2] / "public" / "games" / "meh-na-meh" / "assets"


def encode_track(source, ffmpeg):
    destination = source.with_suffix(".flac")
    with tempfile.TemporaryDirectory(dir=destination.parent) as temporary:
        encoded = Path(temporary) / destination.name
        subprocess.run(
            [ffmpeg, "-v", "error", "-i", str(source), "-c:a", "flac",
             "-compression_level", "8", str(encoded)],
            check=True,
        )
        decoded = subprocess.check_output(
            [ffmpeg, "-v", "error", "-i", str(encoded), "-c:a", "pcm_s16le", "-f", "wav", "-"]
        )
        with wave.open(str(source)) as original, wave.open(io.BytesIO(decoded)) as result:
            original_format = (original.getnchannels(), original.getsampwidth(), original.getframerate())
            result_format = (result.getnchannels(), result.getsampwidth(), result.getframerate())
            if (original_format != result_format or
                    original.readframes(original.getnframes()) != result.readframes(result.getnframes())):
                raise ValueError(f"PCM mismatch: {source.name}")
        encoded.replace(destination)
    return source.stat().st_size, destination.stat().st_size


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default="ffmpeg", help="Path to the FFmpeg executable")
    args = parser.parse_args()
    before = after = 0
    for source in sorted(ASSETS.glob("*.wav")):
        original, encoded = encode_track(source, args.ffmpeg)
        print(f"{source.name}: {original:,} -> {encoded:,} bytes (PCM exact)")
        before += original
        after += encoded
    print(f"Total: {before:,} -> {after:,} bytes")
