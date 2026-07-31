// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { PROVIDER_SETTINGS_STORAGE_KEY } from './lib/providerSettings';

describe('App settings', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    window.localStorage.clear();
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

    expect(screen.getByLabelText('OpenAI Base URL')).toHaveValue('http://localhost:11434/v1');
    expect(screen.getByLabelText('Model')).toHaveValue('local/chat');
    expect(screen.getByLabelText('TTS Model')).toHaveValue('local/tts-voice-design');
    expect(screen.queryByText('Browser built-in')).not.toBeInTheDocument();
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
    expect(screen.queryByRole('tablist', { name: 'Translation direction' })).not.toBeInTheDocument();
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
