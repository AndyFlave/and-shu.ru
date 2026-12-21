'use strict';

const arenaViewport = Object.freeze({ width: 1100, height: 510 });
const arenaPresentationHeight = 600;

function arenaPresentationScale(width, height) {
  return Math.min(width / arenaViewport.width, height / arenaPresentationHeight);
}

function fitArenaPresentation(width, height, pixelRatio) {
  const scale = arenaPresentationScale(width, height);
  const renderScale = Math.min(2, Math.max(1, Math.ceil(scale * pixelRatio * 10) / 10));
  return {
    displayWidth: arenaViewport.width * scale,
    displayHeight: arenaViewport.height * scale,
    renderWidth: Math.round(arenaViewport.width * renderScale),
    renderHeight: Math.round(arenaViewport.height * renderScale),
    renderScale
  };
}

function fitArenaPanorama(width, height, worldWidth, imageAspect, cameraCenter) {
  const scale = arenaPresentationScale(width, height);
  const imageWidth = Math.max(width, height * imageAspect, worldWidth * scale);
  const travel = imageWidth - width;
  const offset = Math.min(travel, Math.max(0, imageWidth * cameraCenter - width / 2));
  return { width: imageWidth, position: travel > 0 ? offset / travel : .5 };
}

function arenaWorldWidth(arena, viewportWidth) {
  return Math.max(viewportWidth, arena.width ?? viewportWidth);
}

function followArenaCamera(bounds, viewportWidth, fighters, previousLeft, dt, margin) {
  const first = Math.min(fighters[0].x, fighters[1].x);
  const last = Math.max(fighters[0].x, fighters[1].x);
  const worldLeft = bounds.left;
  const worldRight = bounds.right - viewportWidth;
  const target = clamp((first + last - viewportWidth) / 2, worldLeft, worldRight);
  const min = clamp(last + margin - viewportWidth, worldLeft, worldRight);
  const max = clamp(first - margin, worldLeft, worldRight);
  const blend = 1 - Math.exp(-dt * 10);
  return clamp(previousLeft + (target - previousLeft) * blend, min, max);
}

function keepFightersInView(fighters, previous, bounds) {
  const maxGap = bounds.maxSeparation;
  if (maxGap === undefined) return;
  const [left, right] = fighters[0].x <= fighters[1].x ? fighters : [fighters[1], fighters[0]];
  const excess = right.x - left.x - maxGap;
  if (excess <= 0) return;
  const leftTravel = Math.max(0, previous[left.index] - left.x);
  const rightTravel = Math.max(0, right.x - previous[right.index]);
  const travel = leftTravel + rightTravel;
  const correction = travel > 0 ? excess * leftTravel / travel : excess / 2;
  left.x = clamp(left.x + correction, bounds.left, bounds.right - maxGap);
  right.x = left.x + maxGap;
}

function clampFighterTravel(x, opponentX, bounds) {
  const maxGap = bounds.maxSeparation;
  if (maxGap === undefined) return clamp(x, bounds.left, bounds.right);
  return clamp(x, Math.max(bounds.left, opponentX - maxGap), Math.min(bounds.right, opponentX + maxGap));
}
