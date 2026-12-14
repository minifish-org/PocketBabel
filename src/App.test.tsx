// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { PROVIDER_SETTINGS_STORAGE_KEY } from './lib/providerSettings';

describe('App settings', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    window.localStorage.clear();
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    });
  });

  function chooseEngine(value: 'device' | 'api') {
    fireEvent.change(screen.getByLabelText('Translation engine'), { target: { value } });
  }

  it('keeps the gear as the only configuration entry and only mounts the chosen engine', () => {
    render(<App shell={{ label: 'App saved for offline use' }} />);
    expect(screen.queryByLabelText('Translation engine')).not.toBeInTheDocument();
    expect(screen.queryByText('Manage')).not.toBeInTheDocument();
    expect(document.querySelectorAll('.utilities button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText('Translation engine')).toHaveValue('device');
    expect(dialog.getByRole('region', { name: 'Offline models' })).toBeInTheDocument();
    expect(dialog.queryByLabelText('API Key')).not.toBeInTheDocument();
    expect(dialog.queryByLabelText('API settings')).not.toBeInTheDocument();

    chooseEngine('api');
    expect(dialog.queryByLabelText('Offline models')).not.toBeInTheDocument();
    expect(dialog.queryByText('App saved for offline use')).not.toBeInTheDocument();
    expect(dialog.getByLabelText('API Key')).toHaveAttribute('type', 'password');
    fireEvent.change(dialog.getByLabelText('Model'), { target: { value: 'private-model' } });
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
    fireEvent.change(screen.getByLabelText('Model'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('API Key'), { target: { value: 'new-draft' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show API key' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByRole('alert')).toHaveTextContent('both model names');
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
    fireEvent.change(screen.getByLabelText('Theme'), { target: { value: 'dark' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(document.querySelector('.app')).not.toHaveClass('dark');
    fireEvent.click(gear);
    expect(screen.getByLabelText('Theme')).toHaveValue('light');
    fireEvent.change(screen.getByLabelText('Theme'), { target: { value: 'dark' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reload to update' }));
    expect(update).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(document.querySelector('.app')).toHaveClass('dark');
    expect(localStorage.getItem('pocketbabel.theme')).toBe('dark');
  });

  it('shows the default TTS model next to the API model settings', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    chooseEngine('api');

    expect(screen.getByLabelText('TTS Model')).toHaveValue('local/tts');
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
    expect(screen.getByLabelText('Source language')).toHaveValue('en-zh');
    fireEvent.click(screen.getByRole('button', { name: 'Swap direction' }));
    expect(screen.getByLabelText('Chinese source text')).toHaveValue(text);
    expect(screen.getByLabelText('Target language')).toHaveDisplayValue('English');
    fireEvent.change(screen.getByLabelText('Source language'), { target: { value: 'en-zh' } });
    expect(screen.getByLabelText('English source text')).toHaveValue(text);
  });

  it('requires explicit API selection and never sends an on-device draft automatically', () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    window.localStorage.setItem(
      PROVIDER_SETTINGS_STORAGE_KEY,
      JSON.stringify({ apiKey: 'test-key' }),
    );
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try example' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Web Workers');
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByLabelText('Translation engine')).toHaveValue('device');
    expect(screen.queryByLabelText('API Key')).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  function openApi() {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    chooseEngine('api');
    fireEvent.change(screen.getByLabelText('API Key'), { target: { value: 'session-only' } });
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
    fireEvent.click(screen.getByRole('button', { name: 'Swap direction' }));
    expect(screen.getByLabelText('Chinese source text')).toHaveValue('你好');
    expect(screen.getByLabelText('English translation')).toHaveValue('Hello');
    fireEvent.change(source, { target: { value: '再见' } });
    expect(screen.getByLabelText('English translation')).toHaveValue('');
  });

  it('shows a single native language label while translating and unlocks both directions on completion', async () => {
    let finish!: (response: Response) => void;
    vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const source = openApi();
    fireEvent.change(source, { target: { value: 'Hello' } });
    fireEvent.keyDown(source, { key: 'Enter', ctrlKey: true });
    const selects = screen.getAllByRole('combobox');
    expect(selects).toHaveLength(2);
    for (const select of selects) {
      expect(select).toBeDisabled();
      expect(select.parentElement?.querySelectorAll('svg')).toHaveLength(1);
      expect(select.parentElement?.textContent).toBe(select.textContent);
    }
    expect(screen.getByRole('button', { name: 'Swap direction' })).toBeDisabled();
    await act(async () => finish(Response.json({ choices: [{ message: { content: '你好' } }] })));
    expect(screen.getByDisplayValue('你好')).toBeInTheDocument();
    for (const select of selects) expect(select).toBeEnabled();
  });

  it('aborts a stale request even if its response arrives after the user edits', async () => {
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
    expect(source).toHaveValue('Another sentence');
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
    fireEvent.change(screen.getByLabelText('Interface language'), { target: { value: 'zh' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(screen.getByLabelText('中文原文')).toHaveValue('你好');
    expect(screen.getByLabelText('英语译文')).toHaveValue('Hello');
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
    fireEvent.change(screen.getByLabelText('Speed'), { target: { value: '0.75' } });
    fireEvent.click(screen.getByLabelText('Loop sentence'));
    fireEvent.click(screen.getByRole('button', { name: 'Edit script' }));
    const editor = screen.getByLabelText('English shadowing text');
    expect(editor).toHaveValue(draft);
    expect(screen.queryByLabelText('Shadowing sentences')).not.toBeInTheDocument();
    fireEvent.change(editor, { target: { value: draft + ' Another line.' } });
    fireEvent.keyDown(editor, { key: 'Enter', ctrlKey: true });
    expect(screen.getByLabelText('Shadowing sentences').children).toHaveLength(3);
    expect(screen.getByLabelText('Speed')).toHaveValue('0.75');
    expect(screen.getByLabelText('Loop sentence')).toBeChecked();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('can start practicing English directly from translation and return to the source', () => {
    render(<App />);
    const text = 'Hello world. How are you?';
    fireEvent.change(screen.getByLabelText('English source text'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));
    expect(screen.queryByLabelText('English shadowing text')).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: '0.5×' })).toBeInTheDocument();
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
    fireEvent.change(screen.getByLabelText('Target language'), { target: { value: 'zh-en' } });
    fireEvent.change(source, { target: { value: '雨停了。我们出门了。' } });
    fireEvent.keyDown(source, { key: 'Enter', ctrlKey: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Practice' }));
    expect(screen.getByLabelText('Shadowing sentences').children).toHaveLength(2);
    expect(fetch).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Edit script' }));
    expect(screen.getByLabelText('English shadowing text')).toHaveValue(english);
  });
});
