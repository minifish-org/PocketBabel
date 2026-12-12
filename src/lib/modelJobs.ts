import type { Direction, ModelStatus } from './translation';

export type ModelJob =
  | { type: 'inspect' | 'clear' | 'download' | 'verify'; direction: Direction }
  | { type: 'translate'; direction: Direction; text: string; install: boolean };

export interface ModelState {
  status: ModelStatus;
  progress?: number;
  detail?: string;
  recovery?: 'verify' | 'resume' | 'repair';
}

export interface ModelEvent extends ModelState {
  output?: string;
}

export function describeFailure(error: unknown, downloading = false) {
  const message = error instanceof Error ? error.message : String(error);
  if (/quota|disk full/i.test(message)) return 'Browser storage is full. Free up space and retry.';
  if (/out of memory|allocat|memory access|array buffer/i.test(message)) {
    return 'Not enough memory for this model. Close other tabs or try a device with more memory.';
  }
  if (/failed to fetch|load failed|networkerror/i.test(message)) {
    return downloading
      ? 'Download failed. Check your connection and access to Hugging Face, then retry.'
      : 'Could not load the translation runtime. Reconnect and reload the app.';
  }
  return message || 'The model failed to load. Try again or check browser storage.';
}
