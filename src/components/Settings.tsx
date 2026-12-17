import { useLayoutEffect, useState, type FormEvent } from 'react';
import type { Models } from '../hooks/useModels';
import type { AppShell } from '../lib/appShell';
import { useLabels, type Locale } from '../lib/labels';
import { writePreferences, type Preferences, type ProviderSettings } from '../lib/providerSettings';
import { DIRECTIONS } from '../lib/translation';
import { Switch } from '../vendor/liquid-glass/controls/Switch';
import { GlassInput, type GlassInputProps } from '../vendor/liquid-glass/glass-input';
import { GlassTabs, type GlassTabsProps } from '../vendor/liquid-glass/glass-tabs';
import { Dialog } from './Dialog';
import { GlassButton, SurfaceGlass } from './Glass';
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

const inputOptics = {
  shadow: 0.42,
  shadowOffset: 0.5,
  shadowSoftness: 1.15,
  outlineAlpha: 0.12,
};

function ProviderField({ label, ...props }: GlassInputProps & { id: string; label: string }) {
  return (
    <>
      <label htmlFor={props.id}>{label}</label>
      <GlassInput
        className="provider-field"
        optics={inputOptics}
        tint={0.88}
        autoComplete="off"
        spellCheck={false}
        aria-describedby={props['aria-invalid'] ? 'settings-error' : undefined}
        {...props}
      />
    </>
  );
}

function Preference<T extends string>(props: GlassTabsProps<T>) {
  return (
    <div className="preference">
      <span>{props['aria-label']}</span>
      <GlassTabs {...props} className="preference-track" highlightClassName="selection" />
    </div>
  );
}

export function Settings({ settings, save, close, models, online, shell, dark, busy }: Props) {
  const { t, zh } = useLabels();
  const [locale, setLocale] = useState<Locale>(zh ? 'zh' : 'en');
  const [nextDark, setNextDark] = useState(dark);
  const [engine, setEngine] = useState(settings.engine);
  const [provider, setProvider] = useState(settings.provider);
  const [rememberKey, setRememberKey] = useState(settings.rememberKey);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string }>();

  useLayoutEffect(() => {
    if (!error?.field) return;
    // The error and action bar take space away from the scrollable fields.
    const input = document.getElementById(error.field);
    input?.focus();
    input?.scrollIntoView?.({ block: 'nearest' });
  }, [error]);

  function change(key: keyof ProviderSettings, value: string) {
    setProvider((current) => ({ ...current, [key]: value }));
    setError(undefined);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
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
      const invalidUrl =
        !/^https?:\/\//i.test(next.provider.baseUrl) ||
        !!event.currentTarget.querySelector('#base-url:invalid');
      if (invalidUrl || !next.provider.model || !next.provider.ttsModel) {
        setError({
          field: invalidUrl ? 'base-url' : !next.provider.model ? 'model' : 'tts-model',
          message: 'Enter an HTTP or HTTPS base URL and both model names.',
        });
        return;
      }
    }
    try {
      writePreferences(next);
      save(next, nextDark);
    } catch {
      setError({ message: 'Settings could not be saved. Allow site storage and try again.' });
    }
  }

  return (
    <Dialog title={t('Settings')} close={close}>
      <form className="settings-form" onSubmit={submit} noValidate>
        <div className="settings-scroll" data-glass-scope="">
          <div className="preferences">
            <Preference<Locale>
              aria-label={t('Interface language')}
              value={locale}
              onValueChange={setLocale}
              options={[
                { value: 'en', label: 'English' },
                { value: 'zh', label: '简体中文' },
              ]}
            />
            <Preference
              aria-label={t('Theme')}
              value={nextDark ? 'dark' : 'light'}
              onValueChange={(next) => setNextDark(next === 'dark')}
              options={[
                { value: 'light', label: t('Light'), icon: <Icon name="sun" /> },
                { value: 'dark', label: t('Dark'), icon: <Icon name="moon" /> },
              ]}
            />
            <Preference<Preferences['engine']>
              aria-label={t('Translation engine')}
              value={engine}
              onValueChange={(next) => {
                setEngine(next);
                setVisible(false);
                setError(undefined);
              }}
              options={[
                { value: 'device', label: t('On-device'), icon: <Icon name="device" /> },
                { value: 'api', label: 'API', icon: <Icon name="cloud" /> },
              ]}
            />
          </div>
          {engine === 'device' ? (
            <section className="offline-settings" aria-label={t('Offline models')}>
              <h3>{t('Offline models')}</h3>
              <p className="hint">{t('Each direction downloads once from Hugging Face.')}</p>
              <div className="model-list" data-glass-host="">
                <SurfaceGlass />
                {DIRECTIONS.map((direction) => (
                  <ModelRow key={direction} direction={direction} models={models} online={online} />
                ))}
              </div>
            </section>
          ) : (
            <section className="provider" aria-label={t('API settings')}>
              <p className="hint">
                {t('Translation, audio and word lookups send text to this endpoint.')}
              </p>
              <ProviderField
                id="base-url"
                label={t('OpenAI Base URL')}
                type="url"
                aria-invalid={error?.field === 'base-url'}
                value={provider.baseUrl}
                clearLabel={t('Clear base URL')}
                onValueChange={(value) => change('baseUrl', value)}
              />
              <ProviderField
                id="api-key"
                label={t('API Key')}
                type={visible ? 'text' : 'password'}
                value={provider.apiKey}
                clearable={false}
                onValueChange={(value) => change('apiKey', value)}
                end={
                  <button
                    type="button"
                    className="reveal-key"
                    aria-label={t(visible ? 'Hide API key' : 'Show API key')}
                    onClick={() => setVisible(!visible)}
                  >
                    <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
                  </button>
                }
              />
              <div className="remember-key">
                <Switch
                  size="sm"
                  color="#235ae9"
                  checked={rememberKey}
                  onChange={setRememberKey}
                  label={t('Remember key in this browser (unencrypted)')}
                />
              </div>
              <div className="api-models">
                <div>
                  <ProviderField
                    id="model"
                    label={t('Model')}
                    aria-invalid={error?.field === 'model'}
                    value={provider.model}
                    clearLabel={t('Clear model')}
                    onValueChange={(value) => change('model', value)}
                  />
                </div>
                <div>
                  <ProviderField
                    id="tts-model"
                    label={t('TTS Model')}
                    aria-invalid={error?.field === 'tts-model'}
                    value={provider.ttsModel}
                    clearLabel={t('Clear TTS model')}
                    onValueChange={(value) => change('ttsModel', value)}
                  />
                </div>
              </div>
            </section>
          )}
          {(engine === 'device' || shell.update) && (
            <div className="shell-status">
              <Icon name={shell.error ? 'alert' : 'device'} size={17} />
              {t(shell.label)}
              {shell.update && (
                <GlassButton className="text-button" onClick={shell.update} disabled={busy}>
                  {t('Reload to update')}
                </GlassButton>
              )}
            </div>
          )}
        </div>
        {error && (
          <p className="error" id="settings-error" role="alert">
            {t(error.message)}
          </p>
        )}
        <div className="dialog-actions">
          <GlassButton className="secondary" onClick={close}>
            {t('Cancel')}
          </GlassButton>
          <GlassButton type="submit" material="tinted" className="primary" disabled={busy}>
            {t('Save settings')}
          </GlassButton>
        </div>
      </form>
    </Dialog>
  );
}
