import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PROVIDER_SETTINGS,
  PROVIDER_SETTINGS_STORAGE_KEY,
  normalizeProviderSettings,
  readPreferences,
  writePreferences,
} from './providerSettings';

function createMemoryStorage(): Storage {
  const entries = new Map<string, string>();

  return {
    get length() {
      return entries.size;
    },
    clear: () => entries.clear(),
    getItem: (key) => entries.get(key) ?? null,
    key: (index) => Array.from(entries.keys())[index] ?? null,
    removeItem: (key) => entries.delete(key),
    setItem: (key, value) => entries.set(key, value),
  };
}

describe('provider settings', () => {
  it('keeps OpenAI-compatible endpoint defaults', () => {
    expect(DEFAULT_PROVIDER_SETTINGS).toEqual({
      baseUrl: 'http://localhost:11435',
      apiKey: '',
      model: 'standard/chat',
      ttsModel: 'local/tts',
    });
  });

  it('normalizes missing or invalid saved values', () => {
    expect(
      normalizeProviderSettings({
        mode: 'browser',
        baseUrl: '',
        apiKey: 123,
        model: 'custom/model',
        ttsModel: 'local/tts-quality',
      }),
    ).toEqual({
      ...DEFAULT_PROVIDER_SETTINGS,
      model: 'custom/model',
      ttsModel: 'local/tts-quality',
    });
  });

  it('migrates the old IP-based defaults to the generic example URL', () => {
    expect(
      normalizeProviderSettings({
        ...DEFAULT_PROVIDER_SETTINGS,
        baseUrl: 'http://100.100.89.60:11435/v1',
      }).baseUrl,
    ).toBe('http://localhost:11435');
    expect(
      normalizeProviderSettings({
        ...DEFAULT_PROVIDER_SETTINGS,
        baseUrl: 'http://100.100.89.60:11435',
      }).baseUrl,
    ).toBe('http://localhost:11435');
  });

  it('persists settings in localStorage-compatible storage', () => {
    const storage = createMemoryStorage();
    const settings = {
      baseUrl: 'http://localhost:11434/v1',
      apiKey: 'secret',
      model: 'local/chat',
      ttsModel: 'local/tts-voice-design',
    };

    writePreferences({ provider: settings, engine: 'api', rememberKey: true }, storage);

    expect(storage.getItem(PROVIDER_SETTINGS_STORAGE_KEY)).toContain('local/chat');
    expect(storage.getItem(PROVIDER_SETTINGS_STORAGE_KEY)).toContain('local/tts-voice-design');
    expect(readPreferences(storage).provider).toEqual(settings);
  });

  it('drops legacy provider mode values from saved settings', () => {
    expect(
      normalizeProviderSettings({
        mode: 'browser',
        baseUrl: 'http://localhost:11434/v1',
        apiKey: 'secret',
        model: 'local/chat',
        ttsModel: 'local/tts-voice-design',
      }),
    ).toEqual({
      baseUrl: 'http://localhost:11434/v1',
      apiKey: 'secret',
      model: 'local/chat',
      ttsModel: 'local/tts-voice-design',
    });
  });
});
