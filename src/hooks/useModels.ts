import { useEffect, useRef, useState } from 'react';
import { ModelClient } from '../lib/modelClient';
import { describeFailure, type ModelJob, type ModelState } from '../lib/modelJobs';
import { getRuntimeSupport } from '../lib/runtime';
import { DIRECTIONS, type Direction } from '../lib/translation';

type States = Record<Direction, ModelState>;
const initial: States = { 'en-zh': { status: 'checking' }, 'zh-en': { status: 'checking' } };

export function useModels() {
  const [states, setStates] = useState(initial);
  const [active, setActive] = useState<ModelJob | null>(null);
  const [lastManaged, setLastManaged] = useState<Direction | null>(null);
  const [supported] = useState(() => getRuntimeSupport());
  const [client] = useState(() => new ModelClient());
  const channel = useRef<BroadcastChannel | null>(null);
  const running = useRef(false);
  const mounted = useRef(false);

  function update(direction: Direction, state: ModelState) {
    if (mounted.current) setStates((current) => ({ ...current, [direction]: state }));
  }

  async function run(job: ModelJob) {
    if (running.current || !supported.supported) return;
    running.current = true;
    const { direction, type } = job;
    const installing = type === 'download' || (type === 'translate' && job.install);
    if (type !== 'translate') setLastManaged(direction);
    let verified = false;
    setActive(job);
    update(direction, {
      status: type === 'clear' ? 'clearing' : installing ? 'downloading' : 'checking',
    });
    try {
      const { output, ...state } = await client.run(job, (next) => {
        if (next.status === 'translating') verified = true;
        update(direction, next);
      });
      update(direction, state);
      if ((state.status === 'error' && state.recovery !== 'resume') || type === 'clear') {
        client.stop();
      }
      if (installing || type === 'clear') channel.current?.postMessage(direction);
      return output;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        update(
          direction,
          verified
            ? { status: 'ready' }
            : installing
              ? {
                  status: 'error',
                  recovery: 'resume',
                  detail: 'Download stopped. Resume to finish verifying the model.',
                }
              : states[direction],
        );
      } else {
        update(direction, { status: 'error', detail: describeFailure(error) });
      }
    } finally {
      running.current = false;
      if (mounted.current) setActive(null);
    }
  }

  useEffect(() => {
    mounted.current = true;
    if (!supported.supported) {
      const state: ModelState = {
        status: 'error',
        detail: `This browser lacks ${supported.missing.join(', ')}. Use a supported browser over HTTPS or localhost.`,
      };
      setStates({ 'en-zh': state, 'zh-en': state });
      return;
    }
    const inspector = new ModelClient();
    let disposed = false;
    let inspecting = false;
    let pending = false;
    async function check() {
      if (inspecting) {
        pending = true;
        return;
      }
      if (running.current) return;
      inspecting = true;
      setStates(initial);
      try {
        for (const direction of DIRECTIONS) {
          const result = await inspector.run({ type: 'inspect', direction }, () => {});
          if (disposed) return;
          update(direction, result);
        }
      } catch (error) {
        if (!disposed) {
          const state: ModelState = { status: 'error', detail: describeFailure(error) };
          setStates({ 'en-zh': state, 'zh-en': state });
        }
      } finally {
        inspector.stop();
        inspecting = false;
        if (pending && !disposed) {
          pending = false;
          void check();
        }
      }
    }
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('pocketbabel-models');
      channel.current.onmessage = () => void check();
    }
    const onVisible = () => {
      if (!document.hidden) void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    void check();
    return () => {
      disposed = true;
      mounted.current = false;
      inspector.stop();
      client.stop();
      channel.current?.close();
      channel.current = null;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [client, supported]);

  const background =
    lastManaged && (active?.direction === lastManaged || states[lastManaged].status === 'error')
      ? lastManaged
      : null;
  return {
    states,
    active,
    background,
    run,
    cancel: () => client.cancel(),
    supported: supported.supported,
  };
}

export type Models = ReturnType<typeof useModels>;
