import { useEffect, useState } from 'react';
import './App.css';
import { GlassButton, ModeLens } from './components/Glass';
import { Icon } from './components/Icon';
import { ModelRow } from './components/ModelRow';
import { Settings } from './components/Settings';
import { Shadowing } from './components/Shadowing';
import { Translator } from './components/Translator';
import { useModels } from './hooks/useModels';
import type { AppShell } from './lib/appShell';
import { defaultLocale, LocaleContext, useLabels } from './lib/labels';
import {
  DEFAULT_PROVIDER_SETTINGS,
  readPreferences,
  type Preferences,
} from './lib/providerSettings';
import { getConnectivityLabel } from './lib/runtime';

function loadPreferences(): { settings: Preferences; error?: string } {
  try {
    return { settings: readPreferences() };
  } catch {
    return {
      settings: { engine: 'device', provider: DEFAULT_PROVIDER_SETTINGS, rememberKey: false },
      error:
        'Could not read saved preferences. Check browser storage and save your settings again.',
    };
  }
}

export default function App({
  shell = { label: 'Checking offline reloads…' },
}: {
  shell?: AppShell;
}) {
  const [preferences, setPreferences] = useState(loadPreferences);
  const locale = preferences.settings.locale ?? defaultLocale();
  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  }, [locale]);
  return (
    <LocaleContext.Provider value={locale}>
      <Workspace
        preferences={preferences}
        save={(settings) => setPreferences({ settings })}
        shell={shell}
      />
    </LocaleContext.Provider>
  );
}

function Workspace({
  preferences,
  save,
  shell,
}: {
  preferences: ReturnType<typeof loadPreferences>;
  save: (settings: Preferences) => void;
  shell: AppShell;
}) {
  const { t, zh } = useLabels();
  const { settings } = preferences;
  const [online, setOnline] = useState(navigator.onLine);
  const [dark, setDark] = useState(() => {
    try {
      const theme = localStorage.getItem('pocketbabel.theme');
      return theme
        ? theme === 'dark'
        : !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });
  const [themeError, setThemeError] = useState('');
  const [shadowing, setShadowing] = useState(false);
  const [script, setScript] = useState('');
  const [practicing, setPracticing] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [apiBusy, setApiBusy] = useState(false);
  const models = useModels();
  const busy = apiBusy || (settings.engine === 'device' && !!models.active);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  function changeTheme(nextDark: boolean) {
    setDark(nextDark);
    try {
      localStorage.setItem('pocketbabel.theme', nextDark ? 'dark' : 'light');
      setThemeError('');
    } catch {
      setThemeError('Could not save your theme. It will apply only to this tab.');
    }
  }

  return (
    <div className={dark ? 'app dark' : 'app'} data-theme={dark ? 'dark' : 'light'}>
      <div className="landscape" aria-hidden="true" />
      <header className="app-header" data-glass-skip="">
        <div className="header-inner">
          <div className="brand">
            <img src="/favicon.svg" alt="" width="38" height="38" />
            PocketBabel
          </div>
          <nav aria-label={t('App mode')} data-glass-host="">
            {/* Reset any in-flight lens when label widths or colors change. */}
            <ModeLens key={`${zh}-${dark}`} shadowing={shadowing} />
            <button
              data-glass-option=""
              aria-current={!shadowing ? 'page' : undefined}
              onClick={() => setShadowing(false)}
            >
              {!shadowing && <span aria-hidden="true" data-glass-highlight="" />}
              <Icon name="translate" />
              {t('Translate')}
            </button>
            <button
              data-glass-option=""
              aria-current={shadowing ? 'page' : undefined}
              onClick={() => setShadowing(true)}
              disabled={busy}
            >
              {shadowing && <span aria-hidden="true" data-glass-highlight="" />}
              <Icon name="audio" />
              {t('Shadowing')}
            </button>
          </nav>
          <div className="utilities">
            {!online && (
              <span className="connection" role="status">
                {t(getConnectivityLabel(online))}
              </span>
            )}
            <GlassButton
              className={shell.update ? 'icon-button has-update' : 'icon-button'}
              onClick={() => setShowSettings(true)}
              title={t(shell.update ? shell.label : 'Settings')}
              aria-label={t('Settings')}
              aria-haspopup="dialog"
            >
              <Icon name="settings" size={21} />
              {shell.update && (
                <span className="sr-only" role="status">
                  {t(shell.label)}
                </span>
              )}
            </GlassButton>
          </div>
        </div>
      </header>
      <main data-glass-skip="">
        <h1 className="sr-only">{t(shadowing ? 'Shadowing' : 'Text translation')}</h1>
        {preferences.error && (
          <p className="error" role="alert">
            {t(preferences.error)}
          </p>
        )}
        {themeError && (
          <p className="error" role="alert">
            {t(themeError)}
          </p>
        )}
        {shell.error && (
          <p className="error" role="alert">
            {t(shell.label)}
          </p>
        )}
        <Translator
          hidden={shadowing}
          settings={settings}
          models={models}
          online={online}
          apiBusy={apiBusy}
          setApiBusy={setApiBusy}
          practice={(text) => {
            setScript(text);
            setPracticing(true);
            setShadowing(true);
          }}
        />
        {shadowing && (
          <Shadowing
            text={script}
            edit={setScript}
            practicing={practicing}
            setPracticing={setPracticing}
            provider={settings.provider}
          />
        )}
        {settings.engine === 'device' && shadowing && models.background && (
          <ModelRow models={models} direction={models.background} online={online} compact />
        )}
      </main>
      {showSettings && (
        <Settings
          settings={settings}
          close={() => setShowSettings(false)}
          models={models}
          dark={dark}
          save={(next, nextDark) => {
            save(next);
            if (nextDark !== dark) changeTheme(nextDark);
            setShowSettings(false);
          }}
          online={online}
          shell={shell}
          busy={apiBusy || !!models.active}
        />
      )}
    </div>
  );
}
