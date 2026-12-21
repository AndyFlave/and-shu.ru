"""Export the ground-motion source sheets with fixed scale and calibrated root pivots."""

from pathlib import Path

from PIL import Image


ART = Path(__file__).with_name('art')
ASSETS = ART.parents[2] / 'public' / 'games' / 'meh-na-meh' / 'assets'
PADDING = 4


def opaque_mask(image):
    return image.getchannel('A').point(lambda alpha: 255 if alpha >= 176 else 0)


def head_center(mask):
    left, top, right, bottom = mask.getbbox()
    head = mask.crop((left, top, right, top + round((bottom - top) * .08)))
    x0, _, x1, _ = head.getbbox()
    return left + (x0 + x1 - 1) / 2


def read_sheet(name, rows, columns):
    with Image.open(ART / f'{name}.png') as source:
        sheet = source.convert('RGBA')
    frames = []
    for row in range(rows):
        top = round(row * sheet.height / rows)
        bottom = round((row + 1) * sheet.height / rows)
        strip = sheet.crop((0, top, sheet.width, bottom))
        projection, _ = opaque_mask(strip).getprojection()
        runs = []
        start = None
        for x, occupied in enumerate([*projection, 0]):
            if occupied and start is None:
                start = x
            elif not occupied and start is not None:
                if x - start > strip.width / columns * .20:
                    runs.append((start, x))
                start = None
        if len(runs) != columns:
            raise ValueError(f'{name}: expected {columns} separated figures in row {row + 1}')
        for left, right in runs:
            figure = strip.crop((max(0, left - PADDING), 0, min(strip.width, right + PADDING), strip.height))
            x0, y0, x1, y1 = opaque_mask(figure).getbbox()
            frames.append(figure.crop((x0 - PADDING, y0 - PADDING, x1 + PADDING, y1 + PADDING)))
    return frames


def fit_scale(frames, height):
    bounds = [opaque_mask(frame).getbbox() for frame in frames]
    return (height - 2 * PADDING) / max(bottom - top for _, top, _, bottom in bounds)


def export_frame(fighter, pose, source, scale, height, head_offset, lift=0):
    resized = source.resize((round(source.width * scale), round(source.height * scale)), Image.Resampling.LANCZOS)
    mask = opaque_mask(resized)
    x0, y0, x1, y1 = mask.getbbox()
    if y1 - y0 + 2 * PADDING + lift > height:
        raise ValueError(f'{fighter}-{pose}: figure is too tall for the calibrated canvas')
    canvas = Image.new('RGBA', (x1 - x0 + 2 * PADDING, height))
    canvas.paste(resized, (PADDING - x0, height - PADDING - lift - y1))
    pivot = (head_center(opaque_mask(canvas)) - head_offset) / canvas.width
    if not 0 <= pivot <= 1:
        raise ValueError(f'{fighter}-{pose}: root outside the frame')
    canvas.save(ASSETS / f'{fighter}-{pose}.webp', quality=89, method=4)
    return round(pivot, 5)


def export_clip(fighter, prefix, selected, height, head_offset):
    pivots = []
    for index, (frame, scale, lift) in enumerate(selected, 1):
        pivots.append(export_frame(fighter, f'{prefix}-{index}', frame, scale, height, head_offset, lift))
    print(prefix, pivots)


def export_shushun():
    fighter = 'shushun'
    height = 483
    walk = read_sheet('shushun-walk-forward-sheet', 2, 4)
    passing = read_sheet('shushun-walk-forward-inbetweens', 2, 2)
    walk_scale = fit_scale(walk, height)
    passing_scale = fit_scale(passing, height)
    w = [(frame, walk_scale, 0) for frame in walk]
    p = [(frame, passing_scale, 0) for frame in passing]
    export_clip(fighter, 'walk-forward', [w[0], p[3], w[1], w[2], p[0], w[3],
                                        w[4], w[5], p[2], w[6], w[7], p[1]], height, 25.5)
    retreat = read_sheet('shushun-walk-backward-sheet', 3, 4)
    retreat_scale = fit_scale(retreat, height)
    export_clip(fighter, 'walk-backward', [(frame, retreat_scale, 0) for frame in retreat], height, 25.5)
    run = read_sheet('shushun-run-forward-sheet', 2, 4)
    export_clip(fighter, 'run-forward', [(frame, walk_scale, 6 if index == 3 else 0)
                                        for index, frame in enumerate(run)], height, 42)
    settle = read_sheet('shushun-locomotion-settle-sheet', 2, 3)
    scale = fit_scale(settle, height)
    for name, indices, offset in [('walk', (0, 1), 25.5), ('walk-backward', (2, 3), 25.5), ('run', (4, 5), 34)]:
        export_clip(fighter, f'{name}-settle', [(settle[i], scale, 0) for i in indices], height, offset)


def export_stance(fighter, height, idle_offset, crouch_offset):
    frames = read_sheet(f'{fighter}-stance-transitions-sheet', 1, 3)
    scale = fit_scale(frames, height)
    pivots = []
    for index, frame in enumerate(frames[:2], 1):
        offset = idle_offset + (crouch_offset - idle_offset) * index / 3
        pivots.append(export_frame(fighter, f'crouch-transition-{index}', frame, scale, height, offset))
    turn = export_frame(fighter, 'stance-turn', frames[2], scale, height, 0)
    print(fighter, 'crouch', pivots, 'turn', turn)


if __name__ == '__main__':
    export_shushun()
    export_stance('shushun', 483, 25.5, 35.26)
    export_stance('nikitos', 475, 15, 48.61)
