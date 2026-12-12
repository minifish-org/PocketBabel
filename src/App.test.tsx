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

  it('shows the default TTS model next to the API model settings', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByText('API settings'));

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
    fireEvent.click(screen.getByText('API settings'));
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
    expect(screen.getByRole('button', { name: 'Translation engine' })).toHaveTextContent(
      'On-device',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Web Workers');
    expect(fetch).not.toHaveBeenCalled();
  });

  function openApi() {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'API' }));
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

  it('can send English from translation into the shadowing workspace', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText('English source text'), {
      target: { value: 'Hello world. How are you?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Practice' }));

    expect(screen.getByLabelText('English shadowing text')).toHaveValue(
      'Hello world. How are you?',
    );
    expect(screen.getByRole('option', { name: '0.5×' })).toBeInTheDocument();
    expect(screen.getByLabelText('Shadowing sentences').children).toHaveLength(2);
  });
});
