import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearModel,
  downloadModel,
  markVerified,
  modelCacheName,
  readVerifiedModel,
} from './cache';

vi.mock('./models.json', () => {
  const file = {
    name: 'config.json',
    bytes: 3,
    sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  };
  return {
    default: { 'en-zh': { revision: 'pinned', files: [file, { ...file, name: 'model' }] } },
  };
});

const files = new Map<string, Response>();
const cache = {
  match: async (url: string) => files.get(url)?.clone(),
  put: async (url: string, response: Response) => {
    files.set(url, response);
  },
  delete: async (url: string) => files.delete(url),
};

describe('model cache', () => {
  beforeEach(() => {
    files.clear();
    vi.stubGlobal('caches', {
      has: async (name: string) => name === modelCacheName('en-zh') && files.size > 0,
      open: async () => cache,
      delete: vi.fn(async () => false),
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('abc')),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('requires successful inference and verifies every saved byte on reload', async () => {
    expect(await readVerifiedModel('en-zh')).toBeNull();
    const progress = vi.fn();
    const stored = await downloadModel('en-zh', progress);
    expect(progress).toHaveBeenLastCalledWith(100);
    expect(fetch).toHaveBeenCalledTimes(2);
    await expect(readVerifiedModel('en-zh')).rejects.toThrow('incomplete');
    await markVerified(stored, 'en-zh');
    expect(await readVerifiedModel('en-zh')).toBe(stored);
    const url = [...files.keys()].find((key) => key.endsWith('/model'))!;
    files.set(url, new Response('abd'));
    await expect(readVerifiedModel('en-zh')).rejects.toThrow('damaged');
    expect(fetch).toHaveBeenCalledTimes(2);
    await downloadModel('en-zh', progress);
    expect(fetch).toHaveBeenCalledTimes(3);
    await markVerified(stored, 'en-zh');
    files.delete(url);
    await expect(readVerifiedModel('en-zh')).rejects.toThrow('Missing');
  });

  it('refuses corrupt downloads and does not cache them', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response('xyz'));
    await expect(downloadModel('en-zh', vi.fn())).rejects.toThrow('verification');
    expect(files.size).toBe(0);
  });

  it('reports partial deletion and never deletes shared or unrelated storage', async () => {
    await downloadModel('en-zh', vi.fn());
    await expect(clearModel('en-zh')).rejects.toThrow('still in browser storage');
    expect(caches.delete).toHaveBeenCalledExactlyOnceWith('pocketbabel-model-en-zh');
  });

  it('surfaces storage failures instead of silently switching cache or engine', async () => {
    vi.mocked(caches.delete).mockRejectedValueOnce(new Error('Access denied'));
    await expect(clearModel('en-zh')).rejects.toThrow('Access denied');
    expect(fetch).not.toHaveBeenCalled();
  });
});
