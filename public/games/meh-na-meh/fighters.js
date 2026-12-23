'use strict';

/**
 * @typedef {import('../../../games/meh-na-meh/fighter-definition.js').FighterDefinition} FighterDefinition
 * @typedef {import('../../../games/meh-na-meh/fighter-definition.js').AttackButton} AttackButton
 * @typedef {import('../../../games/meh-na-meh/fighter-definition.js').ContactMove} ContactMove
 * @typedef {import('../../../games/meh-na-meh/fighter-definition.js').NormalMoveId} NormalMoveId
 * @typedef {import('../../../games/meh-na-meh/fighter-definition.js').ComboDefinition} ComboDefinition
 * @typedef {import('../../../games/meh-na-meh/fighter-definition.js').AssistAction} AssistAction
 * @typedef {import('../../../games/meh-na-meh/fighter-definition.js').ReachLimb} ReachLimb
 */

const xbox = {
  a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9,
  up: 12, down: 13, left: 14, right: 15
};

/** @type {ReadonlyArray<{ id: AttackButton, name: string, pad: number, padLabel: string }>} */
const attackButtons = [
  { id: 'highPunch', name: 'Верхний удар рукой', pad: xbox.x, padLabel: 'X' },
  { id: 'lowPunch', name: 'Нижний удар рукой', pad: xbox.a, padLabel: 'A' },
  { id: 'highKick', name: 'Верхний удар ногой', pad: xbox.y, padLabel: 'Y' },
  { id: 'lowKick', name: 'Нижний удар ногой', pad: xbox.b, padLabel: 'B' }
];

/** @type {Readonly<Record<NormalMoveId, ContactMove>>} */
const normalMoves = {
  highPunch:   { pose: 'jab', startup: .085, active: .076, recovery: .15, reach: 94,  height: 123, band: 14, damage: 7,  force: 116, level: 'high' },
  lowPunch:    { pose: 'body-punch', startup: .083, active: .08, recovery: .14, reach: 83, height: 104, band: 16, damage: 6, force: 99 },
  highKick:    { pose: 'kick', startup: .16, active: .095, recovery: .23, reach: 126, height: 110, band: 17, damage: 12, force: 229, level: 'high' },
  lowKick:     { pose: 'low-kick', startup: .13, active: .09, recovery: .20, reach: 105, height: 34, band: 16, damage: 10, force: 138, level: 'low' },
  upper:       { pose: 'upper', startup: .145, active: .10, recovery: .29, reach: 90, height: 108, band: 37, damage: 17, force: 162, launch: 420, uppercut: true },
  crouchPunch: { pose: 'crouch-punch', startup: .09, active: .084, recovery: .158, reach: 75, height: 72, band: 16, damage: 8, force: 102 },
  knee:        { pose: 'crouch-knee', startup: .13, active: .088, recovery: .205, reach: 68, height: 61, band: 16, damage: 10, force: 138 },
  crouchKick:  { pose: 'crouch-kick', startup: .135, active: .095, recovery: .21, reach: 105, height: 25, band: 15, damage: 8, force: 86, level: 'low', hitStun: .145 },
  trip:        { pose: 'trip', startup: .196, active: .10, recovery: .34, reach: 125, height: 21, band: 16, damage: 11, force: 206, level: 'low', knockdown: true, groundOnly: true },
  airPunch:    { pose: 'jab', startup: .075, active: .15, recovery: .14, reach: 97, height: 87, band: 32, damage: 9, force: 151, level: 'overhead' },
  airKick:     { pose: 'kick', startup: .095, active: .15, recovery: .16, reach: 111, height: 50, band: 32, damage: 12, force: 191, level: 'overhead' },
  flipPunch:   { pose: 'jab', startup: .079, active: .14, recovery: .15, reach: 104, height: 67, band: 33, damage: 10, force: 176, level: 'overhead' },
  flipKick:    { pose: 'kick', startup: .092, active: .17, recovery: .16, reach: 128, height: 51, band: 34, damage: 13, force: 226, level: 'overhead' }
};

/** @type {ContactMove} */
const throwMove = {
  pose: 'throw-grab', startup: .111, active: .09, recovery: .27, reach: 49, height: 101, band: 39,
  damage: 8, force: 130, throw: true, groundOnly: true
};

/** @type {Readonly<Partial<Record<ContactMove['pose'], ReachLimb>>>} */
const reachLimbByPose = {
  jab: 'arm', hook: 'arm', upper: 'arm', clipboard: 'arm', microphone: 'arm', 'body-punch': 'arm', 'crouch-punch': 'arm',
  kick: 'leg', sweep: 'leg', trip: 'leg', 'low-kick': 'leg', 'crouch-kick': 'leg', 'crouch-knee': 'leg'
};

const armReferenceCm = 74;
const legReferenceCm = 92;
const reachPerCm = .8;
const maxReachAdjustment = 6;

/** @param {Pick<ContactMove, 'pose' | 'throw' | 'knockdown' | 'launch' | 'damage'> & { finisher?: number }} move */
function isHeavyStrike(move) {
  return Boolean(move.finisher || move.throw || move.knockdown || move.launch || move.damage >= 15 ||
    move.pose === 'kick' || move.pose === 'sweep' || move.pose === 'trip' || move.pose === 'upper');
}

/**
 * @param {FighterDefinition} fighter
 * @param {ContactMove & { cat?: AssistAction }} move
 */
function contactReach(fighter, move) {
  const limb = move.reachLimb ?? reachLimbByPose[move.pose];
  if (!limb || limb === 'fixed' || move.throw || move.cat) return move.reach;
  const difference = limb === 'arm' ? fighter.armLengthCm - armReferenceCm : fighter.legLengthCm - legReferenceCm;
  const adjustment = Math.max(-maxReachAdjustment, Math.min(maxReachAdjustment, difference * reachPerCm));
  return move.reach + adjustment;
}

/** @param {Partial<Record<NormalMoveId, Partial<ContactMove>>>} changes */
function buildNormals(changes) {
  const moves = { ...normalMoves };
  for (const id of /** @type {NormalMoveId[]} */ (Object.keys(normalMoves))) {
    const move = { ...normalMoves[id], ...changes[id] };
    const airborne = id.startsWith('air') || id.startsWith('flip');
    const heavy = isHeavyStrike(move);
    moves[id] = {
      ...move,
      startup: move.startup + (airborne ? .008 : heavy ? .030 : .018),
      recovery: move.recovery + (airborne ? .012 : heavy ? .046 : .027)
    };
  }
  return moves;
}

/**
 * @param {string} name
 * @param {string} buttons
 * @param {string} description
 * @param {ComboDefinition['finish']} finish
 * @param {ComboDefinition['catSteps']} [catSteps]
 * @returns {ComboDefinition}
 */
function series(name, buttons, description, finish, catSteps) {
  const input = Array.from(buttons, label => {
    const attack = attackButtons.find(button => button.padLabel === label);
    if (!attack) throw new Error('Unknown combo button: ' + label);
    return attack.id;
  });
  return { name, input, description, finish, catSteps };
}

/** @type {Readonly<Record<AssistAction, Partial<ContactMove>>>} */
const arthurAssists = {
  swipe: { pose: 'cast', reach: 117, height: 29, band: 22, level: 'low', damage: 15 },
  dash: { pose: 'anchor', reach: 122, height: 46, band: 25, level: 'mid', damage: 13 },
  leap: { pose: 'cast', reach: 123, height: 95, band: 31, level: 'mid', damage: 16 },
  roll: { pose: 'verdict', reach: 127, height: 25, band: 23, level: 'low', damage: 15 }
};

const fighterScale = 1.287;

/** @type {FighterDefinition[]} */
const fighterRoster = [];

/**
 * @param {FighterDefinition} model
 * @param {string} pose
 * @param {string} [prefix]
 */
function fighterArtPath(model, pose, prefix = model.art ?? model.id) {
  const variant = model.artVariant === undefined ? undefined : model.artVariants?.[model.artVariant];
  return variant?.[pose] ?? 'assets/' + prefix + '-' + pose + '.webp';
}

/** @param {FighterDefinition} fighter */
function fighterLocomotionClips(fighter) {
  return [fighter.walkForward, fighter.walkBackward, fighter.runForward].filter(clip => Boolean(clip));
}

/** @param {FighterDefinition} fighter */
function registerFighter(fighter) {
  if (fighterRoster.some(({ id }) => id === fighter.id)) throw new Error('Duplicate fighter: ' + fighter.id);
  if (fighter.artVariant !== undefined && !fighter.artVariants?.[fighter.artVariant]) {
    throw new Error('Unknown art variant for fighter: ' + fighter.id);
  }
  for (const key of /** @type {const} */ (['armLengthCm', 'legLengthCm'])) {
    const length = fighter[key];
    if (!Number.isFinite(length) || length <= 0) throw new RangeError('Invalid ' + key + ' for fighter: ' + fighter.id);
  }
  if (fighter.maxHealth !== undefined && (!Number.isSafeInteger(fighter.maxHealth) || fighter.maxHealth <= 0)) {
    throw new RangeError('Invalid maxHealth for fighter: ' + fighter.id);
  }
  if (fighter.grabbedPose && !fighter.specialPoses?.includes(fighter.grabbedPose)) {
    throw new Error('Missing grabbed pose in specialPoses for fighter: ' + fighter.id);
  }
  for (const clip of fighterLocomotionClips(fighter)) {
    if (clip && (!Number.isFinite(clip.cycleDistance) || clip.cycleDistance <= 0 ||
        !Number.isFinite(clip.pivot) || clip.pivot < 0 || clip.pivot > 1 ||
        clip.frames.length < 2 || clip.frames[0].distance !== 0 ||
        clip.frames.some((frame, index) => !Number.isFinite(frame.distance) || frame.distance >= clip.cycleDistance ||
          (index > 0 && frame.distance <= clip.frames[index - 1].distance) ||
          (frame.pivot !== undefined && (!Number.isFinite(frame.pivot) || frame.pivot < 0 || frame.pivot > 1))) ||
        clip.settle?.some(frame => !Number.isFinite(frame.pivot) || frame.pivot < 0 || frame.pivot > 1))) {
      throw new RangeError('Invalid locomotion clip for fighter: ' + fighter.id);
    }
  }
  if (fighter.stanceTransitions) {
    const { crouch, turn } = fighter.stanceTransitions;
    if (!crouch.length || [...crouch, turn].some(frame =>
      !Number.isFinite(frame.pivot) || frame.pivot < 0 || frame.pivot > 1)) {
      throw new RangeError('Invalid stance transitions for fighter: ' + fighter.id);
    }
  }
  if (fighter.jumpPivots && Object.values(fighter.jumpPivots).some(pivot =>
    !Number.isFinite(pivot) || pivot < 0 || pivot > 1)) {
    throw new RangeError('Invalid jump pivots for fighter: ' + fighter.id);
  }
  if (fighter.groundCombatPivots && Object.values(fighter.groundCombatPivots).some(pivot =>
    !Number.isFinite(pivot) || pivot < 0 || pivot > 1)) {
    throw new RangeError('Invalid ground combat pivots for fighter: ' + fighter.id);
  }
  if (fighter.kickSupportShift !== undefined && (!Number.isFinite(fighter.kickSupportShift) || fighter.kickSupportShift < 0)) {
    throw new RangeError('Invalid kick support shift for fighter: ' + fighter.id);
  }
  if (fighter.reactionPivots && Object.values(fighter.reactionPivots).some(pivot =>
    !Number.isFinite(pivot) || pivot < 0 || pivot > 1)) {
    throw new RangeError('Invalid reaction pivots for fighter: ' + fighter.id);
  }
  fighterRoster.push(fighter);
}
