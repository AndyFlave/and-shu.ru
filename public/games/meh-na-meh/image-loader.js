'use strict';

const gameImageSources = new WeakMap();
const gameImageLoads = new WeakMap();
const readyGameImages = new WeakSet();
const releasedGameImages = new WeakSet();
const gameImageObjectUrls = new WeakMap();
const gameImageQueue = [];
const gameImageConcurrency = 6;
let activeGameImageLoads = 0;

function createGameImage(source) {
  const image = new Image();
  gameImageSources.set(image, source);
  return image;
}

function releaseGameImageUrl(image) {
  const url = gameImageObjectUrls.get(image);
  if (!url) return;
  URL.revokeObjectURL(url);
  gameImageObjectUrls.delete(image);
}

async function decodeGameImage(image, packedImage) {
  const source = gameImageSources.get(image);
  if (packedImage) gameImageObjectUrls.set(image, URL.createObjectURL(packedImage));
  for (let attempt = 0; attempt < (packedImage ? 3 : 2); attempt++) {
    image.src = gameImageObjectUrls.get(image) ?? source;
    try {
      await image.decode();
      return;
    } catch {
      image.removeAttribute('src');
      releaseGameImageUrl(image);
    }
  }
  throw new Error(source.split('/').at(-1));
}

function drainGameImageQueue() {
  while (activeGameImageLoads < gameImageConcurrency && gameImageQueue.length) {
    const { image, packedImage, resolve, reject } = gameImageQueue.shift();
    if (releasedGameImages.delete(image)) {
      gameImageLoads.delete(image);
      resolve();
      continue;
    }
    activeGameImageLoads++;
    decodeGameImage(image, packedImage).then(() => {
      readyGameImages.add(image);
      if (releasedGameImages.delete(image)) releaseGameImage(image);
      resolve();
    }, error => {
      gameImageLoads.delete(image);
      releasedGameImages.delete(image);
      reject(error);
    }).finally(() => {
      activeGameImageLoads--;
      drainGameImageQueue();
    });
  }
}

function loadGameImage(image) {
  return queueGameImage(image);
}

function queueGameImage(image, packedImage) {
  releasedGameImages.delete(image);
  const pending = gameImageLoads.get(image);
  if (pending) return pending;
  const promise = new Promise((resolve, reject) => {
    gameImageQueue.push({ image, packedImage, resolve, reject });
  });
  gameImageLoads.set(image, promise);
  drainGameImageQueue();
  return promise;
}

function releaseGameImage(image) {
  if (!gameImageLoads.has(image)) return;
  if (!readyGameImages.has(image)) {
    releasedGameImages.add(image);
    return;
  }
  readyGameImages.delete(image);
  gameImageLoads.delete(image);
  image.removeAttribute('src');
  releaseGameImageUrl(image);
}

const fighterArtImages = new Map();

function createFighterResource(id, source) {
  if (!fighterArtImages.has(id)) fighterArtImages.set(id, new Map());
  const images = fighterArtImages.get(id);
  if (!images.has(source)) images.set(source, createGameImage(source));
  return images.get(source);
}

function createFighterArtImage(model, pose, prefix) {
  return createFighterResource(model.id, fighterArtPath(model, pose, prefix));
}

async function loadFighterArtPack(id, signal) {
  const response = await fetch('assets/packs/' + id + '.bin', { signal });
  if (!response.ok) throw new Error('Fighter art pack: ' + id);
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength < 4) throw new Error('Invalid fighter art pack: ' + id);
  const headerSize = new DataView(buffer).getUint32(0, true);
  const start = 4 + headerSize;
  if (start > buffer.byteLength) throw new Error('Invalid fighter art pack: ' + id);
  const entries = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerSize)));
  const images = fighterArtImages.get(id);
  const packed = new Map();
  const bytes = new Blob([buffer]);
  for (const [source, offset, length] of entries) {
    if (!images.has(source) || !Number.isInteger(offset) || !Number.isInteger(length) ||
        offset < 0 || length <= 0 || start + offset + length > buffer.byteLength) throw new Error('Invalid fighter art pack entry: ' + id);
    packed.set(source, bytes.slice(start + offset, start + offset + length, 'image/webp'));
  }
  return packed;
}
