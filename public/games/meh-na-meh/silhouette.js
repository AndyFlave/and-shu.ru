'use strict';

const spriteSilhouettes = new WeakMap();
const groundProfiles = new WeakMap();
const limbProfiles = new WeakMap();
const pendingSilhouettes = new WeakMap();
let silhouettePreparation = Promise.resolve();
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
  return silhouetteFromRows(rows);
}

function silhouetteFromRows(rows) {
  if (!rows.length) return null;
  return {
    rows,
    bounds: {
      left: Math.min(...rows.map(row => row.left)), right: Math.max(...rows.map(row => row.right)),
      top: rows[0].top, bottom: rows.at(-1).bottom
    }
  };
}

function rasterSpriteSilhouette(frame) {
  if (typeof document === 'undefined') return null;
  silhouetteContext ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!silhouetteContext) return null;
  const height = 48;
  const width = Math.max(1, Math.round(height * frame.naturalWidth / frame.naturalHeight));
  silhouetteContext.canvas.width = width;
  silhouetteContext.canvas.height = height;
  silhouetteContext.drawImage(frame, 0, 0, width, height);
  const { data } = silhouetteContext.getImageData(0, 0, width, height);
  return silhouetteFromPixels(data, width, height);
}

function exportedSpriteSilhouette(frame) {
  const entry = exportedSilhouettes[gameImageSources.get(frame)];
  if (!entry || entry[0] !== frame.naturalWidth || entry[1] !== frame.naturalHeight) return undefined;
  const width = Math.max(1, Math.round(48 * entry[0] / entry[1]));
  const encoded = entry[3];
  const rows = [];
  for (let index = 0; index < encoded.length; index += 3) {
    const y = encoded[index];
    rows.push({ left: encoded[index + 1] / width, right: encoded[index + 2] / width, top: y / 48, bottom: (y + 1) / 48 });
  }
  return silhouetteFromRows(rows);
}

function spriteSilhouette(frame) {
  if (spriteSilhouettes.has(frame)) return spriteSilhouettes.get(frame);
  const exported = exportedSpriteSilhouette(frame);
  const silhouette = exported === undefined ? rasterSpriteSilhouette(frame) : exported;
  spriteSilhouettes.set(frame, silhouette);
  return silhouette;
}

function prepareSpriteSilhouette(frame) {
  if (!frame.naturalWidth || spriteSilhouettes.has(frame)) return Promise.resolve();
  const exported = exportedSpriteSilhouette(frame);
  if (exported !== undefined) {
    spriteSilhouettes.set(frame, exported);
    return Promise.resolve();
  }
  const pending = pendingSilhouettes.get(frame);
  if (pending) return pending;
  const preparation = silhouettePreparation.then(async () => {
    if (!frame.naturalWidth || spriteSilhouettes.has(frame)) return;
    await new Promise(resolve => setTimeout(resolve, 0));
    if (frame.naturalWidth) spriteSilhouette(frame);
  });
  const job = preparation.finally(() => pendingSilhouettes.delete(frame));
  pendingSilhouettes.set(frame, job);
  silhouettePreparation = job.catch(() => {});
  return job;
}

function spriteRect(view, area) {
  return {
    left: view.drawX + area.left * view.width, right: view.drawX + area.right * view.width,
    top: view.drawY + area.top * view.height, bottom: view.drawY + area.bottom * view.height
  };
}

function groundProfile(fighter, upright = false) {
  const { model } = fighter;
  const sprites = fighterCollisionSprites.get(model.id);
  if (!sprites?.idle.naturalWidth) return null;
  let pose = !upright && fighter.crouch ? 'guard' : 'idle';
  // The animated block changes the hurtbox while retaining the standing or crouching pushbox.
  if (!upright && fighter.guard && !model.groundCombatPivots) {
    const guard = fighter.crouch ? 'guard-low' : 'guard-high';
    const fallback = fighter.crouch ? 'block-crouch' : 'block-stand';
    if (sprites[guard]?.naturalWidth) pose = guard;
    else if (sprites[fallback]?.naturalWidth) pose = fallback;
  }
  const rageFrame = rageActive(fighter) && sprites['rage-' + pose];
  const frame = rageFrame?.naturalWidth ? rageFrame : sprites[pose];
  if (!frame?.naturalWidth) return null;
  if (groundProfiles.has(frame)) return groundProfiles.get(frame);
  const silhouette = spriteSilhouette(frame);
  if (!silhouette) return null;
  const { width, height } = fighterSpriteSize(model, sprites.idle, frame);
  const view = { width, height, drawX: -width * spritePoses[pose], drawY: 3 - height };
  const rows = [];
  for (const area of silhouette.rows) {
    const row = spriteRect(view, area);
    if (rows.at(-1)?.top === row.top) rows.at(-1).right = row.right;
    else rows.push(row);
  }
  const profile = { rows, gaps: new WeakMap() };
  groundProfiles.set(frame, profile);
  return profile;
}

const stanceClearance = 13;

function groundSilhouetteGap(first, second, firstUpright = false) {
  const a = groundProfile(first, firstUpright);
  const b = groundProfile(second);
  if (!a || !b) return 0;
  if (a.gaps.has(b)) return a.gaps.get(b);
  let left = 0;
  let right = 0;
  let gap = 0;
  while (left < a.rows.length && right < b.rows.length) {
    const one = a.rows[left];
    const two = b.rows[right];
    if (one.top < two.bottom && two.top < one.bottom) gap = Math.max(gap, one.right + two.right);
    if (one.bottom <= two.bottom) left++;
    else right++;
  }
  gap += stanceClearance;
  a.gaps.set(b, gap);
  b.gaps.set(a, gap);
  return gap;
}

function silhouettePoint(body, x, y) {
  return {
    x: body.x + body.face * (x * body.cos - y * body.sin),
    y: body.y + x * body.sin + y * body.cos
  };
}

function silhouetteRowBounds(body, row) {
  const rect = spriteRect(body, row);
  const center = silhouettePoint(body, (rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2);
  const width = (rect.right - rect.left) / 2;
  const height = (rect.bottom - rect.top) / 2;
  const dx = Math.abs(body.cos) * width + Math.abs(body.sin) * height;
  const dy = Math.abs(body.sin) * width + Math.abs(body.cos) * height;
  return { left: center.x - dx, right: center.x + dx, top: center.y - dy, bottom: center.y + dy };
}

function keepJumpInFrame(view) {
  const headroom = 12 - arenaJumpHeadroom;
  const body = { ...view, cos: Math.cos(view.angle), sin: Math.sin(view.angle) };
  const full = { left: 0, right: 1, top: 0, bottom: 1 };
  if (silhouetteRowBounds(body, full).top >= headroom) return;
  const rows = spriteSilhouette(view.frame)?.rows ?? [full];
  const top = rows.reduce((limit, row) => Math.min(limit, silhouetteRowBounds(body, row).top), Infinity);
  view.y += Math.max(0, headroom - top);
}

function lowerProneFrame(view, amount) {
  view.y += (floor + 2 - frameBottom(view)) * amount;
}

function frameBottom(view) {
  const body = { ...view, cos: Math.cos(view.angle), sin: Math.sin(view.angle) };
  const rows = spriteSilhouette(view.frame)?.rows ?? [{ left:0, right:1, top:0, bottom:1 }];
  return rows.reduce((limit, row) => Math.max(limit, silhouetteRowBounds(body, row).bottom), -Infinity);
}

function keepReactionInArena(view) {
  if (typeof arenaBounds === 'undefined') return 0;
  const body = { ...view, cos: Math.cos(view.angle), sin: Math.sin(view.angle) };
  const full = { left:0, right:1, top:0, bottom:1 };
  const bounds = silhouetteRowBounds(body, full);
  if (bounds.left >= arenaBounds.left && bounds.right <= arenaBounds.right) return 0;
  const rows = spriteSilhouette(view.frame)?.rows ?? [full];
  let left = Infinity;
  let right = -Infinity;
  for (const row of rows) {
    const area = silhouetteRowBounds(body, row);
    left = Math.min(left, area.left);
    right = Math.max(right, area.right);
  }
  const offset = left < arenaBounds.left ? arenaBounds.left - left : right > arenaBounds.right ? arenaBounds.right - right : 0;
  view.x += offset;
  return offset;
}

function jumpSilhouetteGap(left, right) {
  const a = hurtbox(left);
  const b = hurtbox(right);
  const clearance = 5;
  if (a.bottom + clearance <= b.top || a.top >= b.bottom + clearance ||
      a.right + clearance <= b.left) return 0;
  const leftRows = a.rows.map(row => silhouetteRowBounds(a, row));
  const rightRows = b.rows.map(row => silhouetteRowBounds(b, row));
  let gap = 0;
  for (const one of leftRows) {
    for (const two of rightRows) {
      if (one.top < two.bottom + clearance && two.top < one.bottom + clearance) {
        gap = Math.max(gap, one.right - left.x + right.x - two.left + clearance);
      }
    }
  }
  return gap;
}

function hurtbox(fighter) {
  if (fighter.wetRitual) {
    return { left: fighter.x, right: fighter.x, top: fighter.y, bottom: fighter.y, rows: [] };
  }
  let view = combatFighterFrame(fighter);
  let mask = view && spriteSilhouette(view.frame);
  if (!mask) {
    const half = fighter.model.width * (fighter.crouch ? .95 : .79) * fighterScale;
    const bounds = { left: 0, right: 1, top: 0, bottom: 1 };
    const top = (bodyTop(fighter) - fighter.y) * fighterScale;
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
  if (!body.rows.length) return null;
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

// Vertical bands isolate the striking limb from the rest of each contact pose.
const limbBands = {
  jab: [.10, .40], 'body-punch': [.25, .60], hook: [.22, .62], upper: [0, .42],
  kick: [.10, .57], 'low-kick': [.55, 1], sweep: [.57, 1],
  'crouch-punch': [.22, .59], 'crouch-knee': [.34, .74], 'crouch-kick': [.55, 1],
  'jump-punch': [.12, .43], 'jump-kick': [.32, .66]
};

function limbProfile(view) {
  if (limbProfiles.has(view.frame)) return limbProfiles.get(view.frame);
  const mask = spriteSilhouette(view.frame);
  const band = limbBands[view.pose];
  if (!mask || !band) return null;
  const [top, bottom] = band;
  const rows = mask.rows.filter(row => row.top < bottom && row.bottom > top);
  const tip = Math.max(...rows.map(row => row.right));
  const start = tip - .17;
  const limb = rows.filter(row => row.right > start).map(row => ({
    left: Math.max(start, row.left), right: row.right,
    top: Math.max(top, row.top), bottom: Math.min(bottom, row.bottom)
  }));
  if (!limb.length) return null;
  const profile = { rows: limb, bounds: {
    left: Math.min(...limb.map(row => row.left)), right: tip,
    top: limb[0].top, bottom: limb.at(-1).bottom
  } };
  limbProfiles.set(view.frame, profile);
  return profile;
}

function limbMove(move) {
  return isContactMove(move) && !move.throw && !move.cat && !move.potKick &&
    Boolean(limbBands[move.pose === 'trip' ? 'sweep' : move.pose]);
}

function limbHitbox(fighter, strike) {
  if (!limbMove(strike.move)) return undefined;
  const sprites = fighterCollisionSprites.get(fighter.model.id);
  if (!sprites?.idle.naturalWidth || !spriteSilhouette(sprites.idle)) return undefined;
  const view = combatFighterFrame({ ...fighter, strike });
  if (!view) return null;
  const profile = limbProfile(view);
  if (!profile) return null;
  const body = { ...view, cos: Math.cos(view.angle), sin: Math.sin(view.angle), rows: profile.rows };
  return Object.assign(body, silhouetteRowBounds(body, profile.bounds));
}

function limbContact(target, attack, offset = 0) {
  if (!target.rows.length || attack.right + offset < target.left || attack.left + offset > target.right ||
      attack.bottom < target.top || attack.top > target.bottom) return null;
  if (Math.abs(attack.sin) < 1e-8) {
    for (const row of attack.rows) {
      const area = silhouetteRowBounds(attack, row);
      area.left += offset;
      area.right += offset;
      const contact = hurtboxContact(target, area);
      if (contact) return contact;
    }
    return null;
  }
  // Both masks use oriented rectangles. Test the axes of both rectangles.
  const facing = attack.face * target.face;
  const ux = facing * attack.cos * target.cos + attack.sin * target.sin;
  const uy = attack.sin * target.cos - facing * attack.cos * target.sin;
  const vx = attack.cos * target.sin - facing * attack.sin * target.cos;
  const vy = facing * attack.sin * target.sin + attack.cos * target.cos;
  const absUx = Math.abs(ux), absUy = Math.abs(uy), absVx = Math.abs(vx), absVy = Math.abs(vy);
  for (const row of attack.rows) {
    const a = spriteRect(attack, row);
    const center = silhouettePoint(attack, (a.left + a.right) / 2, (a.top + a.bottom) / 2);
    const aw = (a.right - a.left) / 2;
    const ah = (a.bottom - a.top) / 2;
    const localX = (center.x + offset - target.x) * target.face;
    const localY = center.y - target.y;
    const x = localX * target.cos + localY * target.sin;
    const y = localY * target.cos - localX * target.sin;
    const spanX = aw * absUx + ah * absVx;
    const spanY = aw * absUy + ah * absVy;
    for (const other of target.rows) {
      const b = spriteRect(target, other);
      if (x + spanX < b.left || x - spanX > b.right || y + spanY < b.top || y - spanY > b.bottom) continue;
      const bw = (b.right - b.left) / 2;
      const bh = (b.bottom - b.top) / 2;
      const dx = b.left + bw - x;
      const dy = b.top + bh - y;
      if (Math.abs(dx * ux + dy * uy) > aw + bw * absUx + bh * absUy ||
          Math.abs(dx * vx + dy * vy) > ah + bw * absVx + bh * absVy) continue;
      return silhouettePoint(target, clamp(x, b.left, b.right), clamp(y, b.top, b.bottom));
    }
  }
  return null;
}
