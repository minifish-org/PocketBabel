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
  save: (settings: Preferences, dark: boolean) => void;
  close: () => void;
  models: Models;
  online: boolean;
  shell: AppShell;
  dark: boolean;
  busy: boolean;
}

export function Settings({ settings, save, close, models, online, shell, dark, busy }: Props) {
  const { t, zh } = useLabels();
  const [locale, setLocale] = useState<Locale>(zh ? 'zh' : 'en');
  const [nextDark, setNextDark] = useState(dark);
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
    const next = { ...settings, engine, locale };
    if (engine === 'api') {
      next.rememberKey = rememberKey;
      next.provider = {
        baseUrl: provider.baseUrl.trim(),
        apiKey: provider.apiKey.trim(),
        model: provider.model.trim(),
        ttsModel: provider.ttsModel.trim(),
      };
      if (
        !/^https?:\/\//i.test(next.provider.baseUrl) ||
        !next.provider.model ||
        !next.provider.ttsModel
      ) {
        setError('Enter an HTTP or HTTPS base URL and both model names.');
        return;
      }
    }
    try {
      writePreferences(next);
      save(next, nextDark);
    } catch {
      setError('Settings could not be saved. Allow site storage and try again.');
    }
  }

  return (
    <Dialog title={t('Settings')} close={close}>
      <form onSubmit={submit}>
        <label className="preference">
          {t('Interface language')}
          <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
            <option value="en">English</option>
            <option value="zh">简体中文</option>
          </select>
        </label>
        <label className="preference">
          {t('Theme')}
          <select
            value={nextDark ? 'dark' : 'light'}
            onChange={(event) => setNextDark(event.target.value === 'dark')}
          >
            <option value="light">{t('Light')}</option>
            <option value="dark">{t('Dark')}</option>
          </select>
        </label>
        <label className="preference">
          {t('Translation engine')}
          <select
            value={engine}
            onChange={(event) => {
              setEngine(event.target.value === 'api' ? 'api' : 'device');
              setVisible(false);
              setError('');
            }}
          >
            <option value="device">{t('On-device')}</option>
            <option value="api">API</option>
          </select>
        </label>
        {engine === 'device' ? (
          <section className="offline-settings" aria-label={t('Offline models')}>
            <h3>{t('Offline models')}</h3>
            <p className="hint">{t('Each direction downloads once from Hugging Face.')}</p>
            {DIRECTIONS.map((direction) => (
              <ModelRow key={direction} direction={direction} models={models} online={online} />
            ))}
          </section>
        ) : (
          <section className="provider" aria-label={t('API settings')}>
            <p className="hint">
              {t('Translation, audio and word lookups send text to this endpoint.')}
            </p>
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
          </section>
        )}
        {(engine === 'device' || shell.update) && (
          <div className="shell-status">
            <Icon name={shell.error ? 'alert' : 'device'} size={17} />
            {t(shell.label)}
            {shell.update && (
              <button type="button" className="text-button" onClick={shell.update} disabled={busy}>
                {t('Reload to update')}
              </button>
            )}
          </div>
        )}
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
