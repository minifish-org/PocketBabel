import { registerSW } from 'virtual:pwa-register';

export interface AppShell {
  label: string;
  error?: boolean;
  update?: () => void;
}

// A registered worker may outlive its precache if the browser evicts site data.
async function hasAppFiles(scope: string) {
  const name = (await caches.keys()).find(
    (key) => key.startsWith('workbox-precache-') && key.endsWith(scope),
  );
  if (!name) return false;
  const requests = await (await caches.open(name)).keys();
  const paths = requests.map((request) => new URL(request.url).pathname);
  const required = [
    /\/index\.html$/,
    /\/index-[^/]+\.js$/,
    /\/index-[^/]+\.css$/,
    /\/liquid-glass-[^/]+\.js$/,
    /\/translator\.worker-[^/]+\.js$/,
    /\/inference-[^/]+\.js$/,
    /\/ort-wasm-[^/]+\.wasm$/,
    /\/ort-wasm-[^/]+\.mjs$/,
  ];
  return required.every((pattern) => paths.some((path) => pattern.test(path)));
}

export function startAppShell(report: (state: AppShell) => void) {
  if (import.meta.env.DEV) {
    report({ label: 'Preview the production build to enable offline reloads.' });
    return;
  }
  if (!('serviceWorker' in navigator)) {
    report({
      error: true,
      label: 'Offline reloads require service workers and HTTPS or localhost.',
    });
    return;
  }
  let pendingUpdate = false;
  const timeout = window.setTimeout(failed, 90_000);
  function failed() {
    window.clearTimeout(timeout);
    report({ error: true, label: 'App download failed. Reconnect and reload to try again.' });
  }

  const update = registerSW({
    immediate: true,
    onRegisteredSW(_, registration) {
      if (!registration) return failed();
      const installing = registration.installing;
      installing?.addEventListener('statechange', () => {
        if (installing.state === 'redundant') failed();
      });
      void navigator.serviceWorker.ready
        .then(async (active) => {
          const stored = await hasAppFiles(active.scope);
          if (pendingUpdate) return;
          window.clearTimeout(timeout);
          if (!stored) return failed();
          report({ label: 'App saved for offline use' });
        })
        .catch(failed);
    },
    onNeedRefresh() {
      window.clearTimeout(timeout);
      pendingUpdate = true;
      report({ label: 'App update available', update: () => void update() });
    },
    onRegisterError() {
      window.clearTimeout(timeout);
      report({
        error: true,
        label: 'Could not enable offline reloads. Check site permissions and reload.',
      });
    },
  });
}
