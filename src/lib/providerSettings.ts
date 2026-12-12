import { defaultLocale, type Locale } from './labels';

export interface ProviderSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
  ttsModel: string;
}

const LEGACY_DEFAULT_BASE_URLS = ['http://100.100.89.60:11435', 'http://100.100.89.60:11435/v1'];

export const DEFAULT_PROVIDER_SETTINGS: ProviderSettings = {
  baseUrl: 'http://localhost:11435',
  apiKey: '',
  model: 'standard/chat',
  ttsModel: 'local/tts',
};

export const PROVIDER_SETTINGS_STORAGE_KEY = 'pocketbabel.providerSettings';

export interface Preferences {
  locale?: Locale;
  engine: 'device' | 'api';
  provider: ProviderSettings;
  rememberKey: boolean;
}

export function normalizeProviderSettings(value: unknown): ProviderSettings {
  if (!value || typeof value !== 'object') {
    return DEFAULT_PROVIDER_SETTINGS;
  }

  const candidate = value as Partial<Record<keyof ProviderSettings, unknown>>;
  const savedBaseUrl = typeof candidate.baseUrl === 'string' ? candidate.baseUrl.trim() : '';
  const baseUrl =
    savedBaseUrl && !LEGACY_DEFAULT_BASE_URLS.includes(savedBaseUrl)
      ? savedBaseUrl
      : DEFAULT_PROVIDER_SETTINGS.baseUrl;

  return {
    baseUrl,
    apiKey:
      typeof candidate.apiKey === 'string' ? candidate.apiKey : DEFAULT_PROVIDER_SETTINGS.apiKey,
    model:
      typeof candidate.model === 'string' && candidate.model.trim()
        ? candidate.model.trim()
        : DEFAULT_PROVIDER_SETTINGS.model,
    ttsModel:
      typeof candidate.ttsModel === 'string' && candidate.ttsModel.trim()
        ? candidate.ttsModel.trim()
        : DEFAULT_PROVIDER_SETTINGS.ttsModel,
  };
}

export function readPreferences(storage: Storage = window.localStorage): Preferences {
  const saved = JSON.parse(storage.getItem(PROVIDER_SETTINGS_STORAGE_KEY) || '{}');
  const provider = normalizeProviderSettings(saved);
  return {
    provider,
    locale: saved?.locale === 'zh' || saved?.locale === 'en' ? saved.locale : defaultLocale(),
    engine: saved?.engine === 'api' ? 'api' : 'device',
    rememberKey: !!provider.apiKey,
  };
}

export function writePreferences(
  { engine, provider, rememberKey, locale }: Preferences,
  storage: Storage = window.localStorage,
) {
  storage.setItem(
    PROVIDER_SETTINGS_STORAGE_KEY,
    JSON.stringify({
      ...normalizeProviderSettings(provider),
      apiKey: rememberKey ? provider.apiKey : '',
      engine,
      locale,
    }),
  );
}
