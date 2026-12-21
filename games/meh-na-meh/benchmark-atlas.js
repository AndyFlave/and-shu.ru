// Executed in a fresh Playwright QA Chromium for each image format.
async page => {
  const url = "__MEH_BENCHMARK_URL__";
  const variant = "__MEH_BENCHMARK_MODE__";
  const bandwidthMbps = Number("__MEH_BENCHMARK_BANDWIDTH__");
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(url);
  const cdp = await page.context().newCDPSession(page);
  const browser = page.context().browser();
  const browserCdp = await browser.newBrowserCDPSession();
  await cdp.send('Performance.enable');
  try {
    if (bandwidthMbps > 0) {
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 40, downloadThroughput: bandwidthMbps * 125000,
        uploadThroughput: bandwidthMbps * 125000
      });
    }
    const data = await page.evaluate(async variant => {
      const { clips } = await fetch('manifest.json').then(response => response.json());
      const sources = variant === 'atlas' ? clips.map(clip => clip.atlas) :
        clips.flatMap(clip => clip.frameRects.map(frame => frame.file));
      const images = new Map();
      performance.clearResourceTimings();
      const start = performance.now();
      let next = 0;
      await Promise.all(Array.from({ length: Math.min(6, sources.length) }, async () => {
        while (next < sources.length) {
          const source = sources[next++];
          const image = new Image();
          image.src = source;
          await image.decode();
          images.set(source, image);
        }
      }));
      const loadMs = performance.now() - start;
      const resources = performance.getEntriesByType('resource').filter(entry => entry.name.endsWith('.webp'));
      const frames = clips.flatMap(clip => clip.frameRects.map(rect => ({
        ...rect, image: images.get(variant === 'atlas' ? clip.atlas : rect.file)
      })));
      const canvas = document.querySelector('canvas');
      canvas.width = 1650;
      canvas.height = 765;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
      const intervals = [];
      const drawWork = [];
      await new Promise(resolve => {
        let first = null;
        let last = null;
        function draw(stamp) {
          first ??= stamp;
          if (last !== null) intervals.push(stamp - last);
          last = stamp;
          const frameIndex = Math.floor((stamp - first) / 60) % frames.length;
          const workStart = performance.now();
          ctx.clearRect(0, 0, 1100, 510);
          for (const [index, frame] of [frames[frameIndex], frames[(frameIndex + 5) % frames.length]].entries()) {
            const x = index ? 730 : 110;
            if (variant === 'atlas') {
              ctx.drawImage(frame.image, frame.x, frame.y, frame.width, frame.height, x, 190, 237, 234);
            } else ctx.drawImage(frame.image, x, 190, 237, 234);
          }
          drawWork.push(performance.now() - workStart);
          if (stamp - first < 4000) requestAnimationFrame(draw);
          else resolve();
        }
        requestAnimationFrame(draw);
      });
      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = 237;
      sampleCanvas.height = 234;
      const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
      const pixelHashes = [];
      for (const frame of frames) {
        sampleCtx.clearRect(0, 0, sampleCanvas.width, sampleCanvas.height);
        if (variant === 'atlas') {
          sampleCtx.drawImage(frame.image, frame.x, frame.y, frame.width, frame.height,
            0, 0, sampleCanvas.width, sampleCanvas.height);
        } else sampleCtx.drawImage(frame.image, 0, 0, sampleCanvas.width, sampleCanvas.height);
        const pixels = sampleCtx.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height).data;
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', pixels));
        pixelHashes.push([...digest].map(byte => byte.toString(16).padStart(2, '0')).join(''));
      }
      window.atlasBenchmarkImages = images;
      const stats = values => {
        const sorted = [...values].sort((a, b) => a - b);
        const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
        return { count: values.length, mean, p95: sorted[Math.floor((values.length - 1) * .95)],
          p99: sorted[Math.floor((values.length - 1) * .99)], max: sorted.at(-1) };
      };
      return {
        name: variant, loadMs, requests: resources.length,
        transferredBytes: resources.reduce((sum, entry) => sum + entry.transferSize, 0),
        encodedBytes: resources.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
        rgbaBytes: [...images.values()].reduce((sum, image) => sum + image.naturalWidth * image.naturalHeight * 4, 0),
        exactAtlas: clips.every(clip => clip.atlasPixelsExact),
        pacing: stats(intervals), drawWork: stats(drawWork), pixelHashes
      };
    }, variant);
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(150);
    const processes = (await browserCdp.send('SystemInfo.getProcessInfo')).processInfo;
    return { ...data, bandwidthMbps, browser: browser.version(), processes };
  } finally {
    await cdp.detach();
    await browserCdp.detach();
  }
}
