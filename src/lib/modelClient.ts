import { describeFailure, type ModelEvent, type ModelJob, type ModelState } from './modelJobs';
import type { Direction } from './translation';

// terminate() also interrupts synchronous WASM execution, which an AbortSignal can't do.
export class ModelClient {
  private worker?: Worker;
  private direction?: Direction;
  private abort?: () => void;
  private cancelDownload?: () => void;

  cancel() {
    // Let pending Cache.put operations settle before terminating a WebKit worker.
    if (this.cancelDownload) this.cancelDownload();
    else this.stop();
  }

  stop() {
    this.abort?.();
    this.worker?.terminate();
    this.worker = undefined;
  }

  async run(job: ModelJob, progress: (state: ModelState) => void): Promise<ModelEvent> {
    if (this.abort) throw new Error('A model operation is already in progress.');
    if (job.direction !== this.direction || job.type === 'clear' || job.type === 'verify') {
      this.stop();
    }
    this.direction = job.direction;

    let timeout: number | undefined;
    try {
      const worker = (this.worker ??= new Worker(
        new URL('../workers/translator.worker.ts', import.meta.url),
        { type: 'module' },
      ));
      return await new Promise<ModelEvent>((resolve, reject) => {
        const armTimeout = () => {
          window.clearTimeout(timeout);
          timeout = window.setTimeout(
            () =>
              reject(
                new Error(
                  'The model stopped responding. Check memory and connectivity, then retry.',
                ),
              ),
            120_000,
          );
        };
        this.abort = () => reject(new DOMException('Cancelled', 'AbortError'));
        let cancelling = false;
        if (job.type === 'download' || (job.type === 'translate' && job.install)) {
          this.cancelDownload = () => {
            if (cancelling) return;
            cancelling = true;
            worker.postMessage({ type: 'cancel' });
            window.clearTimeout(timeout);
            timeout = window.setTimeout(() => this.stop(), 5000);
          };
        }
        worker.onmessage = ({ data }: MessageEvent<ModelEvent | { status: 'cancelled' }>) => {
          if (data.status !== 'downloading') this.cancelDownload = undefined;
          if (data.status === 'cancelled') {
            // Keep this idle worker for a same-direction resume.
            this.abort?.();
            return;
          }
          if (cancelling) {
            if (data.status !== 'downloading') this.stop();
            return;
          }
          if (
            data.status === 'ready' ||
            data.status === 'not_downloaded' ||
            data.status === 'error'
          ) {
            resolve(data);
          } else {
            armTimeout();
            progress(data);
          }
        };
        worker.onerror = (event) => {
          event.preventDefault();
          reject(
            new Error(
              event.message || 'Model worker failed. Check available memory and reload the app.',
            ),
          );
        };
        worker.onmessageerror = () => reject(new Error('Could not read the model response.'));
        armTimeout();
        worker.postMessage(job);
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      return { status: 'error', detail: describeFailure(error), recovery: 'verify' };
    } finally {
      window.clearTimeout(timeout);
      if (this.worker)
        this.worker.onerror = this.worker.onmessageerror = this.worker.onmessage = null;
      this.abort = undefined;
      this.cancelDownload = undefined;
    }
  }
}
