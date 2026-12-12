import { useLabels } from '../lib/labels';
import { useEffect, useRef, useState } from 'react';
import type { Models } from '../hooks/useModels';
import { useSpeech } from '../hooks/useSpeech';
import { translateWithOpenAICompatibleApi } from '../lib/apiTranslation';
import type { Preferences } from '../lib/providerSettings';
import { getOfflineActionError, OFFLINE_DOWNLOAD_ERROR } from '../lib/runtime';
import {
  DEFAULT_DIRECTION,
  DIRECTIONS,
  getDirectionChangeTextState,
  getDirectionDefinition,
  swapDirection,
  type Direction,
} from '../lib/translation';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { ModelRow } from './ModelRow';

interface Props {
  hidden: boolean;
  settings: Preferences;
  models: Models;
  online: boolean;
  apiBusy: boolean;
  setApiBusy: (busy: boolean) => void;
  practice: (text: string) => void;
  configure: () => void;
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
    <label className="language">
      {t(getDirectionDefinition(direction)[property])} <Icon name="down" size={17} />
      <select
        aria-label={t(target ? 'Target language' : 'Source language')}
        disabled={disabled}
        value={direction}
        onChange={(event) => {
          if (event.target.value !== direction) swap();
        }}
      >
        {DIRECTIONS.map((option) => (
          <option key={option} value={option}>
            {t(getDirectionDefinition(option)[property])}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Translator({
  hidden,
  settings,
  models,
  online,
  configure,
  practice,
  apiBusy,
  setApiBusy,
}: Props) {
  const { t, zh } = useLabels();
  const [direction, setDirection] = useState<Direction>(DEFAULT_DIRECTION);
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const source = useRef<HTMLTextAreaElement>(null);
  const api = useRef<AbortController | null>(null);
  const revision = useRef(0);
  const speech = useSpeech(settings, direction, output);
  const local = settings.engine === 'device';
  const { sourceLabel, targetLabel, sampleInput } = getDirectionDefinition(direction);
  const { status } = models.states[direction];
  const translating = apiBusy || models.active?.type === 'translate';
  const busy = apiBusy || !!models.active;
  const practiceText = direction === 'en-zh' ? input : output;

  useEffect(() => {
    if (online || status === 'ready')
      setError((message) => (message === OFFLINE_DOWNLOAD_ERROR ? '' : message));
  }, [online, status]);

  useEffect(() => {
    if (hidden) speech.stop();
  }, [hidden]);

  useEffect(() => {
    setError('');
    setOutput('');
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
    setOutput('');
    setCopied(false);
  }

  function swap() {
    if (busy) return;
    const next = getDirectionChangeTextState(input, output);
    setDirection(swapDirection(direction));
    edit(next.sourceText);
    setOutput(next.translatedText);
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
    setOutput('');
    const request = ++revision.current;
    if (local) {
      const problem = getOfflineActionError(status === 'ready', online);
      if (problem) return setError(problem);
      const result = await models.run({
        type: 'translate',
        direction,
        text: input,
        install: status === 'not_downloaded',
      });
      if (request === revision.current && result) setOutput(result);
      return;
    }

    const controller = new AbortController();
    api.current = controller;
    setApiBusy(true);
    const timeout = window.setTimeout(() => controller.abort(), 90_000);
    try {
      const result = await translateWithOpenAICompatibleApi(
        settings.provider,
        direction,
        input.trim(),
        controller.signal,
      );
      if (request === revision.current) setOutput(result);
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

  async function paste() {
    const before = revision.current;
    try {
      const value = await navigator.clipboard.readText();
      if (before !== revision.current) return;
      if (!value) return setError('The clipboard contains no text.');
      edit(value);
      source.current?.focus();
    } catch {
      setError('Clipboard access failed. Paste directly into the source field.');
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
    <button
      className="text-button"
      onClick={() => {
        speech.stop();
        practice(practiceText.trim());
      }}
      disabled={busy}
    >
      <Icon name="audio" size={17} />
      {t('Practice')}
    </button>
  );
  const copyAction = (
    <button
      className="tool-button"
      onClick={copy}
      disabled={!output}
      aria-label={t(copied ? 'Copied' : 'Copy')}
      title={t('Copy translation')}
    >
      <Icon name={copied ? 'check' : 'copy'} size={19} />
      {t(copied ? 'Copied' : 'Copy')}
    </button>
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
      <div className="workspace-heading">
        <h1>{t('Text translation')}</h1>
        <button className="engine" onClick={configure} aria-label={t('Translation engine')}>
          <Icon name={local ? 'chip' : 'cloud'} size={18} />
          <span>{local ? t('On-device') : `API · ${settings.provider.model}`}</span>
          <Icon name="down" size={15} />
        </button>
      </div>
      <section className="card translator" aria-label={t('Translation workspace')}>
        <div className="direction-bar">
          <Language direction={direction} swap={swap} disabled={busy} />
          <button
            className="swap"
            title={t('Swap direction') + ' (Alt+S)'}
            aria-label={t('Swap direction')}
            disabled={busy}
            onClick={swap}
          >
            <Icon name="swap" size={22} />
          </button>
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
            {input ? (
              <button
                className="icon-button clear"
                aria-label={t('Clear text')}
                onClick={() => {
                  if (translating) cancel();
                  edit('');
                  source.current?.focus();
                }}
              >
                <Icon name="close" />
              </button>
            ) : (
              <div className="quick-actions">
                <button className="quick" onClick={paste}>
                  <Icon name="paste" size={16} />
                  {t('Paste')}
                </button>
                <button
                  className="quick"
                  onClick={() => {
                    edit(sampleInput);
                    source.current?.focus();
                  }}
                >
                  <Icon name="example" size={16} />
                  {t('Try example')}
                </button>
              </div>
            )}
            <div className="editor-bottom">
              <span className="char-count">
                {Array.from(input).length.toLocaleString()}
                {zh ? ' 字' : ' chars'}
              </span>
              {direction === 'en-zh' && practiceAction}
              {translating ? (
                <button className="primary" onClick={cancel}>
                  <Icon name="spin" size={18} />
                  {t('Cancel')}
                </button>
              ) : (
                <button
                  className="primary translate-action"
                  title={t('Translate') + ' (Ctrl/⌘ + Enter)'}
                  disabled={busy || (local && (status === 'checking' || status === 'error'))}
                  onClick={translate}
                >
                  {t('Translate')}
                  <Icon name="arrow" size={19} />
                </button>
              )}
            </div>
          </div>
          <div className="editor target">
            <textarea
              readOnly
              id="translated-text"
              lang={direction.slice(3)}
              aria-label={zh ? t(targetLabel) + '译文' : `${targetLabel} translation`}
              placeholder={t(
                translating
                  ? status === 'downloading' && local
                    ? 'Downloading model…'
                    : 'Translating…'
                  : 'Translation',
              )}
              value={output}
            />
            <span className="sr-only" role="status">
              {output && t('Translation complete')}
            </span>
            <div className="editor-bottom">
              <button
                className="icon-button"
                aria-label={t(speech.playing ? 'Stop' : 'Speak')}
                title={t('Read aloud')}
                disabled={!output}
                onClick={speech.toggle}
              >
                <Icon name={speech.playing ? 'stop' : 'listen'} />
              </button>
              {copyAction}
              {direction === 'zh-en' && practiceAction}
              <button
                className="icon-button expand"
                onClick={() => setExpanded(true)}
                aria-label={t('Expand translation')}
                title={t('Expand translation')}
                disabled={!output}
              >
                <Icon name="expand" />
              </button>
            </div>
          </div>
        </div>
      </section>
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
      {local ? (
        <ModelRow models={models} direction={direction} online={online} manage={configure} />
      ) : (
        <div className="api-note">
          {zh ? '原文将发送到 ' : 'Translation sends text to '}
          {settings.provider.baseUrl}
          <button className="text-button" onClick={configure}>
            {t('API settings')}
          </button>
        </div>
      )}
      {models.background && (!local || models.background !== direction) && (
        <ModelRow
          models={models}
          direction={models.background}
          online={online}
          manage={configure}
        />
      )}
      {expanded && (
        <Dialog
          title={zh ? t(targetLabel) + '译文' : `${targetLabel} translation`}
          close={() => setExpanded(false)}
        >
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
