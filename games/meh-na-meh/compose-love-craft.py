"""Compose and export the original looping Love Craft arena soundtrack.

Authoring dependencies: numpy and soundfile. Runtime assets: PCM WAV and FLAC.
"""

from pathlib import Path
import wave

import numpy as np
import soundfile as sf


RATE = 32000
BPM = 132
BEAT = 60 / BPM
BARS = 24
LENGTH = round(BARS * 4 * BEAT * RATE)
OUTPUT = Path(__file__).resolve().parents[2] / 'public' / 'games' / 'meh-na-meh' / 'assets'
RNG = np.random.default_rng(692)
TAU = 2 * np.pi


def time(seconds):
    return np.arange(round(seconds * RATE), dtype=np.float64) / RATE


def frequency(note):
    return 440 * 2 ** ((note - 69) / 12)


def envelope(t, attack, release):
    return np.minimum(1, t / attack) * np.minimum(1, np.maximum(0, t[-1] - t) / release)


def high_noise(t):
    noise = RNG.standard_normal(len(t))
    return np.diff(noise, prepend=noise[0]) * .5


def kick():
    t = time(.34)
    phase = TAU * (45 * t + 105 * .027 * (1 - np.exp(-t / .027)))
    tone = np.tanh(2.4 * np.sin(phase)) * np.exp(-t / .115)
    click = high_noise(t) * .16 * np.exp(-t / .009)
    return (tone + click) * np.minimum(1, t / .002)


def snare():
    t = time(.23)
    noise = high_noise(t) * np.exp(-t / .065)
    body = (np.sin(TAU * 174 * t) + .36 * np.sin(TAU * 265 * t)) * np.exp(-t / .038)
    return (.8 * noise + .34 * body) * np.minimum(1, t / .003)


def hat(open_hat):
    t = time(.22 if open_hat else .075)
    metal = sum(np.sin(TAU * f * t) for f in (3497, 4619, 5639, 6883)) / 4
    return (.62 * high_noise(t) + .38 * metal) * np.exp(-t / (.064 if open_hat else .018)) * np.minimum(1, t / .002)


def clang():
    t = time(.79)
    modes = (313, 527, 749, 1087, 1709, 2447)
    tone = sum(np.sin(TAU * f * t) * np.exp(-t / (.35 / (1 + i * .38))) / (1 + i * .6)
               for i, f in enumerate(modes))
    return tone * np.minimum(1, t / .004) + .28 * high_noise(t) * np.exp(-t / .018)


def bass(note, beats, accent):
    t = time(beats * BEAT + .065)
    f = frequency(note)
    phase = TAU * f * t
    brightness = .32 + .68 * np.exp(-t / .09)
    tone = np.sin(phase) + .39 * np.sin(2 * phase)
    tone += brightness * sum(np.sin(phase * h) / (h * .72) for h in range(3, 10))
    signal = np.tanh(tone * (1.45 if accent else 1.1))
    return signal * envelope(t, .008, .06) * (.79 + .21 * np.exp(-t / .055))


def lead(note, beats):
    t = time(beats * BEAT + .21)
    f = frequency(note)
    vibrato = .012 * np.sin(TAU * 5.2 * t)
    phase = TAU * f * t + vibrato
    signal = np.sin(phase + (1.55 * np.exp(-t / .13) + .42) * np.sin(phase * 2.003))
    signal += .32 * np.sin(phase * 1.006) + .17 * np.sin(phase * .5)
    return np.tanh(signal) * envelope(t, .009, .18) * np.exp(-t / .59)


def pad(notes):
    t = time(4 * BEAT + .68)
    tone = np.zeros(len(t))
    for i, note in enumerate(notes):
        phase = TAU * frequency(note) * t
        drift = .11 * np.sin(TAU * (.37 + i * .12) * t)
        tone += (np.sin(phase + drift) + .56 * np.sin(phase * 1.004 - drift) + .16 * np.sin(phase * 2)) / len(notes)
    return tone * envelope(t, .42, .65) * (.75 + .25 * np.sin(TAU * .72 * t) ** 2)


def compose():
    mix = np.zeros((LENGTH, 2), dtype=np.float64)

    def place(signal, beat, volume, pan=0):
        start = round(beat * BEAT * RATE) % LENGTH
        stereo = signal[:, None] * volume * np.sqrt(np.array([1 - pan, 1 + pan]) / 2)
        first = min(len(stereo), LENGTH - start)
        mix[start:start + first] += stereo[:first]
        if first < len(stereo):
            mix[:len(stereo) - first] += stereo[first:]

    def metallic_hit(beat, volume, pan):
        signal = clang()
        place(signal, beat, volume, pan)
        place(signal, beat + .75, volume * .19, -pan)

    roots = (38, 38, 39, 38, 38, 38, 34, 37)
    bass_patterns = (
        (0, .75, 1.5, 2, 2.75, 3.5),
        (0, .5, 1.25, 2, 2.5, 3.25, 3.75),
        (0, 1, 1.5, 2.5, 3, 3.5),
    )
    motifs = (
        ((.5, 62, .5), (1.5, 65, .5), (2.25, 63, .5), (3.25, 57, .5)),
        ((0, 62, .75), (1.75, 61, .5), (2.5, 58, .75)),
        ((.75, 63, .5), (1.5, 69, .5), (3, 65, .75)),
        ((0, 61, .75), (1.5, 58, .5), (2.75, 62, .85)),
    )

    for bar in range(BARS):
        origin = 4 * bar
        root = roots[bar % len(roots)]
        section = bar // 4
        place(pad((root + 12, root + 19, 63 if root == 38 else root + 25)), origin, .105, -.22)
        place(pad((root + 12, root + 19, root + 27)), origin + .25, .048, .43)

        # A breakdown before the last two phrases keeps the soundtrack moving.
        sparse = section == 3
        kicks = (0, 2.5) if sparse else (0, 1, 2, 3)
        for beat in kicks:
            place(kick(), origin + beat, .75 if beat == 0 else .63)
        if not sparse and bar % 4 == 3:
            place(kick(), origin + 3.75, .48)
        for beat in (1, 3):
            hit = snare()
            place(hit, origin + beat, .30 if sparse else .38, .06)
            place(hit, origin + beat + .23, .047, -.68)
        for step in range(8):
            opened = step % 4 == 3 and not sparse
            place(hat(opened), origin + step * .5, .075 if step % 2 else .043, (-1) ** step * .44)
        if bar % 2 == 0:
            metallic_hit(origin + 2.75, .16 if sparse else .11, -.65)
        if bar % 4 == 3:
            metallic_hit(origin + 3.5, .18, .64)

        positions = bass_patterns[(bar + section) % len(bass_patterns)]
        if sparse:
            positions = (0, 1.75, 3)
        for i, beat in enumerate(positions):
            interval = (positions[i + 1] if i + 1 < len(positions) else 4) - beat
            note = root + (7 if i == 3 and bar % 4 == 1 else 1 if i == len(positions) - 1 and bar % 2 else 0)
            place(bass(note, interval * .72, i == 0), origin + beat, .31 if sparse else .45)

        if section in (1, 2, 4, 5) or section == 0 and bar % 2 == 1:
            for beat, note, duration in motifs[bar % 4]:
                voice = lead(note + (12 if section == 4 and bar % 2 == 0 else 0), duration)
                volume = .17 if section in (1, 4, 5) else .125
                place(voice, origin + beat, volume, -.27)
                place(voice, origin + beat + .75, volume * .24, .62)
                place(voice, origin + beat + 1.5, volume * .09, -.62)

    mix -= mix.mean(axis=0)
    mix = np.tanh(mix * 1.32)
    mix *= min(.89 / np.max(np.abs(mix)), .235 / np.sqrt(np.mean(mix * mix)))
    return np.round(mix * 32767).astype('<i2')


if __name__ == '__main__':
    pcm = compose()
    wav = OUTPUT / 'love-craft-night.wav'
    flac = wav.with_suffix('.flac')
    with wave.open(str(wav), 'wb') as target:
        target.setparams((2, 2, RATE, 0, 'NONE', 'not compressed'))
        target.writeframes(pcm.tobytes())
    sf.write(flac, pcm, RATE, format='FLAC', subtype='PCM_16')
    decoded, sample_rate = sf.read(flac, dtype='int16', always_2d=True)
    if sample_rate != RATE or not np.array_equal(decoded, pcm):
        raise ValueError('FLAC PCM mismatch')
    print(f'{LENGTH / RATE:.2f} s, {BPM} BPM; WAV {wav.stat().st_size:,} bytes; '
          f'FLAC {flac.stat().st_size:,} bytes; PCM exact')
