// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModelClient } from './modelClient';
import type { ModelEvent } from './modelJobs';

const workers: FakeWorker[] = [];

class FakeWorker {
  terminate = vi.fn();
  postMessage = vi.fn();
  onmessage?: (message: { data: ModelEvent | { status: 'cancelled' } }) => void;

  constructor() {
    workers.push(this);
  }

  emit(data: ModelEvent | { status: 'cancelled' }) {
    this.onmessage?.({ data });
  }
}

describe('model worker lifecycle', () => {
  beforeEach(() => {
    workers.length = 0;
    vi.useFakeTimers();
    vi.stubGlobal('Worker', FakeWorker);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('lets pending cache writes settle and resumes in the same worker', async () => {
    const client = new ModelClient();
    const progress = vi.fn();
    const result = client.run({ type: 'download', direction: 'en-zh' }, progress);
    workers[0].emit({ status: 'downloading', progress: 12 });
    client.cancel();
    expect(workers[0].postMessage).toHaveBeenLastCalledWith({ type: 'cancel' });
    expect(workers[0].terminate).not.toHaveBeenCalled();
    workers[0].emit({ status: 'downloading', progress: 13 });
    expect(progress).toHaveBeenCalledTimes(1);
    workers[0].emit({ status: 'cancelled' });
    await expect(result).rejects.toMatchObject({ name: 'AbortError' });
    expect(workers[0].terminate).not.toHaveBeenCalled();
    const retry = client.run({ type: 'download', direction: 'en-zh' }, progress);
    expect(workers).toHaveLength(1);
    workers[0].emit({ status: 'ready' });
    await expect(retry).resolves.toMatchObject({ status: 'ready' });
    client.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('retains only one direction and interrupts synchronous computation immediately', async () => {
    const client = new ModelClient();
    const job = { type: 'translate', direction: 'en-zh', text: 'hello', install: false } as const;
    const first = client.run(job, vi.fn());
    workers[0].emit({ status: 'ready', output: '你好' });
    await expect(first).resolves.toMatchObject({ output: '你好' });

    const second = client.run(job, vi.fn());
    expect(workers).toHaveLength(1);
    workers[0].emit({ status: 'ready', output: '你好' });
    await second;
    const third = client.run({ ...job, direction: 'zh-en', text: '你好' }, vi.fn());
    expect(workers[0].terminate).toHaveBeenCalledOnce();
    workers[1].emit({ status: 'translating' });
    client.cancel();
    await expect(third).rejects.toMatchObject({ name: 'AbortError' });
    expect(workers[1].terminate).toHaveBeenCalledOnce();
  });

  it('turns a stalled worker into an actionable error', async () => {
    const client = new ModelClient();
    const pending = client.run({ type: 'inspect', direction: 'en-zh' }, vi.fn());
    vi.advanceTimersByTime(120_000);
    await expect(pending).resolves.toMatchObject({ status: 'error', recovery: 'verify' });
    client.stop();
  });
});
