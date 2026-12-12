'use strict';

const spriteSilhouettes = new WeakMap();
let silhouetteContext;

function silhouetteFromPixels(pixels, width, height) {
  const rows = [];
  for (let y = 0; y < height; y++) {
    let start = -1;
    for (let x = 0; x <= width; x++) {
      const solid = x < width && pixels[(y * width + x) * 4 + 3] >= 176;
      if (solid && start < 0) start = x;
      if (!solid && start >= 0) {
        rows.push({ left: start / width, right: x / width, top: y / height, bottom: (y + 1) / height });
        start = -1;
      }
    }
  }
  if (!rows.length) return null;
  return {
    rows,
    bounds: {
      left: Math.min(...rows.map(row => row.left)), right: Math.max(...rows.map(row => row.right)),
      top: rows[0].top, bottom: rows.at(-1).bottom
    }
  };
}

function spriteSilhouette(frame) {
  if (spriteSilhouettes.has(frame)) return spriteSilhouettes.get(frame);
  if (typeof document === 'undefined') return null;
  silhouetteContext ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!silhouetteContext) return null;
  const height = 48;
  const width = Math.max(1, Math.round(height * frame.naturalWidth / frame.naturalHeight));
  silhouetteContext.canvas.width = width;
  silhouetteContext.canvas.height = height;
  silhouetteContext.drawImage(frame, 0, 0, width, height);
  const { data } = silhouetteContext.getImageData(0, 0, width, height);
  const silhouette = silhouetteFromPixels(data, width, height);
  spriteSilhouettes.set(frame, silhouette);
  return silhouette;
}

function spriteRect(view, area) {
  return {
    left: view.drawX + area.left * view.width, right: view.drawX + area.right * view.width,
    top: view.drawY + area.top * view.height, bottom: view.drawY + area.bottom * view.height
  };
}

function silhouettePoint(body, x, y) {
  return {
    x: body.x + body.face * (x * body.cos - y * body.sin),
    y: body.y + x * body.sin + y * body.cos
  };
}

function hurtbox(fighter) {
  let view = fighterFrame(fighter);
  let mask = view && spriteSilhouette(view.frame);
  if (!mask) {
    const half = fighter.model.width * (fighter.crouch ? .95 : .79);
    const bounds = { left: 0, right: 1, top: 0, bottom: 1 };
    const top = bodyTop(fighter) - fighter.y;
    view = { x: fighter.x, y: fighter.y, face: 1, angle: 0,
      width: half * 2, height: -5 - top, drawX: -half, drawY: top };
    mask = { rows: [bounds], bounds };
  }
  const body = { ...view, rows: mask.rows, cos: Math.cos(view.angle), sin: Math.sin(view.angle) };
  const { left, right, top, bottom } = spriteRect(view, mask.bounds);
  const corners = [
    silhouettePoint(body, left, top), silhouettePoint(body, right, top),
    silhouettePoint(body, left, bottom), silhouettePoint(body, right, bottom)
  ];
  return Object.assign(body, {
    left: Math.min(...corners.map(point => point.x)), right: Math.max(...corners.map(point => point.x)),
    top: Math.min(...corners.map(point => point.y)), bottom: Math.max(...corners.map(point => point.y))
  });
}

function hurtboxContact(body, attack) {
  if (attack.right < body.left || attack.left > body.right || attack.bottom < body.top || attack.top > body.bottom) return null;
  const halfWidth = (attack.right - attack.left) / 2;
  const halfHeight = (attack.bottom - attack.top) / 2;
  const dx = (attack.left + halfWidth - body.x) * body.face;
  const dy = attack.top + halfHeight - body.y;
  const x = dx * body.cos + dy * body.sin;
  const y = dy * body.cos - dx * body.sin;
  const cos = Math.abs(body.cos);
  const sin = Math.abs(body.sin);
  const spanX = halfWidth * cos + halfHeight * sin;
  const spanY = halfWidth * sin + halfHeight * cos;
  for (const row of body.rows) {
    const { left, right, top, bottom } = spriteRect(body, row);
    if (x + spanX < left || x - spanX > right || y + spanY < top || y - spanY > bottom) continue;
    // Test the arena axes as well when the two rectangles are rotated relative to each other.
    if (sin > 1e-8) {
      const midX = (left + right) / 2;
      const midY = (top + bottom) / 2;
      const halfRow = (right - left) / 2;
      const halfBand = (bottom - top) / 2;
      if (Math.abs(dx - midX * body.cos + midY * body.sin) > halfWidth + halfRow * cos + halfBand * sin ||
          Math.abs(dy - midX * body.sin - midY * body.cos) > halfHeight + halfRow * sin + halfBand * cos) continue;
    }
    return silhouettePoint(body, clamp(x, left, right), clamp(y, top, bottom));
  }
  return null;
}

function hurtboxInBand(fighter, left, right, top, bottom) {
  return hurtboxContact(hurtbox(fighter), { left, right, top, bottom });
}
