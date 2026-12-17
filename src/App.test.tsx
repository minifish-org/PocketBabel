// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { TranslationField } from './components/TranslationField';
import { PROVIDER_SETTINGS_STORAGE_KEY } from './lib/providerSettings';
import * as wave from './lib/translationWave';

describe('App settings', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.head.querySelector('#popover-test')?.remove();
    Reflect.deleteProperty(Element.prototype, 'getAnimations');
  });

  beforeEach(() => {
    window.localStorage.clear();
    // jsdom has neither a graphics context nor a popover top layer. Exercise
    // the kit's CSS path and expose open popovers to accessibility queries.
    Element.prototype.getAnimations = () => [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const styles = document.createElement('style');
    styles.id = 'popover-test';
    styles.textContent = '[popover][data-open] { display: block; }';
    document.head.append(styles);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  });

  function chooseEngine(value: 'device' | 'api') {
    const group = screen.getByRole('radiogroup', { name: 'Translation engine' });
    fireEvent.click(
      within(group).getByRole('radio', { name: value === 'api' ? 'API' : 'On-device' }),
    );
  }

  function chooseOption(name: string, option: string) {
    fireEvent.click(screen.getByRole('combobox', { name }));
    fireEvent.click(screen.getByRole('option', { name: option }));
  }

  it('keeps the gear as the only configuration entry and only mounts the chosen engine', () => {
    render(<App shell={{ label: 'App saved for offline use' }} />);
    expect(screen.queryByLabelText('Translation engine')).not.toBeInTheDocument();
    expect(screen.queryByText('Manage')).not.toBeInTheDocument();
    expect(document.querySelectorAll('.utilities button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('radio', { name: 'On-device' })).toBeChecked();
    expect(dialog.getByRole('region', { name: 'Offline models' })).toBeInTheDocument();
    expect(dialog.queryByLabelText('API Key')).not.toBeInTheDocument();
    expect(dialog.queryByLabelText('API settings')).not.toBeInTheDocument();

    chooseEngine('api');
    expect(dialog.queryByLabelText('Offline models')).not.toBeInTheDocument();
    expect(dialog.queryByText('App saved for offline use')).not.toBeInTheDocument();
    expect(dialog.getByLabelText('API Key')).toHaveAttribute('type', 'password');
    fireEvent.input(dialog.getByLabelText('Model'), { target: { value: 'private-model' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Save settings' }));
    expect(
      screen.queryByText(/private-model|localhost|API settings|Web Workers/),
    ).not.toBeInTheDocument();
    expect(document.querySelector('.model-row')).toBeNull();
  });

  it('ignores invalid hidden fields and preserves the previously saved API configuration', () => {
    localStorage.setItem(
      PROVIDER_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        engine: 'api',
        baseUrl: 'https://example.invalid/v1',
        model: 'saved/model',
        apiKey: 'saved-key',
      }),
    );
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.input(screen.getByLabelText('Model'), { target: { value: '' } });
    fireEvent.input(screen.getByLabelText('API Key'), { target: { value: 'new-draft' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show API key' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByRole('alert')).toHaveTextContent('both model names');
    expect(screen.getByLabelText('Model')).toHaveFocus();
    expect(screen.getByLabelText('Model')).toHaveAttribute('aria-invalid', 'true');
    chooseEngine('device');
    expect(screen.queryByText(/both model names/)).not.toBeInTheDocument();
    chooseEngine('api');
    expect(screen.getByLabelText('API Key')).toHaveValue('new-draft');
    expect(screen.getByLabelText('API Key')).toHaveAttribute('type', 'password');
    chooseEngine('device');
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(PROVIDER_SETTINGS_STORAGE_KEY)!)).toMatchObject({
      engine: 'device',
      baseUrl: 'https://example.invalid/v1',
      model: 'saved/model',
      apiKey: 'saved-key',
    });
  });

  it('only applies theme changes on save and keeps the app update accessible in API mode', () => {
    localStorage.setItem(PROVIDER_SETTINGS_STORAGE_KEY, JSON.stringify({ engine: 'api' }));
    const update = vi.fn();
    render(<App shell={{ label: 'App update available', update }} />);
    const gear = screen.getByRole('button', { name: 'Settings' });
    fireEvent.click(gear);
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(document.querySelector('.app')).not.toHaveClass('dark');
    fireEvent.click(gear);
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reload to update' }));
    expect(update).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(document.querySelector('.app')).toHaveClass('dark');
    expect(localStorage.getItem('pocketbabel.theme')).toBe('dark');
  });

  it('keeps API edits and the remember switch private until save, and forgets a saved key on opt-out', () => {
    render(<App />);
    const button = (name: string) => screen.getByRole('button', { name });
    const remember = () => screen.getByRole('switch', { name: /Remember key/ });
    const key = () => screen.getByLabelText('API Key');
    fireEvent.click(button('Settings'));
    chooseEngine('api');
    fireEvent.input(key(), { target: { value: 'test-key' } });
    fireEvent.click(button('Show API key'));
    expect(key()).toHaveAttribute('type', 'text');
    fireEvent.click(button('Hide API key'));
    expect(key()).toHaveAttribute('type', 'password');
    fireEvent.click(remember());
    expect(remember()).toBeChecked();
    fireEvent.click(button('Clear model'));
    expect(screen.getByLabelText('Model')).toHaveValue('');
    fireEvent.click(button('Cancel'));
    expect(localStorage.getItem(PROVIDER_SETTINGS_STORAGE_KEY)).toBeNull();

    fireEvent.click(button('Settings'));
    chooseEngine('api');
    expect(key()).toHaveValue('');
    expect(remember()).not.toBeChecked();
    expect(screen.getByLabelText('Model')).toHaveValue('standard/chat');
    fireEvent.input(key(), { target: { value: 'saved-key' } });
    fireEvent.click(remember());
    fireEvent.click(button('Save settings'));
    expect(JSON.parse(localStorage.getItem(PROVIDER_SETTINGS_STORAGE_KEY)!)).toMatchObject({
      apiKey: 'saved-key',
    });
    fireEvent.click(button('Settings'));
    fireEvent.click(remember());
    fireEvent.click(button('Save settings'));
    expect(JSON.parse(localStorage.getItem(PROVIDER_SETTINGS_STORAGE_KEY)!)).toMatchObject({
      apiKey: '',
    });
  });

  it('shows the default TTS model next to the API model settings', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    chooseEngine('api');

    expect(screen.getByLabelText('TTS Model')).toHaveValue('local/tts');
  });

  it('keeps invalid API fields in the dialog and focuses the first correction', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    chooseEngine('api');
    const url = screen.getByLabelText('OpenAI Base URL');
    const tts = screen.getByLabelText('TTS Model');
    const save = screen.getByRole('button', { name: 'Save settings' });
    fireEvent.input(url, { target: { value: 'https://' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear TTS model' }));
    fireEvent.click(save);
    expect(url).toHaveFocus();
    expect(url).toHaveAccessibleDescription(/HTTP or HTTPS/);
    fireEvent.input(url, { target: { value: 'https://example.invalid/v1' } });
    fireEvent.click(save);
    expect(tts).toHaveFocus();
    expect(tts).toHaveAttribute('aria-invalid', 'true');
    expect(localStorage.getItem(PROVIDER_SETTINGS_STORAGE_KEY)).toBeNull();
    fireEvent.input(tts, { target: { value: 'test/tts' } });
    expect(within(screen.getByRole('dialog')).queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(save);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not show the legacy browser built-in provider mode', () => {
    render(<App />);

    expect(screen.queryByText('Provider mode')).not.toBeInTheDocument();
    expect(screen.queryByText('Browser built-in')).not.toBeInTheDocument();
  });

  it('opens API settings even when saved settings used the old browser mode', () => {
    window.localStorage.setItem(
      PROVIDER_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        mode: 'browser',
        baseUrl: 'http://localhost:11434/v1',
        apiKey: 'secret',
        model: 'local/chat',
        ttsModel: 'local/tts-voice-design',
      }),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    chooseEngine('api');
    expect(screen.getByLabelText('OpenAI Base URL')).toHaveValue('http://localhost:11434/v1');
    expect(screen.getByLabelText('Model')).toHaveValue('local/chat');
    expect(screen.getByLabelText('TTS Model')).toHaveValue('local/tts-voice-design');
    expect(screen.queryByText('Browser built-in')).not.toBeInTheDocument();
  });

  it.each(['Hello', '你好', 'Hello 世界', ''])('never switches direction based on %j', (text) => {
    render(<App />);
    const field = screen.getByLabelText('English source text');
    fireEvent.change(field, { target: { value: text } });
    expect(screen.getByRole('combobox', { name: 'Source language' })).toHaveTextContent('English');
    fireEvent.click(screen.getByRole('button', { name: 'Swap direction' }));
    expect(screen.getByLabelText('Chinese source text')).toHaveValue(text);
    expect(screen.getByRole('combobox', { name: 'Target language' })).toHaveTextContent('English');
    chooseOption('Source language', 'English');
    expect(screen.getByLabelText('English source text')).toHaveValue(text);
  });

  it('keeps the empty source area free of shortcuts after clearing text', () => {
    render(<App />);
    const field = screen.getByLabelText('English source text');
    const shortcuts = () => screen.queryAllByRole('button', { name: /^(Paste|Try example)$/ });
    expect(shortcuts()).toHaveLength(0);
    fireEvent.change(field, { target: { value: 'Hello' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear text' }));
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
    expect(shortcuts()).toHaveLength(0);
  });

  it('requires explicit API selection and never sends an on-device draft automatically', () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    window.localStorage.setItem(
      PROVIDER_SETTINGS_STORAGE_KEY,
      JSON.stringify({ apiKey: 'test-key' }),
    );
    render(<App />);
    fireEvent.change(screen.getByLabelText('English source text'), {
      target: { value: 'A private draft' },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Web Workers');
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('radio', { name: 'On-device' })).toBeChecked();
    expect(screen.queryByLabelText('API Key')).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  function openApi() {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    chooseEngine('api');
    fireEvent.input(screen.getByLabelText('API Key'), { target: { value: 'session-only' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(localStorage.getItem(PROVIDER_SETTINGS_STORAGE_KEY)).not.toContain('session-only');
    return screen.getByLabelText('English source text');
  }

  it('rejects empty text and lets users swap a completed translation', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ choices: [{ message: { content: '你好' } }] }));
    const source = openApi();
    fireEvent.change(source, { target: { value: '  ' } });
    fireEvent.keyDown(source, { key: 'Enter', ctrlKey: true });
    expect(screen.getByRole('alert')).toHaveTextContent('Enter some text');
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.change(source, { target: { value: 'Hello' } });
    fireEvent.keyDown(source, { key: 'Enter', metaKey: true });
    expect(await screen.findByDisplayValue('你好')).toBeInTheDocument();
    expect(screen.getByText('Translation complete')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Swap direction' }));
    expect(screen.queryByText('Translation complete')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Chinese source text')).toHaveValue('你好');
    expect(screen.getByLabelText('English translation')).toHaveValue('Hello');
    fireEvent.change(source, { target: { value: '再见' } });
    expect(screen.getByLabelText('English translation')).toHaveValue('');
  });

  it('shows a single language label while translating and unlocks both directions on completion', async () => {
    let finish!: (response: Response) => void;
    vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const source = openApi();
    const output = screen.getByLabelText('Chinese translation');
    const animate = vi.fn();
    Object.defineProperty(output, 'animate', { value: animate });
    fireEvent.change(source, { target: { value: 'Hello' } });
    fireEvent.keyDown(source, { key: 'Enter', ctrlKey: true });
    expect(output).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Translating')).toHaveAttribute('role', 'status');
    const selects = screen.getAllByRole('combobox');
    expect(selects).toHaveLength(2);
    expect(selects.map((select) => select.textContent)).toEqual(['English', 'Chinese']);
    for (const select of selects) {
      expect(select).toBeDisabled();
      expect(select.querySelectorAll('svg')).toHaveLength(1);
      expect(select).toHaveAttribute('aria-expanded', 'false');
    }
    expect(screen.getByRole('button', { name: 'Swap direction' })).toBeDisabled();
    await act(async () => finish(Response.json({ choices: [{ message: { content: '你好' } }] })));
    expect(output).toHaveValue('你好');
    expect(output).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByText('Translation complete')).toHaveAttribute('role', 'status');
    expect(animate).not.toHaveBeenCalled(); // This profile prefers reduced motion.
    for (const select of selects) expect(select).toBeEnabled();
  });

  it('reveals each successful result once even for repeated text, and cancels on swap', async () => {
    const stop = vi.fn();
    const sweep = vi.spyOn(wave, 'playTranslationWave').mockReturnValue(stop);
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      Response.json({ choices: [{ message: { content: '你好' } }] }),
    );
    const source = openApi();
    const output = screen.getByLabelText('Chinese translation');
    const cancel = vi.fn();
    const animate = vi.fn(() => ({ cancel }));
    Object.defineProperty(output, 'animate', { value: animate });
    fireEvent.change(source, { target: { value: 'Hello' } });
    for (let attempt = 1; attempt <= 2; attempt++) {
      fireEvent.keyDown(source, { key: 'Enter', ctrlKey: true });
      expect(await screen.findByDisplayValue('你好')).toBe(output);
      expect(screen.getByRole('button', { name: 'Copy' })).toBeEnabled();
      expect(animate).toHaveBeenCalledTimes(attempt);
      expect(sweep).toHaveBeenCalledTimes(attempt);
      expect(sweep).toHaveBeenLastCalledWith(document.querySelector('.translate-action'));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Swap direction' }));
    expect(animate).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(sweep).toHaveBeenCalledTimes(2);
    expect(stop).toHaveBeenCalledTimes(2);
    expect(output).toHaveValue('Hello');
  });

  it('shows model progress in the output field without announcing unfinished text as complete', () => {
    const field = { label: 'Chinese translation', lang: 'zh' };
    const { rerender } = render(
      <TranslationField {...field} pending={{ status: 'downloading', progress: 42 }} />,
    );
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/Downloading model.*42%/);
    rerender(<TranslationField {...field} pending={{ status: 'loading' }} />);
    expect(status).toHaveTextContent(/^Loading model$/);
    rerender(<TranslationField {...field} pending={{ status: 'translating', detail: '2 / 3' }} />);
    expect(status).toHaveTextContent(/Translating.*2 \/ 3/);
    rerender(<TranslationField {...field} />);
    expect(status).toBeEmptyDOMElement();
    expect(screen.getByLabelText(field.label)).toHaveAttribute('aria-busy', 'false');
  });

  it('aborts a stale request even if its response arrives after the user edits', async () => {
    const sweep = vi.spyOn(wave, 'playTranslationWave');
    let finish!: (response: Response) => void;
    const fetch = vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const source = openApi();
    fireEvent.change(source, { target: { value: 'Hello' } });
    fireEvent.keyDown(source, { key: 'Enter', ctrlKey: true });
    fireEvent.change(source, { target: { value: 'Another sentence' } });
    expect(fetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(async () => finish(Response.json({ choices: [{ message: { content: '你好' } }] })));
    expect(screen.getByLabelText('Chinese translation')).toHaveValue('');
    expect(screen.queryByText('Translation complete')).not.toBeInTheDocument();
    expect(source).toHaveValue('Another sentence');
    expect(sweep).not.toHaveBeenCalled();
  });

  it('persists an interface language without changing text, direction or engine', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ choices: [{ message: { content: 'Hello' } }] }),
    );
    const source = openApi();
    fireEvent.click(screen.getByRole('button', { name: 'Swap direction' }));
    fireEvent.change(source, { target: { value: '你好' } });
    fireEvent.keyDown(source, { key: 'Enter', ctrlKey: true });
    await screen.findByDisplayValue('Hello');
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('radio', { name: '简体中文' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(screen.getByLabelText('中文原文')).toHaveValue('你好');
    expect(screen.getByLabelText('英语译文')).toHaveValue('Hello');
    expect(screen.getByRole('combobox', { name: '原文语言' })).toHaveTextContent('中文');
    expect(JSON.parse(localStorage.getItem(PROVIDER_SETTINGS_STORAGE_KEY)!)).toMatchObject({
      engine: 'api',
      locale: 'zh',
      apiKey: '',
    });
  });

  it('keeps translation and direct shadowing in separate modes', () => {
    render(<App />);
    const modeNavigation = screen.getByRole('navigation', { name: 'App mode' });

    expect(within(modeNavigation).getByRole('button', { name: 'Translate' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByLabelText('English shadowing text')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Shadowing' }));

    expect(screen.getByLabelText('English shadowing text')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hold to play' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('tablist', { name: 'Translation direction' }),
    ).not.toBeInTheDocument();
    expect(within(modeNavigation).getByRole('button', { name: 'Translate' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('replaces the script editor with practice and lets users revise the exact draft', () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Shadowing' }));
    const script = screen.getByLabelText('English shadowing text');
    const start = screen.getByRole('button', { name: 'Start shadowing' });
    expect(screen.queryByLabelText('Shadowing sentences')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Speed')).not.toBeInTheDocument();
    expect(start).toBeDisabled();
    fireEvent.change(script, { target: { value: '   ' } });
    expect(start).toBeDisabled();
    const draft = '  Hello world.\n\nHow are you?  ';
    fireEvent.change(script, { target: { value: draft } });
    fireEvent.click(start);
    expect(screen.queryByLabelText('English shadowing text')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Shadowing sentences').children).toHaveLength(2);
    expect(screen.queryByText('API settings')).not.toBeInTheDocument();
    chooseOption('Speed', '0.75×');
    fireEvent.click(screen.getByRole('switch', { name: 'Loop sentence' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit script' }));
    const editor = screen.getByLabelText('English shadowing text');
    expect(editor).toHaveValue(draft);
    expect(screen.queryByLabelText('Shadowing sentences')).not.toBeInTheDocument();
    fireEvent.change(editor, { target: { value: draft + ' Another line.' } });
    fireEvent.keyDown(editor, { key: 'Enter', ctrlKey: true });
    expect(screen.getByLabelText('Shadowing sentences').children).toHaveLength(3);
    expect(screen.getByRole('combobox', { name: 'Speed' })).toHaveTextContent('0.75×');
    expect(screen.getByRole('switch', { name: 'Loop sentence' })).toBeChecked();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('can start practicing English directly from translation and return to the source', () => {
    render(<App />);
    const text = 'Hello world. How are you?';
    fireEvent.change(screen.getByLabelText('English source text'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    expect(screen.queryByLabelText('English shadowing text')).not.toBeInTheDocument();
    chooseOption('Speed', '0.5×');
    expect(screen.getByRole('combobox', { name: 'Speed' })).toHaveTextContent('0.5×');
    expect(screen.getByLabelText('Shadowing sentences').children).toHaveLength(2);
    const nav = within(screen.getByRole('navigation'));
    fireEvent.click(nav.getByRole('button', { name: 'Translate' }));
    expect(screen.getByLabelText('English source text')).toHaveValue(text);
    fireEvent.click(nav.getByRole('button', { name: 'Shadowing' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit script' }));
    expect(screen.getByLabelText('English shadowing text')).toHaveValue(text);
  });

  it('opens the translated English in practice without sending a second request', async () => {
    const english = 'It stopped raining. We went outside.';
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ choices: [{ message: { content: english } }] }));
    const source = openApi();
    chooseOption('Target language', 'English');
    fireEvent.change(source, { target: { value: '雨停了。我们出门了。' } });
    fireEvent.keyDown(source, { key: 'Enter', ctrlKey: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Practice' }));
    expect(screen.getByLabelText('Shadowing sentences').children).toHaveLength(2);
    expect(fetch).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Edit script' }));
    expect(screen.getByLabelText('English shadowing text')).toHaveValue(english);
  });
});
