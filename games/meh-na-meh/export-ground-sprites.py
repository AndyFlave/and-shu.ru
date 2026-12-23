"""Export motion source sheets with fixed scale and calibrated root pivots."""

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


def sole_center(mask, support_only=False):
    _, top, _, bottom = mask.getbbox()
    feet = mask.crop((0, bottom - max(1, round((bottom - top) * .07)), mask.width, bottom))
    left, _, right, _ = feet.getbbox()
    if support_only:
        # The supporting boot is the leftmost boot in the right-facing kick cels.
        projection, _ = feet.getprojection()
        right = next((x for x in range(left, right) if not projection[x]), right)
    return (left + right - 1) / 2


def read_sheet(name, rows, columns, row_edges=None):
    with Image.open(ART / f'{name}.png') as source:
        sheet = source.convert('RGBA')
    frames = []
    for row in range(rows):
        top = row_edges[row] if row_edges else round(row * sheet.height / rows)
        bottom = row_edges[row + 1] if row_edges else round((row + 1) * sheet.height / rows)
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
        for index, (left, right) in enumerate(runs):
            previous_edge = (runs[index - 1][1] + left) // 2 if index else 0
            next_edge = (right + runs[index + 1][0]) // 2 if index + 1 < len(runs) else strip.width
            figure = strip.crop((max(previous_edge, left - PADDING), 0, min(next_edge, right + PADDING), strip.height))
            x0, y0, x1, y1 = opaque_mask(figure).getbbox()
            frames.append(figure.crop((x0 - PADDING, y0 - PADDING, x1 + PADDING, y1 + PADDING)))
    return frames


def fit_scale(frames, height):
    bounds = [opaque_mask(frame).getbbox() for frame in frames]
    return (height - 2 * PADDING) / max(bottom - top for _, top, _, bottom in bounds)


def export_frame(fighter, pose, source, scale, height, anchor_offset, lift=0, anchor=head_center):
    resized = source.resize((round(source.width * scale), round(source.height * scale)), Image.Resampling.LANCZOS)
    mask = opaque_mask(resized)
    x0, y0, x1, y1 = mask.getbbox()
    if y1 - y0 + 2 * PADDING + lift > height:
        raise ValueError(f'{fighter}-{pose}: figure is too tall for the calibrated canvas')
    canvas = Image.new('RGBA', (x1 - x0 + 2 * PADDING, height))
    canvas.paste(resized, (PADDING - x0, height - PADDING - lift - y1))
    pivot = (anchor(opaque_mask(canvas)) - anchor_offset) / canvas.width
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


def export_jump(fighter, height, head_offset, row_edges):
    poses = ('anticipate', 'push', 'rise', 'apex', 'fall', 'land', 'windup', 'punch', 'kick')
    frames = read_sheet(f'{fighter}-jump-sheet', 3, 3, row_edges)
    scale = fit_scale(frames, height)
    for pose, frame in zip(poses, frames):
        # A tiny amount of residual alpha in the generated sheets is invisible but wastes texture space.
        frame.putalpha(frame.getchannel('A').point(lambda alpha: alpha if alpha > 4 else 0))
        _, top, _, bottom = opaque_mask(frame).getbbox()
        figure_height = round((bottom - top) * scale) + 2 * PADDING + 2
        airborne = pose in ('rise', 'apex', 'fall', 'windup', 'punch', 'kick')
        # Tucking the knees raises the feet while the torso stays near the flight root.
        lift = max(0, round((height - figure_height) * .50)) if airborne else 0
        pivot = export_frame(fighter, f'jump-{pose}', frame, scale, figure_height + lift, head_offset, lift)
        print(fighter, pose, pivot, figure_height + lift, lift)


def export_ground_combat(fighter, attack_edges, block_edges):
    attacks = read_sheet(f'{fighter}-ground-attacks-sheet', 2, 4, attack_edges)
    blocks = read_sheet(f'{fighter}-blocks-sheet', 2, 2, block_edges)

    def reference(pose):
        with Image.open(ASSETS / f'{fighter}-{pose}.webp') as image:
            return opaque_mask(image.convert('RGBA'))

    def content_height(mask):
        _, top, _, bottom = mask.getbbox()
        return bottom - top

    idle, jab, kick = (reference(pose) for pose in ('idle', 'jab', 'kick'))
    high, low, crouch = (reference(pose) for pose in ('guard-high', 'guard-low', 'guard'))
    attack_scale = (content_height(idle) + content_height(kick)) / sum(
        content_height(opaque_mask(attacks[index])) for index in (0, 5))
    block_scale = (content_height(high) + content_height(low)) / sum(
        content_height(opaque_mask(blocks[index])) for index in (0, 2))

    def support(mask):
        return sole_center(mask, support_only=True)

    idle_offset = sole_center(idle) - idle.width * .50
    jab_offset = sole_center(jab) - jab.width * .42
    idle_support = support(idle) - idle.width * .50
    kick_support = support(kick) - kick.width * .27
    print(fighter, 'kickSupportShift', round((kick_support - idle_support) / idle.width, 5))
    high_offset = sole_center(high) - high.width * .50
    low_offset = sole_center(low) - low.width * .50
    crouch_offset = sole_center(crouch) - crouch.width * .49
    halfway_support = (idle_support + kick_support) / 2

    samples = [
        ('jab-windup', attacks[0], attack_scale, idle_offset, sole_center),
        ('jab-extend', attacks[1], attack_scale, jab_offset * .65, sole_center),
        ('jab-retract', attacks[2], attack_scale, jab_offset * .65, sole_center),
        ('jab-settle', attacks[3], attack_scale, idle_offset, sole_center),
        ('kick-shift', attacks[4], attack_scale, halfway_support, support),
        ('kick-chamber', attacks[5], attack_scale, kick_support, support),
        ('kick-retract', attacks[6], attack_scale, kick_support, support),
        ('kick-settle', attacks[7], attack_scale, halfway_support, support),
        ('guard-high-enter', blocks[0], block_scale, high_offset, sole_center),
        ('guard-high-impact', blocks[1], block_scale, high_offset, sole_center),
        ('guard-low-enter', blocks[2], block_scale, (crouch_offset + low_offset) / 2, sole_center),
        ('guard-low-impact', blocks[3], block_scale, low_offset, sole_center),
    ]
    for pose, frame, scale, offset, anchor in samples:
        frame.putalpha(frame.getchannel('A').point(lambda alpha: alpha if alpha > 4 else 0))
        height = round(content_height(opaque_mask(frame)) * scale) + 2 * PADDING + 2
        pivot = export_frame(fighter, pose, frame, scale, height, offset, anchor=anchor)
        print(fighter, pose, pivot, height)


def export_reactions(fighter, reaction_edges, recovery_edges):
    reactions = read_sheet(f'{fighter}-reactions-sheet', 2, 3, reaction_edges)
    recovery = read_sheet(f'{fighter}-recovery-sheet', 2, 2, recovery_edges)
    with Image.open(ASSETS / f'{fighter}-idle.webp') as image:
        idle = opaque_mask(image.convert('RGBA'))
    with Image.open(ASSETS / f'{fighter}-hit-back.webp') as image:
        heavy = opaque_mask(image.convert('RGBA'))

    def content_height(mask):
        _, top, _, bottom = mask.getbbox()
        return bottom - top

    def support(mask):
        return sole_center(mask, support_only=True)

    reaction_scale = 2 * content_height(idle) / sum(content_height(opaque_mask(frame)) for frame in reactions[:2])
    recovery_scale = content_height(idle) / content_height(opaque_mask(recovery[-1]))
    idle_offset = sole_center(idle) - idle.width * .50
    heavy_offset = support(heavy) - heavy.width * .53

    samples = [
        ('reaction-light', reactions[0], reaction_scale, idle_offset, sole_center),
        ('reaction-light-recover', reactions[1], reaction_scale, idle_offset, sole_center),
        ('reaction-heavy', reactions[2], reaction_scale, heavy_offset, support),
        ('reaction-heavy-recover', reactions[3], reaction_scale, idle_offset, sole_center),
        ('reaction-air-rise', reactions[4], reaction_scale, 0, lambda mask: mask.width * .51),
        ('reaction-air-fall', reactions[5], reaction_scale, 0, lambda mask: mask.width * .51),
        ('reaction-trip-drop', recovery[0], recovery_scale, 0, lambda mask: mask.width * .48),
        ('reaction-getup-seated', recovery[1], recovery_scale, 0, lambda mask: mask.width * .48),
        ('reaction-getup-kneel', recovery[2], recovery_scale, 0, lambda mask: mask.width * .50),
        ('reaction-rise', recovery[3], recovery_scale, idle_offset, sole_center),
    ]
    for pose, frame, scale, offset, anchor in samples:
        frame.putalpha(frame.getchannel('A').point(lambda alpha: alpha if alpha > 4 else 0))
        height = round(content_height(opaque_mask(frame)) * scale) + 2 * PADDING + 2
        pivot = export_frame(fighter, pose, frame, scale, height, offset, anchor=anchor)
        print(fighter, pose, pivot, height)


if __name__ == '__main__':
    export_shushun()
    export_stance('shushun', 483, 25.5, 35.26)
    export_stance('nikitos', 475, 15, 48.61)
    export_jump('nikitos', 475, 15, [0, 415, 830, 1263])
    export_jump('shushun', 483, 25.5, [0, 434, 872, 1312])
    export_ground_combat('nikitos', [0, 512, 1024], [0, 702, 1246])
    export_ground_combat('shushun', [0, 494, 1024], [0, 668, 1218])
    export_reactions('nikitos', [0, 512, 1024], [0, 510, 1199])
    export_reactions('shushun', [0, 512, 1024], [0, 493, 1205])
