import { useLabels } from '../lib/labels';
import { useEffect, useRef, useState } from 'react';
import type { Models } from '../hooks/useModels';
import { useSpeech } from '../hooks/useSpeech';
import { translateWithOpenAICompatibleApi } from '../lib/apiTranslation';
import type { Preferences } from '../lib/providerSettings';
import { getOfflineActionError, OFFLINE_DOWNLOAD_ERROR } from '../lib/runtime';
import { playTranslationWave } from '../lib/translationWave';
import {
  DEFAULT_DIRECTION,
  DIRECTIONS,
  getDirectionChangeTextState,
  getDirectionDefinition,
  swapDirection,
  type Direction,
} from '../lib/translation';
import { Dialog } from './Dialog';
import { GlassSelect } from '../vendor/liquid-glass/glass-select';
import { GlassButton, WorkspaceCard } from './Glass';
import { Icon } from './Icon';
import { ModelRow } from './ModelRow';
import { TranslationField, type TranslationResult } from './TranslationField';

interface Props {
  hidden: boolean;
  settings: Preferences;
  models: Models;
  online: boolean;
  apiBusy: boolean;
  setApiBusy: (busy: boolean) => void;
  practice: (text: string) => void;
}

function Language({
  target,
  direction,
  swap,
  disabled,
}: {
  target?: boolean;
  direction: Direction;
  swap: () => void;
  disabled: boolean;
}) {
  const { t } = useLabels();
  const property = target ? 'targetLabel' : 'sourceLabel';
  return (
    <GlassSelect
      className="language"
      label={<span className="sr-only">{t(target ? 'Target language' : 'Source language')}</span>}
      value={direction}
      disabled={disabled}
      tempo="quick"
      options={DIRECTIONS.map((option) => ({
        value: option,
        label: t(getDirectionDefinition(option)[property]),
      }))}
      onValueChange={(next) => {
        if (next && next !== direction) swap();
      }}
    />
  );
}

export function Translator({
  hidden,
  settings,
  models,
  online,
  practice,
  apiBusy,
  setApiBusy,
}: Props) {
  const { t, zh } = useLabels();
  const [direction, setDirection] = useState<Direction>(DEFAULT_DIRECTION);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<TranslationResult>();
  const output = result?.text ?? '';
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const source = useRef<HTMLTextAreaElement>(null);
  const translateButton = useRef<HTMLButtonElement>(null);
  const api = useRef<AbortController | null>(null);
  const revision = useRef(0);
  const speech = useSpeech(settings, direction, output);
  const local = settings.engine === 'device';
  const { sourceLabel, targetLabel } = getDirectionDefinition(direction);
  const translationLabel = zh ? t(targetLabel) + '译文' : `${targetLabel} translation`;
  const model = models.states[direction];
  const { status } = model;
  const pending = apiBusy
    ? { status: 'translating' as const }
    : local && models.active?.type === 'translate'
      ? model
      : undefined;
  const translating = !!pending;
  const busy = apiBusy || (local && !!models.active);
  const practiceText = direction === 'en-zh' ? input : output;

  useEffect(() => {
    if (result?.origin === 'translation' && translateButton.current) {
      return playTranslationWave(translateButton.current);
    }
  }, [result]);

  useEffect(() => {
    if (online || status === 'ready')
      setError((message) => (message === OFFLINE_DOWNLOAD_ERROR ? '' : message));
  }, [online, status]);

  useEffect(() => {
    if (hidden) speech.stop();
  }, [hidden]);

  useEffect(() => {
    setError('');
    setResult(undefined);
    setCopied(false);
  }, [
    settings.engine,
    settings.provider.baseUrl,
    settings.provider.model,
    settings.provider.apiKey,
  ]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function edit(text: string) {
    revision.current++;
    setInput(text);
    setError('');
    setResult(undefined);
    setCopied(false);
  }

  function swap() {
    if (busy) return;
    const next = getDirectionChangeTextState(input, output);
    setDirection(swapDirection(direction));
    edit(next.sourceText);
    setResult({ text: next.translatedText, origin: 'swap' });
  }

  function cancel() {
    revision.current++;
    api.current?.abort();
    if (models.active?.type === 'translate') models.cancel();
  }

  async function translate() {
    if (busy) return;
    if (!input.trim()) {
      setError('Enter some text before translating.');
      source.current?.focus();
      return;
    }
    if (local && (status === 'checking' || status === 'error')) return;
    setError('');
    setCopied(false);
    setResult(undefined);
    const request = ++revision.current;
    function finish(text?: string) {
      if (request === revision.current && text) setResult({ text, origin: 'translation' });
    }
    if (local) {
      const problem = getOfflineActionError(status === 'ready', online);
      if (problem) return setError(problem);
      const text = await models.run({
        type: 'translate',
        direction,
        text: input,
        install: status === 'not_downloaded',
      });
      finish(text);
      return;
    }

    const controller = new AbortController();
    api.current = controller;
    setApiBusy(true);
    const timeout = window.setTimeout(() => controller.abort(), 90_000);
    try {
      const text = await translateWithOpenAICompatibleApi(
        settings.provider,
        direction,
        input.trim(),
        controller.signal,
      );
      finish(text);
    } catch (cause) {
      if (request === revision.current) {
        setError(
          controller.signal.aborted
            ? 'The API request timed out. Try again.'
            : cause instanceof Error
              ? cause.message
              : 'API translation failed.',
        );
      }
    } finally {
      window.clearTimeout(timeout);
      api.current = null;
      setApiBusy(false);
    }
  }

  async function copy() {
    const before = revision.current;
    try {
      await navigator.clipboard.writeText(output);
      if (before !== revision.current) return;
      setCopied(true);
      setError('');
    } catch {
      setError('Could not copy. Select and copy the translation manually.');
    }
  }

  const practiceAction = practiceText.trim() && (
    <GlassButton
      className="text-button"
      onClick={() => {
        speech.stop();
        practice(practiceText);
      }}
      disabled={busy}
    >
      <Icon name="audio" size={17} />
      {t('Practice')}
    </GlassButton>
  );
  const copyAction = (
    <GlassButton
      className="tool-button"
      onClick={copy}
      disabled={!output}
      aria-label={t(copied ? 'Copied' : 'Copy')}
      title={t('Copy translation')}
    >
      <Icon name={copied ? 'check' : 'copy'} size={19} />
      {t(copied ? 'Copied' : 'Copy')}
    </GlassButton>
  );

  return (
    <div
      hidden={hidden}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault();
          void translate();
        }
        if (event.altKey && event.code === 'KeyS') {
          event.preventDefault();
          swap();
        }
        if (event.key === 'Escape' && translating) cancel();
      }}
    >
      <WorkspaceCard
        role="region"
        className="card translator"
        aria-label={t('Translation workspace')}
      >
        <div className="direction-bar">
          <Language direction={direction} swap={swap} disabled={busy} />
          <GlassButton
            className="swap"
            title={t('Swap direction') + ' (Alt+S)'}
            aria-label={t('Swap direction')}
            disabled={busy}
            onClick={swap}
          >
            <Icon name="swap" size={22} />
          </GlassButton>
          <Language direction={direction} swap={swap} disabled={busy} target />
        </div>
        <div className="editors">
          <div className="editor source">
            <textarea
              ref={source}
              id="source-text"
              lang={direction.slice(0, 2)}
              aria-label={zh ? t(sourceLabel) + '原文' : `${sourceLabel} source text`}
              placeholder={t('Type or paste text…')}
              value={input}
              onChange={(event) => {
                if (translating) cancel();
                edit(event.target.value);
              }}
            />
            {input && (
              <GlassButton
                className="icon-button clear"
                aria-label={t('Clear text')}
                onClick={() => {
                  if (translating) cancel();
                  edit('');
                  source.current?.focus();
                }}
              >
                <Icon name="close" />
              </GlassButton>
            )}
            <div className="editor-bottom">
              <span className="char-count">
                {Array.from(input).length.toLocaleString()}
                {zh ? ' 字' : ' chars'}
              </span>
              {direction === 'en-zh' && practiceAction}
              {translating ? (
                <GlassButton material="tinted" className="primary" onClick={cancel}>
                  <Icon name="stop" size={18} />
                  {t('Cancel')}
                </GlassButton>
              ) : (
                <GlassButton
                  ref={translateButton}
                  material="tinted"
                  className="primary translate-action"
                  title={t('Translate') + ' (Ctrl/⌘ + Enter)'}
                  disabled={busy || (local && (status === 'checking' || status === 'error'))}
                  onClick={() => void translate()}
                >
                  {t('Translate')}
                  <Icon name="arrow" size={19} />
                </GlassButton>
              )}
            </div>
          </div>
          <div className="editor target">
            <TranslationField
              label={translationLabel}
              lang={direction.slice(3)}
              pending={pending}
              result={result}
            />
            <div className="editor-bottom">
              <GlassButton
                className="icon-button"
                aria-label={t(speech.playing ? 'Stop' : 'Speak')}
                title={t('Read aloud')}
                disabled={!output}
                onClick={() => void speech.toggle()}
              >
                <Icon name={speech.playing ? 'stop' : 'listen'} />
              </GlassButton>
              {copyAction}
              {direction === 'zh-en' && practiceAction}
              <GlassButton
                className="icon-button expand"
                onClick={() => setExpanded(true)}
                aria-label={t('Expand translation')}
                title={t('Expand translation')}
                disabled={!output}
              >
                <Icon name="expand" />
              </GlassButton>
            </div>
          </div>
        </div>
      </WorkspaceCard>
      {error && (
        <p className="error" role="alert">
          {t(error)}
        </p>
      )}
      {speech.error && (
        <p className="error" role="alert">
          {t(speech.error)}
        </p>
      )}
      {local && <ModelRow models={models} direction={direction} online={online} compact />}
      {local && models.background && models.background !== direction && (
        <ModelRow models={models} direction={models.background} online={online} compact />
      )}
      {expanded && (
        <Dialog title={translationLabel} close={() => setExpanded(false)}>
          <div className="large-result" lang={direction.slice(3)}>
            {output}
          </div>
          {copyAction}
          {error && (
            <p className="error" role="alert">
              {t(error)}
            </p>
          )}
        </Dialog>
      )}
    </div>
  );
}
