import {
  clearModel,
  downloadModel,
  InvalidModelError,
  markVerified,
  modelCacheName,
  readVerifiedModel,
} from '../lib/cache';
import { describeFailure, type ModelEvent, type ModelJob } from '../lib/modelJobs';
import { translateSegments } from '../lib/segments';

// The client serializes requests and retires this worker when changing models.
// At most one pipeline (and its WASM heap) is kept in memory per tab.
let translate: ((input: string) => Promise<string>) | undefined;
let controller: AbortController | undefined;

function report(event: ModelEvent) {
  self.postMessage(event);
}

async function execute(job: ModelJob, signal: AbortSignal): Promise<ModelEvent> {
  const { direction } = job;
  if (job.type === 'clear') {
    await clearModel(direction);
    return { status: 'not_downloaded' };
  }
  if (job.type === 'inspect') {
    return { status: (await readVerifiedModel(direction)) ? 'ready' : 'not_downloaded' };
  }

  const install = job.type === 'download' || (job.type === 'translate' && job.install);
  const cache = install
    ? await downloadModel(
        direction,
        (progress) => report({ status: 'downloading', progress }),
        signal,
      )
    : await readVerifiedModel(direction);
  if (!cache)
    throw new InvalidModelError('The model is no longer saved in this browser. Download it again.');

  if (!translate) {
    report({ status: 'loading' });
    const { loadTranslator } = await import('./inference');
    translate = await loadTranslator(direction, cache);
  }
  if (install || job.type === 'verify') {
    const probe = await translate(direction === 'en-zh' ? 'Thank you.' : '谢谢。');
    if (!probe) throw new Error('The model returned an empty result during verification.');
    if (install) await markVerified(cache, direction);
  }

  if (job.type === 'translate') {
    const output = await translateSegments(job.text, direction, translate, (done, total) =>
      report({ status: 'translating', detail: total > 1 ? `${done + 1} / ${total}` : undefined }),
    );
    return { status: 'ready', output };
  }
  return { status: 'ready' };
}

self.addEventListener('message', async ({ data }: MessageEvent<ModelJob | { type: 'cancel' }>) => {
  if (data.type === 'cancel') {
    controller?.abort();
    return;
  }
  controller = new AbortController();
  const { signal } = controller;
  try {
    const result = navigator.locks
      ? await navigator.locks.request(
          modelCacheName(data.direction),
          {
            ifAvailable: true,
            mode: data.type === 'inspect' ? 'shared' : 'exclusive',
          },
          (lock) => {
            if (!lock)
              throw new Error('Another tab is using this model. Try again when it finishes.');
            return execute(data, signal);
          },
        )
      : await execute(data, signal);
    report(result);
  } catch (error) {
    if (signal.aborted) {
      self.postMessage({ status: 'cancelled' });
      return;
    }
    const installing = data.type === 'download' || (data.type === 'translate' && data.install);
    report({
      status: 'error',
      detail: describeFailure(error, installing),
      recovery: error instanceof InvalidModelError ? 'repair' : installing ? 'resume' : 'verify',
    });
  } finally {
    controller = undefined;
  }
});
