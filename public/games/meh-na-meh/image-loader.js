'use strict';

const gameImageSources = new WeakMap();
const gameImageLoads = new WeakMap();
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
    activeGameImageLoads++;
    decodeGameImage(image).then(resolve, error => {
      gameImageLoads.delete(image);
      reject(error);
    }).finally(() => {
      activeGameImageLoads--;
      drainGameImageQueue();
    });
  }
}

function loadGameImage(image) {
  const pending = gameImageLoads.get(image);
  if (pending) return pending;
  const promise = new Promise((resolve, reject) => {
    gameImageQueue.push({ image, resolve, reject });
  });
  gameImageLoads.set(image, promise);
  drainGameImageQueue();
  return promise;
}
