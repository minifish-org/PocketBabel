import models from './models.json';
import { getDirectionDefinition, type Direction } from './translation';

type Asset = (typeof models)['en-zh']['files'][number];
type Progress = (percent: number) => void;

export class InvalidModelError extends Error {}

export function modelCacheName(direction: Direction) {
  return `pocketbabel-model-${direction}`;
}

export function modelSizeMB(direction: Direction) {
  return Math.round(modelBytes(direction) / 1_000_000);
}

function modelBytes(direction: Direction) {
  return models[direction].files.reduce((total, file) => total + file.bytes, 0);
}

function modelURL(direction: Direction, name: string) {
  const { model } = getDirectionDefinition(direction);
  return `https://huggingface.co/${model}/resolve/${models[direction].revision}/${name}`;
}

// A receipt is written only after a successful inference from the persisted files.
// On its own it is never sufficient to mark a model as ready.
function receiptURL(direction: Direction) {
  return `/pocketbabel/models/${direction}/verified`;
}

async function valid(bytes: ArrayBuffer, file: Asset) {
  if (bytes.byteLength !== file.bytes) return false;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('');
  return hash === file.sha256;
}

async function fetchAsset(
  url: string,
  file: Asset,
  report: (bytes: number) => void,
  signal?: AbortSignal,
) {
  const response = await fetch(url, {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  });
  if (!response.ok || !response.body) {
    throw new Error(
      `Could not download ${file.name} (HTTP ${response.status}). Check your network and retry.`,
    );
  }
  // Sizes come from the pinned revision. CDN compression can make Content-Length misleading.
  const bytes = new Uint8Array(file.bytes);
  const reader = response.body.getReader();
  let offset = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (offset + value.length > bytes.length) {
      await reader.cancel();
      throw new Error(`Unexpected size for ${file.name}. Retry the download.`);
    }
    bytes.set(value, offset);
    offset += value.length;
    report(offset);
  }
  if (offset !== file.bytes || !(await valid(bytes.buffer, file))) {
    throw new Error(`Download of ${file.name} failed verification. Retry the download.`);
  }
  return bytes;
}

async function hasValidFile(cache: Cache, url: string, file: Asset) {
  const stored = await cache.match(url);
  return stored?.ok && valid(await stored.arrayBuffer(), file);
}

export async function downloadModel(direction: Direction, report: Progress, signal?: AbortSignal) {
  const cache = await caches.open(modelCacheName(direction));
  await cache.delete(receiptURL(direction));
  let completed = 0;
  let lastPercent = -1;
  function progress(bytes: number) {
    const percent = Math.floor(((completed + bytes) * 100) / modelBytes(direction));
    if (percent !== lastPercent) {
      lastPercent = percent;
      report(percent);
    }
  }

  // Resume at file boundaries. Only an explicit download/repair may access the network.
  for (const file of models[direction].files) {
    signal?.throwIfAborted();
    const url = modelURL(direction, file.name);
    if (!(await hasValidFile(cache, url, file))) {
      const bytes = await fetchAsset(url, file, progress, signal);
      signal?.throwIfAborted();
      await cache.put(url, new Response(bytes));
      if (!(await hasValidFile(cache, url, file))) {
        throw new Error(
          `Could not verify the saved file (${file.name}). Check browser storage and retry.`,
        );
      }
    }
    completed += file.bytes;
    progress(0);
  }
  signal?.throwIfAborted();
  return cache;
}

export async function markVerified(cache: Cache, direction: Direction) {
  const url = receiptURL(direction);
  const revision = models[direction].revision;
  await cache.put(url, new Response(revision));
  if ((await (await cache.match(url))?.text()) !== revision) {
    throw new Error('Could not confirm the saved model. Check browser storage and retry.');
  }
}

export async function readVerifiedModel(direction: Direction): Promise<Cache | null> {
  const name = modelCacheName(direction);
  if (!(await caches.has(name))) return null;
  const cache = await caches.open(name);
  const receipt = await cache.match(receiptURL(direction));
  if ((await receipt?.text()) !== models[direction].revision) {
    throw new InvalidModelError(
      'The download is incomplete or out of date. Resume it to verify the model.',
    );
  }
  for (const file of models[direction].files) {
    if (!(await hasValidFile(cache, modelURL(direction, file.name), file))) {
      throw new InvalidModelError(
        `Missing or damaged model file (${file.name}). Repair the download.`,
      );
    }
  }
  return cache;
}

export async function clearModel(direction: Direction) {
  const name = modelCacheName(direction);
  await caches.delete(name);
  if (await caches.has(name)) {
    throw new Error('The model is still in browser storage. Close other tabs and retry.');
  }
}
