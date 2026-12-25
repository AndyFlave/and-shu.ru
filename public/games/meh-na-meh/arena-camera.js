'use strict';

const arenaViewport = Object.freeze({ width: 1100, height: 510 });
const arenaJumpHeadroom = 70;
const arenaCanvasHeight = arenaViewport.height + arenaJumpHeadroom;
const arenaPresentationHeight = 600;
const arenaComfortHeight = 687.5;
const arenaMinimumViewWidth = 760;

function responsiveArenaWidth(width, height, requiredWidth = 0) {
  return Math.min(arenaViewport.width, Math.max(arenaMinimumViewWidth, Math.ceil(width * arenaComfortHeight / height), Math.ceil(requiredWidth)));
}

function arenaPresentationScale(width, height, viewWidth = responsiveArenaWidth(width, height)) {
  return Math.min(width / viewWidth, height / arenaPresentationHeight);
}

function fitArenaPresentation(width, height, pixelRatio, requiredWidth = 0) {
  const viewWidth = responsiveArenaWidth(width, height, requiredWidth);
  const scale = arenaPresentationScale(width, height, viewWidth);
  const renderScale = Math.min(2, Math.max(1, Math.ceil(scale * pixelRatio * 10) / 10));
  return {
    viewWidth,
    displayWidth: viewWidth * scale,
    displayHeight: arenaCanvasHeight * scale,
    renderWidth: Math.round(viewWidth * renderScale),
    renderHeight: Math.round(arenaCanvasHeight * renderScale),
    renderScale
  };
}

function fitArenaPanorama(width, height, worldWidth, imageAspect, cameraCenter, viewWidth = responsiveArenaWidth(width, height)) {
  const scale = arenaPresentationScale(width, height, viewWidth);
  const cameraTravel = Math.max(0, worldWidth - viewWidth) * scale;
  const imageWidth = Math.max(width + cameraTravel, height * imageAspect);
  const travel = imageWidth - width;
  // The floor and fighters must move by the same screen distance when the camera pans.
  const offset = Math.min(travel, Math.max(0, travel / 2 + (cameraCenter - .5) * worldWidth * scale));
  return { width: imageWidth, offset, position: travel > 0 ? offset / travel : .5 };
}

function arenaWorldWidth(arena, viewportWidth) {
  return Math.max(viewportWidth, arena.width ?? viewportWidth);
}

function followArenaCamera(bounds, viewportWidth, fighters, previousLeft, dt, margin) {
  const first = Math.min(...fighters.map(fighter => Math.min(fighter.x - margin, fighter.left ?? Infinity)));
  const last = Math.max(...fighters.map(fighter => Math.max(fighter.x + margin, fighter.right ?? -Infinity)));
  const worldLeft = bounds.left;
  const worldRight = bounds.right - viewportWidth;
  const min = clamp(last - viewportWidth, worldLeft, worldRight);
  const max = clamp(first, worldLeft, worldRight);
  // Keep the scene still while both fighters fit inside the camera's safe area.
  if (min <= max) return clamp(previousLeft, min, max);
  const visibleFirst = Math.min(...fighters.map(fighter => fighter.left ?? fighter.x - margin));
  const visibleLast = Math.max(...fighters.map(fighter => fighter.right ?? fighter.x + margin));
  const visibleMin = clamp(visibleLast - viewportWidth, worldLeft, worldRight);
  const visibleMax = clamp(visibleFirst, worldLeft, worldRight);
  if (visibleMin <= visibleMax) return clamp(previousLeft, visibleMin, visibleMax);
  return clamp((visibleFirst + visibleLast - viewportWidth) / 2, worldLeft, worldRight);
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
