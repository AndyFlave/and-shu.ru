async page => {
  await page.waitForFunction(() => typeof rasterSpriteSilhouette === 'function');
  return await page.evaluate(async () => {
    window.requestAnimationFrame = () => 0;
    const result = {};
    for (const model of fighterRoster) {
      const frames = new Set([
        ...Object.values(fighterSprites.get(model.id)),
        ...Object.values(fighterCollisionSprites.get(model.id))
      ]);
      await Promise.all([...frames].map(loadGameImage));
      for (const frame of frames) {
        const source = gameImageSources.get(frame);
        if (!frame.naturalWidth || !frame.naturalHeight) throw new Error('Missing sprite: ' + source);
        if (result[source]) continue;
        const silhouette = rasterSpriteSilhouette(frame);
        const sampleWidth = Math.max(1, Math.round(48 * frame.naturalWidth / frame.naturalHeight));
        const rows = (silhouette?.rows ?? []).flatMap(row => [
          Math.round(row.top * 48), Math.round(row.left * sampleWidth), Math.round(row.right * sampleWidth)
        ]);
        result[source] = { width: frame.naturalWidth, height: frame.naturalHeight, rows };
      }
      for (const frame of frames) if (frame !== fighterSprites.get(model.id).idle) releaseGameImage(frame);
    }
    return result;
  });
}
