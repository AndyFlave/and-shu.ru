"""Compose the original matchup cue and render its Russian announcer."""

import argparse
import sys
import wave
from pathlib import Path

import numpy as np


RATE = 44100
ASSETS = Path(__file__).resolve().parents[2] / 'public' / 'games' / 'meh-na-meh' / 'assets'


def write_wave(name, samples):
    peak = np.max(np.abs(samples))
    pcm = (samples * (.82 / max(peak, .001)) * 32767).astype('<i2')
    with wave.open(str(ASSETS / (name + '.wav')), 'wb') as output:
        output.setparams((2, 2, RATE, 0, 'NONE', 'not compressed'))
        output.writeframes(pcm.tobytes())


def compose_music():
    duration = 9.6
    time = np.arange(round(duration * RATE)) / RATE
    rng = np.random.default_rng(1284)
    bus = np.zeros((len(time), 2))

    def oscillator(frequency, phase=0):
        # Whole cycles in the loop keep the ambient bed continuous at the seam.
        return np.sin(2 * np.pi * round(frequency * duration) * time / duration + phase)

    pulse = .65 + .35 * oscillator(1 / duration, -np.pi / 2)
    drone = (.34 * oscillator(55) + .13 * oscillator(82.4) + .10 * oscillator(58.27)) * pulse
    bus[:, 0] += drone + .06 * oscillator(110.3, .7)
    bus[:, 1] += drone + .06 * oscillator(109.8, 2.1)
    for channel, phase in [(0, .4), (1, 1.8)]:
        bus[:, channel] += .035 * oscillator(164.8, phase) * (1 + oscillator(.625, phase))

    def impact(start, frequency, length, volume, pan=0):
        t = np.arange(round(length * RATE)) / RATE
        envelope = np.minimum(t / .009, 1) * np.exp(-5 * t / length)
        tone = np.sin(2 * np.pi * (frequency * t + 33 * .08 * (1 - np.exp(-t / .08))))
        noise = rng.normal(0, .1, len(t))
        sound = (tone + .28 * np.sin(2 * np.pi * frequency * 1.51 * t) + noise) * envelope * volume
        indices = (round(start * RATE) + np.arange(len(t))) % len(bus)
        bus[indices] += sound[:, None] * np.sqrt([(1 - pan) / 2, (1 + pan) / 2])

    for bar in range(4):
        beat = bar * 2.4
        impact(beat, 48, .7, .54)
        impact(beat + .36, 44, .36, .34)
        impact(beat + 1.2, 52, .55, .40)
        impact(beat + 1.8, (196, 207.65, 174.6, 185)[bar], .83, .20, (-1) ** bar * .48)
        impact(beat + 2.1, 420, .23, .10, (-1) ** (bar + 1) * .5)

    for delay, gain in [(.21, .19), (.43, .11), (.79, .06)]:
        bus += np.roll(bus[:, ::-1], round(delay * RATE), axis=0) * gain
    write_wave('pered-boem', np.tanh(bus * 1.2))


def compose_voice(runtime, model):
    sys.path.insert(0, str(runtime))
    from piper_tts import PiperVoice, SynthesisConfig

    voice = PiperVoice.load(model)
    settings = SynthesisConfig(length_scale=1.04, noise_scale=.6, noise_w_scale=.34)
    chunks = list(voice.synthesize('Время пришло. Приготовьтесь к бою.', settings))
    raw = np.concatenate([chunk.audio_float_array for chunk in chunks])
    source_rate = chunks[0].sample_rate
    # Lower the pitch and slow the delivery; layer breath and stereo reflections.
    pitch = .80
    length = round(len(raw) * RATE / (source_rate * pitch))
    speech = np.interp(np.arange(length) * source_rate * pitch / RATE, np.arange(len(raw)), raw)
    speech = speech - np.convolve(speech, np.ones(420) / 420, mode='same') * .67
    envelope = np.convolve(np.abs(speech), np.ones(220) / 220, mode='same')
    rng = np.random.default_rng(612)
    breath = rng.normal(0, 1, len(speech))
    breath = breath - np.convolve(breath, np.ones(21) / 21, mode='same')
    dry = np.tanh(speech * 2.15) * .76 + breath * envelope * .52
    bus = np.zeros((len(dry) + round(1.05 * RATE), 2))
    for delay, gain, pan in [(0, 1, 0), (.064, .22, -.8), (.109, .19, .8), (.19, .13, -.6), (.32, .09, .6), (.57, .045, 0)]:
        offset = round(delay * RATE)
        bus[offset:offset + len(dry)] += dry[:, None] * gain * np.sqrt([(1 - pan) / 2, (1 + pan) / 2])
    write_wave('pered-boem-golos', bus)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', type=Path, required=True, help='Directory containing Piper TTS and its dependencies')
    parser.add_argument('--voice', type=Path, required=True, help='Russian Dmitri Piper ONNX model')
    args = parser.parse_args()
    compose_music()
    compose_voice(args.runtime.resolve(), args.voice.resolve())
