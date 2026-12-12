import { useEffect, useState } from 'react';
import './App.css';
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
  const { t } = useLabels();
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
  const [showSettings, setShowSettings] = useState(false);
  const [apiBusy, setApiBusy] = useState(false);
  const models = useModels();
  const busy = apiBusy || !!models.active;
  const configure = () => setShowSettings(true);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  function changeTheme() {
    setDark(!dark);
    try {
      localStorage.setItem('pocketbabel.theme', dark ? 'light' : 'dark');
      setThemeError('');
    } catch {
      setThemeError('Could not save your theme. It will apply only to this tab.');
    }
  }

  const themeLabel = t(dark ? 'Use light theme' : 'Use dark theme');
  return (
    <div className={dark ? 'app dark' : 'app'}>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <img src="/favicon.svg" alt="" width="38" height="38" />
            PocketBabel
          </div>
          <nav aria-label={t('App mode')}>
            <button
              aria-current={!shadowing ? 'page' : undefined}
              onClick={() => setShadowing(false)}
            >
              <Icon name="translate" />
              {t('Translate')}
            </button>
            <button
              aria-current={shadowing ? 'page' : undefined}
              onClick={() => setShadowing(true)}
              disabled={busy}
            >
              <Icon name="audio" />
              {t('Shadowing')}
            </button>
          </nav>
          <div className="utilities">
            <span className={online ? 'connection' : 'connection offline'} role="status">
              {t(getConnectivityLabel(online))}
            </span>
            <button
              className="icon-button"
              onClick={changeTheme}
              title={themeLabel}
              aria-label={themeLabel}
            >
              <Icon name={dark ? 'sun' : 'moon'} />
            </button>
            <button
              className="icon-button"
              onClick={configure}
              title={t('Settings')}
              aria-label={t('Settings')}
            >
              <Icon name="settings" size={21} />
            </button>
          </div>
        </div>
      </header>
      <main>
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
        {shell.update && (
          <button className="secondary" onClick={configure}>
            {t(shell.label)} · {t('Settings')}
          </button>
        )}
        <Translator
          hidden={shadowing}
          settings={settings}
          models={models}
          online={online}
          configure={configure}
          apiBusy={apiBusy}
          setApiBusy={setApiBusy}
          practice={(text) => {
            setScript(text);
            setShadowing(true);
          }}
        />
        {shadowing && (
          <Shadowing
            text={script}
            edit={setScript}
            provider={settings.provider}
            configure={configure}
          />
        )}
        {shadowing && models.background && (
          <ModelRow
            models={models}
            direction={models.background}
            online={online}
            manage={configure}
          />
        )}
      </main>
      {showSettings && (
        <Settings
          settings={settings}
          close={() => setShowSettings(false)}
          models={models}
          save={(next) => {
            save(next);
            setShowSettings(false);
          }}
          online={online}
          shadowing={shadowing}
          shell={shell}
          busy={busy}
        />
      )}
    </div>
  );
}
