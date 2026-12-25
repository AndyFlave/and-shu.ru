'use strict';

const combatReportVersion = 1;
const combatRevision = '2026-12-25-kosyak-sanya';
const maxRecordedMatches = 40;
const maxRoundContacts = 1000;
const combatAttackLabels = {
  highPunch: 'Верхний удар рукой', lowPunch: 'Нижний удар рукой', highKick: 'Верхний удар ногой',
  lowKick: 'Лоу-кик', upper: 'Апперкот с приседа', crouchPunch: 'Прямой с приседа', knee: 'Колено с приседа',
  crouchKick: 'Подсечка с приседа', trip: 'Подножка', throw: 'Бросок', headbutt: 'Удар головой', airPunch: 'Удар рукой в прыжке',
  airKick: 'Удар ногой в прыжке', flipPunch: 'Удар рукой в сальто', flipKick: 'Удар ногой в сальто',
  potCounter: 'Контратака за ириску', backHighKick: 'Вертуха'
};

function roundHealth(value) {
  return Math.round(value * 10) / 10;
}

function formatHealth(value) {
  return String(value).replace('.', ',');
}

function combatMetricsFor(fighter) {
  return {
    fighter: fighter.model.id, name: fighter.model.name, startingHp: fighter.hp,
    damage: 0, hpRemoved: 0, hpLost: 0, healed: 0, hits: 0, blocks: 0, evades: 0, escapes: 0,
    energy: { run: 0, backstep: 0, combo: 0, ability: 0 },
    control: { totalSeconds: 0, longestSeconds: 0, cornerSeconds: 0, byState: {} },
    attacks: {}, combos: {},
    input: { presses: 0, replaced: 0, expired: 0, discarded: 0, peakBuffer: 0 },
    lastAttack: null, lastCombo: null
  };
}

function addCombatDamage(stats, contact) {
  stats.damage = roundHealth(stats.damage + contact.damage);
  stats.hpRemoved = roundHealth(stats.hpRemoved + contact.hpRemoved);
  if (contact.outcome === 'hit') stats.hits++;
  if (contact.outcome === 'block') stats.blocks++;
}

function combatControlState(fighter) {
  if (fighter.throwFrame?.held) return 'throw';
  if (fighter.anchorBind) return fighter.anchorBind.pull > 0 ? 'anchorPull' : 'hypnosis';
  if (fighter.downed) return 'downed';
  if (fighter.stun && fighter.reaction?.disoriented) {
    return fighter.reaction.strongDisorientation ? 'strongDisorientation' : 'lightDisorientation';
  }
  if (fighter.stun) return fighter.guardStun ? 'blockStun' : 'hitStun';
  if (fighter.y < floor && !fighter.jumping) return 'launched';
  return null;
}

const battleTelemetry = {
  enabled: false,
  matches: [],
  droppedMatches: 0,
  match: null,
  round: null,
  streaks: [0, 0],
  beginMatch(meta, complete) {
    if (!this.enabled) return;
    this.finishMatch();
    this.match = { ...meta, complete, winner: null, result: 'inProgress', rounds: [] };
    this.matches.push(this.match);
    if (this.matches.length > maxRecordedMatches) {
      this.matches.shift();
      this.droppedMatches++;
    }
  },
  beginRound(number, fighters, rules, complete, arenaWidth) {
    if (!this.match) return;
    this.streaks = [0, 0];
    this.round = {
      number, complete, result: 'inProgress', winner: null, elapsedSeconds: 0, hitStopSeconds: 0,
      rules: { ...rules }, ruleChanges: [], arenaWidth, arenaChanges: [],
      sides: fighters.map(combatMetricsFor), contacts: [], droppedContacts: 0, unattributedContacts: 0, endingHp: null
    };
    this.match.rounds.push(this.round);
  },
  finishRound(fighters, result, winner = null) {
    if (!this.round) return;
    this.round.result = result;
    this.round.winner = winner;
    this.round.endingHp = fighters.map(fighter => fighter.hp);
    this.round = null;
  },
  finishMatch(result = 'aborted', winner = null) {
    if (!this.match) return;
    this.match.result = result;
    this.match.winner = winner;
    this.match = null;
    this.round = null;
  },
  changeRules(rules) {
    if (!this.round) return;
    this.round.ruleChanges.push({ time: this.round.elapsedSeconds, ...rules });
  },
  resize(width) {
    if (this.round) this.round.arenaChanges.push({ time: this.round.elapsedSeconds, width });
  },
  step(dt, fighters, freeze = false) {
    if (!this.round) return;
    if (freeze) {
      this.round.hitStopSeconds += dt;
      return;
    }
    this.round.elapsedSeconds += dt;
    for (const [index, fighter] of fighters.entries()) {
      const state = combatControlState(fighter);
      if (!state) {
        this.streaks[index] = 0;
        continue;
      }
      const control = this.round.sides[index].control;
      control.totalSeconds += dt;
      control.byState[state] = (control.byState[state] ?? 0) + dt;
      control.longestSeconds = Math.max(control.longestSeconds, this.streaks[index] += dt);
      if (Math.min(fighter.x - stageBounds.left, stageBounds.right - fighter.x) < 32) control.cornerSeconds += dt;
    }
  },
  input(fighter, key, amount) {
    const stats = this.round?.sides[fighter.index]?.input;
    if (stats) stats[key] += amount;
  },
  buffer(fighter) {
    const stats = this.round?.sides[fighter.index]?.input;
    if (stats) stats.peakBuffer = Math.max(stats.peakBuffer, fighter.buffer.length);
  },
  spend(fighter, reason, amount) {
    const stats = this.round?.sides[fighter.index];
    if (stats) stats.energy[reason] += amount;
  },
  attempt(fighter, key, label) {
    const stats = this.round?.sides[fighter.index];
    if (!stats) return null;
    const entry = stats.attacks[key] ??= { label, attempts: 0, hitAttempts: 0, blockedAttempts: 0, hits: 0, blocks: 0, damage: 0, hpRemoved: 0 };
    const attempt = { round: this.round, key, entry, number: ++entry.attempts, damage: 0, hpRemoved: 0, hit: false, block: false };
    stats.lastAttack = { key, label, damage: 0 };
    return attempt;
  },
  link(fighter, previous, strike, completed, energy) {
    const stats = this.round?.sides[fighter.index];
    if (!stats) return;
    const opener = previous.attempt?.round === this.round ? previous.attempt : null;
    const series = (previous.seriesMetrics?.round === this.round ? previous.seriesMetrics : null) ??
      { round: this.round, damage: opener?.damage ?? 0, hpRemoved: opener?.hpRemoved ?? 0,
      hits: Number(Boolean(opener?.hit)), energy: 0, reported: false };
    series.energy += energy;
    strike.seriesMetrics = series;
    strike.completedRoute = completed;
    const prefix = strike.combo.input.slice(0, strike.depth);
    const label = completed?.name ?? 'Серия';
    strike.seriesPrefix = prefix;
    stats.lastCombo = { label, hits: series.hits, damage: series.damage, energy: series.energy };
  },
  finishSeries(strike, player) {
    const series = strike.seriesMetrics;
    if (!this.round || series?.round !== this.round || series.reported || strike.spitPending) return;
    series.reported = true;
    const route = strike.completedRoute;
    const key = route ? route.input.join('+') : 'partial:' + strike.seriesPrefix.join('+');
    const stats = this.round.sides[player];
    const entry = stats.combos[key] ??= { label: route?.name ?? 'Незавершённые', attempts: 0, completed: 0, hits: 0, damage: 0,
      hpRemoved: 0, maxDamage: 0, energy: 0 };
    entry.attempts++;
    if (route && strike.connected) entry.completed++;
    entry.hits += series.hits;
    entry.damage = roundHealth(entry.damage + series.damage);
    entry.hpRemoved = roundHealth(entry.hpRemoved + series.hpRemoved);
    entry.maxDamage = Math.max(entry.maxDamage, series.damage);
    entry.energy += series.energy;
  },
  contact(target, attempt, strike, outcome, damage, before, hpAfterDamage, face) {
    if (!this.round) return;
    const slot = 1 - target.index;
    const stats = this.round.sides[slot];
    const received = this.round.sides[target.index];
    const hpRemoved = roundHealth(before - hpAfterDamage);
    const healed = roundHealth(target.hp - hpAfterDamage);
    const contact = { time: this.round.elapsedSeconds, source: slot, target: target.index, attack: null, attempt: null,
      outcome, damage, hpRemoved, before, after: target.hp, healed, face,
      depth: strike?.depth ?? 1, targetX: target.x };
    received.hpLost = roundHealth(received.hpLost + hpRemoved);
    received.healed = roundHealth(received.healed + healed);
    if (outcome === 'evade') received.evades++;
    if (outcome === 'escape') received.escapes++;
    addCombatDamage(stats, contact);
    if (attempt?.round === this.round) {
      contact.attack = attempt.key;
      contact.attempt = attempt.number;
      addCombatDamage(attempt.entry, contact);
      if (outcome === 'hit' && !attempt.hit) {
        attempt.hit = true;
        attempt.entry.hitAttempts++;
      }
      if (outcome === 'block' && !attempt.block) {
        attempt.block = true;
        attempt.entry.blockedAttempts++;
      }
      attempt.damage = roundHealth(attempt.damage + damage);
      attempt.hpRemoved = roundHealth(attempt.hpRemoved + hpRemoved);
      stats.lastAttack = { key: attempt.key, label: attempt.entry.label, damage: attempt.damage };
    } else this.round.unattributedContacts++;
    const series = strike?.seriesMetrics;
    if (series?.round === this.round && !series.reported) {
      series.damage = roundHealth(series.damage + damage);
      series.hpRemoved = roundHealth(series.hpRemoved + hpRemoved);
      series.hits += Number(outcome === 'hit');
      Object.assign(stats.lastCombo, { hits: series.hits, damage: series.damage });
    }
    if (this.round.contacts.length < maxRoundContacts) this.round.contacts.push(contact);
    else this.round.droppedContacts++;
  },
  selfDamage(fighter, before) {
    if (!this.round) return;
    const hpRemoved = roundHealth(before - fighter.hp);
    if (!hpRemoved) return;
    const stats = this.round.sides[fighter.index];
    stats.hpLost = roundHealth(stats.hpLost + hpRemoved);
    stats.selfDamage = roundHealth((stats.selfDamage ?? 0) + hpRemoved);
    const contact = { time: this.round.elapsedSeconds, source: fighter.index, target: fighter.index,
      attack: 'drunken-mishap', attempt: null, outcome: 'self', damage: hpRemoved, hpRemoved,
      before, after: fighter.hp, healed: 0, depth: 1, targetX: fighter.x };
    if (this.round.contacts.length < maxRoundContacts) this.round.contacts.push(contact);
    else this.round.droppedContacts++;
  },
  snapshot(fighters) {
    return {
      schemaVersion: combatReportVersion, combatRevision, droppedMatches: this.droppedMatches,
      matches: this.matches.map(match => ({ ...match, rounds: match.rounds.map(round => {
        const endingHp = round === this.round ? fighters.map(fighter => fighter.hp) : round.endingHp;
        const hpReconciled = Boolean(endingHp && round.sides.every((side, index) =>
          roundHealth(side.startingHp - side.hpLost + side.healed) === endingHp[index]));
        return { ...round, endingHp, hpReconciled };
      }) }))
    };
  }
};
