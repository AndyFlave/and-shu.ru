'use strict';

const gameImageSources = new WeakMap();
const gameImageLoads = new WeakMap();
const readyGameImages = new WeakSet();
const releasedGameImages = new WeakSet();
const gameImageQueue = [];
const gameImageConcurrency = 6;
let activeGameImageLoads = 0;

function createGameImage(source) {
  const image = new Image();
  gameImageSources.set(image, source);
  return image;
}

async function decodeGameImage(image) {
  const source = gameImageSources.get(image);
  for (let attempt = 0; attempt < 2; attempt++) {
    image.src = source;
    try {
      await image.decode();
      return;
    } catch {
      image.removeAttribute('src');
    }
  }
  throw new Error(source.split('/').at(-1));
}

function drainGameImageQueue() {
  while (activeGameImageLoads < gameImageConcurrency && gameImageQueue.length) {
    const { image, resolve, reject } = gameImageQueue.shift();
    if (releasedGameImages.delete(image)) {
      gameImageLoads.delete(image);
      resolve();
      continue;
    }
    activeGameImageLoads++;
    decodeGameImage(image).then(() => {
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
  releasedGameImages.delete(image);
  const pending = gameImageLoads.get(image);
  if (pending) return pending;
  const promise = new Promise((resolve, reject) => {
    gameImageQueue.push({ image, resolve, reject });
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
