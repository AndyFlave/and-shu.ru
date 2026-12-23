// Executed by the Playwright QA run-code command, one checkpoint per invocation.
async page => {
  const url = "__MEH_BENCHMARK_URL__";
  const first = page.url() === 'about:blank';
  const phases = [
    { name: 'nikitos-shushun', ids: ['nikitos', 'shushun'], measure: true },
    { name: 'katyukha-tanya', ids: ['katyukha', 'tanya'] },
    { name: 'potekha-eluardo', ids: ['potekha', 'eluardo'] },
    { name: 'nikitos-shushun-return', ids: ['nikitos', 'shushun'] },
  ];
  const browser = page.context().browser();
  const cdp = await page.context().newCDPSession(page);
  const browserCdp = await browser.newBrowserCDPSession();
  const errors = [];
  const failures = [];
  const onError = error => errors.push(error.message);
  const onResponse = response => {
    if (response.status() >= 400 && response.url().startsWith(url.split('/games/')[0])) {
      failures.push([response.status(), response.url()]);
    }
  };
  const onFailed = request => {
    const error = request.failure()?.errorText;
    if (request.url().includes('/games/meh-na-meh/') && error !== 'net::ERR_ABORTED') {
      failures.push([error, request.url()]);
    }
  };
  page.on('pageerror', onError);
  page.on('response', onResponse);
  page.on('requestfailed', onFailed);
  await cdp.send('Performance.enable');

  async function snapshot(name, loadMs, fights = []) {
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(150);
    const data = await page.evaluate(() => {
      const allEffects = [...Object.values(wetChildSprites), ...Object.values(arthurSprites),
        ...Object.values(edProps), ouroborosSprite, ragingArthurSprite, katanaSprite, katanaScabbard];
      const effectSet = new Set(allEffects);
      const poses = images => [...images.values()].filter(image => !effectSet.has(image));
      const allFighterArt = [...fighterArtImages.values()].flatMap(poses);
      const summarize = images => {
        const loaded = [...new Set(images)].filter(image => image.naturalWidth);
        return {
          count: loaded.length,
          rgbaBytes: loaded.reduce((sum, image) => sum + image.naturalWidth * image.naturalHeight * 4, 0)
        };
      };
      const resources = {};
      for (const entry of performance.getEntriesByType('resource')) {
        const address = new URL(entry.name);
        const type = address.protocol === 'blob:' ? 'blob' : address.pathname.split('.').at(-1);
        const stats = resources[type] ??= { requests: 0, transferredBytes: 0, encodedBytes: 0 };
        stats.requests++;
        stats.transferredBytes += entry.transferSize;
        stats.encodedBytes += entry.encodedBodySize;
      }
      return {
        viewport: [innerWidth, innerHeight],
        dpr: devicePixelRatio,
        bitmap: [canvas.width, canvas.height],
        screen,
        fighters: fighters.map(fighter => fighter.model.id),
        art: Object.fromEntries([...fighterArtImages].map(([id, images]) => [id, summarize(poses(images))])),
        fighterArt: summarize(allFighterArt),
        effectArt: summarize(allEffects),
        queue: gameImageQueue.length,
        activeLoads: activeGameImageLoads,
        resources
      };
    });
    const metrics = (await cdp.send('Performance.getMetrics')).metrics;
    const heap = Object.fromEntries(metrics.filter(metric =>
      ['JSHeapUsedSize', 'JSHeapTotalSize', 'Nodes', 'Documents'].includes(metric.name))
      .map(metric => [metric.name, metric.value]));
    const processes = (await browserCdp.send('SystemInfo.getProcessInfo')).processInfo;
    if (errors.length || failures.length) throw Error(JSON.stringify({ errors, failures }));
    return { name, browser: browser.version(), loadMs, fights, ...data, heap, processes, errors, failures };
  }

  async function measureFight(width, height, cycles) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => {
      resetArena();
      screen = 'fight';
      paused = false;
      view.veil.hidden = true;
      showCue();
      window.mehBenchmark.samples = {
        intervals: [], frameWork: [], drawWork: 0, cameraWork: 0, tickWork: 0,
        drawCalls: 0, cameraCalls: 0, tickCalls: 0, styleWrites: 0, styleChanges: 0,
        lastStamp: null, hitFrames: 0, effectFrames: 0
      };
      window.mehBenchmark.longTasks = [];
    });
    async function hold(keys, duration) {
      for (const key of keys) await page.keyboard.down(key);
      await page.waitForTimeout(duration);
      for (const key of keys) await page.keyboard.up(key);
    }
    async function tap(keys) {
      for (const key of keys) {
        await page.keyboard.press(key);
        await page.waitForTimeout(75);
      }
    }
    for (let i = 0; i < cycles; i++) {
      await hold(['KeyD', 'ArrowLeft'], 650);
      await tap(['KeyJ']);
      await page.waitForTimeout(450);
      await tap(['KeyS', 'KeyD', 'KeyJ']);
      await page.waitForTimeout(1050);
      await hold(['KeyA', 'ArrowRight'], 650);
      await hold(['KeyD', 'KeyE'], 750);
      await tap(['KeyS', 'KeyA', 'KeyU']);
      await page.waitForTimeout(900);
      await tap(['KeyW', 'ArrowUp']);
      await page.waitForTimeout(650);
    }
    return page.evaluate(() => {
      const { samples, longTasks } = window.mehBenchmark;
      window.mehBenchmark.samples = null;
      const statistics = values => {
        const sorted = [...values].sort((a, b) => a - b);
        const total = values.reduce((sum, value) => sum + value, 0);
        return {
          count: values.length,
          mean: total / values.length,
          p50: sorted[Math.floor((values.length - 1) * .5)],
          p95: sorted[Math.floor((values.length - 1) * .95)],
          p99: sorted[Math.floor((values.length - 1) * .99)],
          max: sorted.at(-1),
          total
        };
      };
      const { intervals, frameWork, lastStamp, ...work } = samples;
      const pacing = statistics(intervals);
      return {
        viewport: [innerWidth, innerHeight], bitmap: [canvas.width, canvas.height],
        seconds: pacing.total / 1000, fps: 1000 / pacing.mean, pacing,
        longFrames33ms: intervals.filter(value => value > 33.4).length,
        frameWork: statistics(frameWork), longTasks, ...work
      };
    });
  }

  try {
    if (first) {
      await page.setViewportSize({ width: 1600, height: 1000 });
      await page.addInitScript(() => performance.setResourceTimingBufferSize(3000));
      const start = Date.now();
      await page.goto(url);
      await page.waitForFunction(() => typeof fighterArtImages !== 'undefined' &&
        [...fighterSprites.values()].every(sprites => sprites.idle.naturalWidth));
      const loadMs = Date.now() - start;
      await page.locator('#opening-skip').click({ timeout: 1500 }).catch(() => {});
      await page.evaluate(() => {
        window.mehBenchmark = { next: 0, samples: null, longTasks: [] };
        const measure = (functionName, timeKey, countKey) => {
          const original = window[functionName];
          window[functionName] = function (...args) {
            const samples = window.mehBenchmark.samples;
            if (!samples) return original.apply(this, args);
            const start = performance.now();
            try {
              return original.apply(this, args);
            } finally {
              samples[timeKey] += performance.now() - start;
              samples[countKey]++;
            }
          };
        };
        measure('drawFight', 'drawWork', 'drawCalls');
        measure('updateArenaCamera', 'cameraWork', 'cameraCalls');
        measure('tickCombat', 'tickWork', 'tickCalls');
        const originalFrame = frame;
        frame = function (stamp) {
          const samples = window.mehBenchmark.samples;
          if (!samples) return originalFrame(stamp);
          if (samples.lastStamp !== null) samples.intervals.push(stamp - samples.lastStamp);
          samples.lastStamp = stamp;
          const start = performance.now();
          originalFrame(stamp);
          samples.frameWork.push(performance.now() - start);
          if (hitStop > 0) samples.hitFrames++;
          if (effects.length || hazards.length || projectiles.length) samples.effectFrames++;
        };
        const originalSet = CSSStyleDeclaration.prototype.setProperty;
        CSSStyleDeclaration.prototype.setProperty = function (name, value, priority) {
          const samples = window.mehBenchmark.samples;
          if (samples && this === view.stage.style && name.startsWith('--arena-background-')) {
            samples.styleWrites++;
            if (this.getPropertyValue(name) !== String(value)) samples.styleChanges++;
          }
          return originalSet.call(this, name, value, priority);
        };
        if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
          new PerformanceObserver(list => {
            if (window.mehBenchmark.samples) {
              window.mehBenchmark.longTasks.push(...list.getEntries().map(entry => Math.round(entry.duration)));
            }
          }).observe({ type: 'longtask', buffered: false });
        }
      });
      return await snapshot('cold-menu', loadMs);
    }
    const index = await page.evaluate(() => window.mehBenchmark.next++);
    const phase = phases[index];
    if (!phase) throw Error('Benchmark has no further checkpoints');
    await page.setViewportSize({ width: 1600, height: 1000 });
    await page.evaluate(() => {
      performance.clearResourceTimings();
      returnToMainMenu();
    });
    await page.locator('#action').click();
    for (const [player, id] of phase.ids.entries()) {
      await page.locator('.roster-tile[data-fighter="' + id + '"]').click();
      await page.locator('.roster-ready').nth(player).click();
    }
    const start = Date.now();
    await page.locator('#roster-fight').click();
    await page.waitForFunction(() => versusMatch?.phase === 'ready' || screen === 'intro' || screen === 'fight', null, { timeout: 90000 });
    const loadMs = Date.now() - start;
    await page.waitForFunction(() => screen === 'fight', null, { timeout: 90000 });
    const loaded = await page.evaluate(() => fighters.every(fighter =>
      [...fighterArtImages.get(fighter.model.id).values()].every(image => image.naturalWidth)));
    if (!loaded) throw Error('Selected artwork is incomplete');
    const fights = [];
    if (phase.measure) {
      await page.evaluate(() => updateRoundRules({ ...roundRules, seconds: null, invulnerable: true }));
      fights.push(await measureFight(1600, 1000, 5));
      fights.push(await measureFight(1037, 839, 2));
      fights.push(await measureFight(3840, 2160, 1));
    }
    await page.evaluate(() => {
      clearGameKeys();
      if (!paused) togglePause();
    });
    return await snapshot(phase.name, loadMs, fights);
  } finally {
    page.off('pageerror', onError);
    page.off('response', onResponse);
    page.off('requestfailed', onFailed);
    await cdp.detach();
    await browserCdp.detach();
  }
}
