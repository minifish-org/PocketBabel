import { useState, type FormEvent } from 'react';
import type { Models } from '../hooks/useModels';
import type { AppShell } from '../lib/appShell';
import { useLabels, type Locale } from '../lib/labels';
import { writePreferences, type Preferences, type ProviderSettings } from '../lib/providerSettings';
import { DIRECTIONS } from '../lib/translation';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { ModelRow } from './ModelRow';

interface Props {
  settings: Preferences;
  save: (settings: Preferences) => void;
  close: () => void;
  models: Models;
  online: boolean;
  shell: AppShell;
  shadowing: boolean;
  busy: boolean;
}

export function Settings({ settings, save, close, models, online, shell, shadowing, busy }: Props) {
  const { t, zh } = useLabels();
  const [locale, setLocale] = useState<Locale>(zh ? 'zh' : 'en');
  const [engine, setEngine] = useState(settings.engine);
  const [provider, setProvider] = useState(settings.provider);
  const [rememberKey, setRememberKey] = useState(settings.rememberKey);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');

  function change(key: keyof ProviderSettings, value: string) {
    setProvider((current) => ({ ...current, [key]: value }));
    setError('');
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = {
      engine,
      rememberKey,
      locale,
      provider: {
        baseUrl: provider.baseUrl.trim(),
        apiKey: provider.apiKey.trim(),
        model: provider.model.trim(),
        ttsModel: provider.ttsModel.trim(),
      },
    };
    if (
      !/^https?:\/\//i.test(next.provider.baseUrl) ||
      !next.provider.model ||
      !next.provider.ttsModel
    ) {
      setError('Enter an HTTP or HTTPS base URL and both model names.');
      return;
    }
    try {
      writePreferences(next);
      save(next);
    } catch {
      setError('Settings could not be saved. Allow site storage and try again.');
    }
  }

  return (
    <Dialog title={t('Settings')} close={close}>
      <form onSubmit={submit}>
        <label className="locale">
          {t('Interface language')}
          <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
            <option value="en">English</option>
            <option value="zh">简体中文</option>
          </select>
        </label>
        <h3>{t('Translation engine')}</h3>
        <div className="engine-switch">
          <button
            type="button"
            aria-pressed={engine === 'device'}
            onClick={() => setEngine('device')}
          >
            <Icon name="device" />
            {t('On-device')}
          </button>
          <button type="button" aria-pressed={engine === 'api'} onClick={() => setEngine('api')}>
            <Icon name="cloud" />
            API
          </button>
        </div>
        <p className="hint">
          {t(
            engine === 'device'
              ? 'Translation runs in this browser. Models download from Hugging Face once per direction.'
              : 'Translation and audio requests send text to your OpenAI-compatible endpoint.',
          )}
        </p>
        <details open={engine === 'api' || shadowing} key={engine} className="provider">
          <summary>{t('API settings')}</summary>
          <p className="hint">{t('Shadowing uses this endpoint for playback and word lookups.')}</p>
          <label htmlFor="base-url">{t('OpenAI Base URL')}</label>
          <input
            id="base-url"
            type="url"
            value={provider.baseUrl}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => change('baseUrl', event.target.value)}
          />
          <label htmlFor="api-key">{t('API Key')}</label>
          <div className="api-key">
            <input
              id="api-key"
              type={visible ? 'text' : 'password'}
              value={provider.apiKey}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => change('apiKey', event.target.value)}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={t(visible ? 'Hide API key' : 'Show API key')}
              onClick={() => setVisible(!visible)}
            >
              <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
            </button>
          </div>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={rememberKey}
              onChange={(event) => setRememberKey(event.target.checked)}
            />
            {t('Remember key in this browser (unencrypted)')}
          </label>
          <div className="api-models">
            <label>
              {t('Model')}
              <input
                value={provider.model}
                spellCheck={false}
                onChange={(event) => change('model', event.target.value)}
              />
            </label>
            <label>
              {t('TTS Model')}
              <input
                value={provider.ttsModel}
                spellCheck={false}
                onChange={(event) => change('ttsModel', event.target.value)}
              />
            </label>
          </div>
        </details>
        <section className="offline-settings" aria-label={t('Offline models')}>
          <h3>{t('Offline models')}</h3>
          {DIRECTIONS.map((direction) => (
            <ModelRow key={direction} direction={direction} models={models} online={online} />
          ))}
          <div className="shell-status">
            <Icon name={shell.error ? 'alert' : 'device'} size={17} />
            {t(shell.label)}
            {shell.update && (
              <button type="button" className="text-button" onClick={shell.update} disabled={busy}>
                {t('Reload to update')}
              </button>
            )}
          </div>
        </section>
        {error && (
          <p className="error" role="alert">
            {t(error)}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="text-button" onClick={close}>
            {t('Cancel')}
          </button>
          <button className="primary" disabled={busy}>
            {t('Save settings')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
