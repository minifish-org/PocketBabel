export interface RuntimeSupport {
  supported: boolean;
  missing: string[];
}

interface RuntimeTarget {
  Worker?: typeof Worker;
  caches?: CacheStorage;
  crypto?: Pick<Crypto, 'subtle'>;
  WebAssembly?: typeof WebAssembly;
}

export function getRuntimeSupport(target: RuntimeTarget = window): RuntimeSupport {
  const missing: string[] = [];
  if (typeof target.Worker !== 'function') missing.push('Web Workers');
  if (!target.WebAssembly) missing.push('WebAssembly');
  try {
    if (!target.caches) missing.push('Cache Storage');
  } catch {
    missing.push('Cache Storage access');
  }
  if (!target.crypto?.subtle) missing.push('Web Crypto');
  return { supported: !missing.length, missing };
}

export function getConnectivityLabel(isOnline: boolean): string {
  return isOnline ? 'Online' : 'Offline';
}

export const OFFLINE_DOWNLOAD_ERROR =
  'This direction is not downloaded yet. Go online once to download the model before using it offline.';

export function getOfflineActionError(hasOfflineModel: boolean, isOnline: boolean): string {
  return hasOfflineModel || isOnline ? '' : OFFLINE_DOWNLOAD_ERROR;
}
