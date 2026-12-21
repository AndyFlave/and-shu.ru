'use strict';

function createCombatClock(rate) {
  const step = 1 / rate;
  const maxElapsed = .1;
  let remainder = 0;
  return {
    advance(elapsed, update) {
      remainder += Math.min(Math.max(0, elapsed), maxElapsed);
      while (remainder + 1e-9 >= step) {
        remainder = Math.max(0, remainder - step);
        if (update(step) === false) {
          remainder = 0;
          break;
        }
      }
    },
    reset() {
      remainder = 0;
    },
    renderFraction() {
      return Math.min(1, remainder / step);
    }
  };
}

function mergeFightInput(previous, current) {
  if (!previous) return current;
  return {
    ...current,
    commands: [...previous.commands, ...current.commands],
    jump: previous.jump || current.jump,
    jumpDirection: current.jump ? current.direction : previous.jumpDirection ?? previous.direction,
    backstep: previous.backstep || current.backstep,
    throw: previous.throw || current.throw
  };
}

function heldFightInput(input) {
  return { ...input, commands: [], jump: false, backstep: false, throw: false };
}
