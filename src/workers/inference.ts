import { env, pipeline } from '@huggingface/transformers';
import wasmURL from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url';
import loaderURL from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url';
import models from '../lib/models.json';
import { getDirectionDefinition, type Direction } from '../lib/translation';

// Fingerprint both runtime files so Workbox can precache them alongside the worker.
const wasm = env.backends.onnx.wasm;
if (!wasm) throw new Error('WebAssembly inference is unavailable in this browser.');
wasm.wasmPaths = {
  wasm: new URL(wasmURL, self.location.href).href,
  mjs: new URL(loaderURL, self.location.href).href,
};
wasm.numThreads = 1;
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.useBrowserCache = false;
env.useCustomCache = true;

export async function loadTranslator(direction: Direction, cache: Cache) {
  env.customCache = cache;
  const translator = await pipeline('translation', getDirectionDefinition(direction).model, {
    revision: models[direction].revision,
    dtype: 'int8',
    device: 'wasm',
    local_files_only: true,
    session_options: { graphOptimizationLevel: 'disabled' },
  });
  return async (text: string) => {
    const [result] = await translator(text);
    const first = Array.isArray(result) ? result[0] : result;
    return first?.translation_text?.trim() ?? '';
  };
}
