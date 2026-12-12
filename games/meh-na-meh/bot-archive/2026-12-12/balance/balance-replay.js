'use strict';

(() => {
  const examples = window.mehReplayExamples ?? [
    { id: '0-1-1-0-6-1', pair: [1, 0], styles: [0, 1], seed: 188665, arena: 0, expected: [2, 1] },
    { id: '0-1-1-2-7-1', pair: [1, 0], styles: [2, 1], seed: 202890, arena: 1, expected: [1, 2] }
  ];
  const playTick = tick;
  const playFinish = updateFinish;
  const playActivate = activate;
  let state = null;
  let selected = 0;
  const bar = document.createElement('nav');
  bar.setAttribute('aria-label', 'Повтор турнирного боя');
  bar.style.cssText = 'position:absolute;z-index:7;inset:auto 0 0;display:flex;justify-content:center;pointer-events:none;padding:0 12px 10px';
  const controls = document.createElement('div');
  controls.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;background:#101611ee;border:1px solid #ffffff24;padding:6px 8px;pointer-events:auto;color:#f0ecdd;font:.74rem system-ui';
  const status = document.createElement('span');
  const matchup = examples[0].pair.map(index => fighterRoster[index].name);
  status.textContent = 'Боты · ' + matchup.join(' / ');
  status.style.paddingInline = '5px';
  controls.append(status);

  function button(label, action) {
    const element = document.createElement('button');
    element.className = 'secondary';
    element.type = 'button';
    element.textContent = label;
    element.addEventListener('click', () => {
      element.blur();
      action();
    });
    controls.append(element);
    return element;
  }

  const arenaButtons = examples.map(({ arena }, index) => button(arenas[arena].name, () => start(index)));
  const repeat = button('Повторить бой', () => start(selected));
  repeat.id = 'balance-replay-repeat';
  button('Замеры', () => {
    if (visibleMetrics.has('damage')) visibleMetrics.clear();
    else {
      if (!battleTelemetry.enabled) toggleCombatRecording();
      visibleMetrics.add('damage');
      visibleMetrics.add('control');
    }
    for (const option of metricsView.options) {
      option.setAttribute('aria-pressed', String(visibleMetrics.has(option.dataset.combatMetric)));
    }
  });
  bar.append(controls);
  view.stage.append(bar);
  view.action.addEventListener('click', event => {
    if (screen !== 'match' || !state?.result) return;
    event.stopImmediatePropagation();
    start(selected);
  }, true);
  activate = () => {
    if (screen === 'match' && state?.result) start(selected);
    else playActivate();
  };

  function start(index) {
    unlockSound();
    dismissOpening();
    if (dialogOpen()) {
      if (settings.dialog.open) settings.dialog.close();
      if (guide.dialog.open) guide.dialog.close();
    }
    stopCombatRecording();
    clearGameKeys();
    roundRules = { seconds: defaultRoundLength, invulnerable: false };
    battleTelemetry.enabled = true;
    selected = index;
    const spec = examples[index];
    lineup = spec.pair.slice();
    arenaSlot = spec.arena;
    renderArena(arenas[arenaSlot]);
    showRoster(false);
    status.textContent = 'Боты · ' + matchup.join(' / ');
    for (const [slot, control] of arenaButtons.entries()) {
      control.setAttribute('aria-pressed', String(slot === index));
      control.style.borderColor = slot === index ? 'var(--amber)' : '';
    }
    state = { spec, time: 0, round: 0, frame: 0, pilots: [], random: balanceRandom(spec.seed + 271828),
      finishPilot: null, finishTime: 0, finishIndex: 0, result: null };
    startMatch();
    battleTelemetry.match.sampleId = spec.id;
  }

  tick = (dt, pads) => {
    if (!state || (screen !== 'intro' && screen !== 'fight')) {
      playTick(dt, pads);
      return;
    }
    state.time += dt;
    const oldRandom = Math.random;
    Math.random = state.random;
    try {
      while (state.time + 1e-8 >= balanceStep && !roundFade && (screen === 'intro' || screen === 'fight')) {
        state.time -= balanceStep;
        if (screen === 'intro') {
          playTick(balanceStep, idleBalancePads);
          continue;
        }
        if (state.round !== roundNumber) {
          state.round = roundNumber;
          state.frame = 0;
          state.pilots = state.spec.styles.map((style, index) => balancePilot(balanceStyles[style],
            balanceRandom(state.spec.seed + state.spec.pair[index] * 29171 + style * 907 + roundNumber * 21821)));
        }
        const nextPads = state.pilots.map((pilot, index) => balanceDecide(fighters[index], fighters[1 - index], pilot, state.frame));
        playTick(balanceStep, nextPads);
        state.frame++;
        if (wins.some(value => value === roundTarget)) {
          const sample = battleTelemetry.snapshot(fighters).matches.at(-1);
          state.result = { ...sample, score: wins.slice() };
          status.textContent = 'Боты · ' + matchup[0] + ' ' + wins.join(' : ') + ' ' + matchup[1];
        }
      }
    } finally {
      Math.random = oldRandom;
    }
    if (screen !== 'intro' && screen !== 'fight') state.time = 0;
  };

  updateFinish = (dt, pads) => {
    if (!state || !finale || finale.executing) {
      playFinish(dt, pads);
      return;
    }
    const fighter = fighters[finale.winner];
    state.finishTime += dt;
    state.finishPilot ??= { previous: emptyBalancePad };
    const directions = {};
    const buttons = [];
    if (state.finishTime >= .85 + state.finishIndex * .18) {
      const key = finale.script.input[state.finishIndex++];
      if (key === 'forward' || key === 'back') directions[(key === 'forward') === (fighter.face > 0) ? 'right' : 'left'] = true;
      else if (key === 'down') directions.down = true;
      else if (key) buttons[balanceButtons[key]] = true;
    }
    const pad = balancePad(state.finishPilot, buttons, directions);
    playFinish(dt, finale.winner === 0 ? [pad, emptyBalancePad] : [emptyBalancePad, pad]);
  };

  window.balanceReplay = { start, get current() { return state; } };
  window.addEventListener('keydown', event => {
    if (event.code === 'KeyR' && !event.repeat && !dialogOpen() && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      start(selected);
    }
  });
})();
