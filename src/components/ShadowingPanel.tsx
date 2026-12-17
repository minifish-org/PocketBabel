import { useLabels } from '../lib/labels';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GlassLayer } from '../vendor/liquid-glass/glass-layer';
import { GlassButton, SurfaceGlass } from './Glass';
import { Icon } from './Icon';
import {
  splitIntoShadowingSentences,
  tokenizeShadowingSentence,
  type ShadowingSentence,
} from '../lib/shadowing';

interface ShadowingPanelProps {
  text: string;
  generateAudio: (sentence: string) => Promise<Blob>;
  lookupWord: (word: string) => Promise<string>;
  playbackRate: number;
  loopSentence: boolean;
  resetKey: string;
}

interface CachedAudio {
  audio: HTMLAudioElement;
  objectUrl: string;
}

interface DictionaryState {
  word: string;
  meaning: string;
  status: 'loading' | 'ready' | 'error';
}

function describeError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function ShadowingPanel({
  text,
  generateAudio,
  lookupWord,
  playbackRate,
  loopSentence,
  resetKey,
}: ShadowingPanelProps) {
  const { t, zh } = useLabels();
  const sentences = useMemo(() => splitIntoShadowingSentences(text), [text]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadingSentenceId, setLoadingSentenceId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [dictionary, setDictionary] = useState<DictionaryState | null>(null);
  const audioCacheRef = useRef(new Map<string, CachedAudio>());
  const audioPromiseCacheRef = useRef(new Map<string, Promise<HTMLAudioElement>>());
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const playRequestRef = useRef(0);
  const dictionaryRequestRef = useRef(0);
  const sessionRef = useRef(0);
  const playbackRateRef = useRef(playbackRate);
  const loopSentenceRef = useRef(loopSentence);

  function releaseAudioCache() {
    activeAudioRef.current?.pause();
    activeAudioRef.current = null;
    for (const { audio, objectUrl } of audioCacheRef.current.values()) {
      audio.pause();
      audio.onended = null;
      audio.onerror = null;
      window.URL.revokeObjectURL(objectUrl);
    }
    audioCacheRef.current.clear();
    audioPromiseCacheRef.current.clear();
  }

  useEffect(() => {
    playbackRateRef.current = playbackRate;
    for (const { audio } of audioCacheRef.current.values()) {
      audio.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    loopSentenceRef.current = loopSentence;
    for (const { audio } of audioCacheRef.current.values()) {
      audio.loop = loopSentence;
    }
  }, [loopSentence]);

  useEffect(() => {
    sessionRef.current += 1;
    playRequestRef.current += 1;
    dictionaryRequestRef.current += 1;
    releaseAudioCache();
    setActiveIndex(0);
    setLoadingSentenceId(null);
    setIsPlaying(false);
    setErrorMessage('');
    setDictionary(null);

    return () => {
      sessionRef.current += 1;
      playRequestRef.current += 1;
      dictionaryRequestRef.current += 1;
      releaseAudioCache();
    };
  }, [text, resetKey]);

  async function getSentenceAudio(sentence: ShadowingSentence, sessionId: number) {
    const cached = audioCacheRef.current.get(sentence.id);
    if (cached) {
      return cached.audio;
    }

    const pending = audioPromiseCacheRef.current.get(sentence.id);
    if (pending) {
      return pending;
    }

    setLoadingSentenceId(sentence.id);
    const audioPromise = (async () => {
      const blob = await generateAudio(sentence.text);
      if (sessionRef.current !== sessionId) {
        throw new Error('The shadowing text changed while audio was loading.');
      }

      const objectUrl = window.URL.createObjectURL(blob);
      const audio = new window.Audio(objectUrl);
      audio.preload = 'auto';
      audio.playbackRate = playbackRateRef.current;
      audio.loop = loopSentenceRef.current;
      audio.onended = () => setIsPlaying(false);
      audio.onerror = () => {
        setIsPlaying(false);
        setErrorMessage('This sentence audio could not be played.');
      };
      audioCacheRef.current.set(sentence.id, { audio, objectUrl });
      return audio;
    })();
    audioPromiseCacheRef.current.set(sentence.id, audioPromise);

    try {
      return await audioPromise;
    } finally {
      if (audioPromiseCacheRef.current.get(sentence.id) === audioPromise) {
        audioPromiseCacheRef.current.delete(sentence.id);
        setLoadingSentenceId((current) => (current === sentence.id ? null : current));
      }
    }
  }

  function pauseActiveAudio() {
    const audio = activeAudioRef.current;
    if (!audio) {
      return;
    }

    audio.pause();
    setIsPlaying(false);
  }

  function focusSentence(index: number) {
    playRequestRef.current += 1;
    pauseActiveAudio();
    const nextSentence = sentences[index];
    const nextAudio = nextSentence ? audioCacheRef.current.get(nextSentence.id)?.audio : null;
    if (nextAudio) {
      nextAudio.currentTime = 0;
    }
    activeAudioRef.current = nextAudio ?? null;
    setActiveIndex(index);
    setErrorMessage('');
  }

  async function toggleSentencePlayback(index: number) {
    const sentence = sentences[index];
    if (!sentence) {
      return;
    }

    const isCurrentSentence = index === activeIndex;
    if (isCurrentSentence && isPlaying) {
      playRequestRef.current += 1;
      pauseActiveAudio();
      return;
    }

    const playRequestId = playRequestRef.current + 1;
    playRequestRef.current = playRequestId;
    const sessionId = sessionRef.current;
    pauseActiveAudio();
    setActiveIndex(index);
    setErrorMessage('');

    try {
      const audio = await getSentenceAudio(sentence, sessionId);
      if (playRequestRef.current !== playRequestId || sessionRef.current !== sessionId) {
        return;
      }

      if (activeAudioRef.current && activeAudioRef.current !== audio) {
        activeAudioRef.current.pause();
      }
      if (!isCurrentSentence || audio.ended) {
        audio.currentTime = 0;
      }
      activeAudioRef.current = audio;
      audio.playbackRate = playbackRateRef.current;
      audio.loop = loopSentenceRef.current;
      await audio.play();
      if (playRequestRef.current === playRequestId) {
        setIsPlaying(true);
      } else {
        audio.pause();
      }
    } catch (error) {
      if (sessionRef.current === sessionId && playRequestRef.current === playRequestId) {
        setLoadingSentenceId(null);
        setIsPlaying(false);
        setErrorMessage(describeError(error, 'Could not prepare sentence audio.'));
      }
    }
  }

  async function handleWordLookup(word: string, sentenceIndex: number) {
    if (sentenceIndex !== activeIndex) {
      focusSentence(sentenceIndex);
    }
    const requestId = dictionaryRequestRef.current + 1;
    dictionaryRequestRef.current = requestId;
    setDictionary({ word, meaning: '', status: 'loading' });
    try {
      const meaning = await lookupWord(word);
      if (dictionaryRequestRef.current === requestId) {
        setDictionary({ word, meaning, status: 'ready' });
      }
    } catch (error) {
      if (dictionaryRequestRef.current === requestId) {
        setDictionary({
          word,
          meaning: describeError(error, 'Dictionary lookup failed.'),
          status: 'error',
        });
      }
    }
  }

  const activeSentence = sentences[activeIndex];
  const isLoadingActive = activeSentence?.id === loadingSentenceId;

  return (
    <section className="shadowing-card" aria-label={t('Sentence practice')}>
      {!sentences.length ? (
        <p className="shadowing-empty">
          {t('Enter English text, or translate Chinese into English, to start sentence practice.')}
        </p>
      ) : (
        <>
          <div
            className="shadowing-sentences"
            data-glass-scope=""
            aria-label={t('Shadowing sentences')}
          >
            {sentences.map((sentence, sentenceIndex) => (
              <div
                key={sentence.id}
                className={`shadowing-sentence ${
                  sentenceIndex === activeIndex ? 'shadowing-sentence-active' : ''
                } ${
                  sentenceIndex === activeIndex && isPlaying ? 'shadowing-sentence-playing' : ''
                }`}
                aria-current={sentenceIndex === activeIndex ? 'true' : undefined}
                onClick={() => void toggleSentencePlayback(sentenceIndex)}
              >
                <button
                  type="button"
                  className="sentence-number"
                  data-glass-host=""
                  aria-label={
                    zh
                      ? `${isPlaying && activeIndex === sentenceIndex ? '暂停' : '播放'}第 ${sentenceIndex + 1} 句`
                      : `${isPlaying && activeIndex === sentenceIndex ? 'Pause' : 'Play'} sentence ${sentenceIndex + 1}`
                  }
                  disabled={loadingSentenceId === sentence.id}
                  onClick={(event) => {
                    event.stopPropagation();
                    void toggleSentencePlayback(sentenceIndex);
                  }}
                >
                  {/* A long script needs only one live playback lens. */}
                  {activeIndex === sentenceIndex && <GlassLayer material="tinted" />}
                  <Icon
                    name={
                      loadingSentenceId === sentence.id
                        ? 'spin'
                        : isPlaying && activeIndex === sentenceIndex
                          ? 'pause'
                          : 'play'
                    }
                    size={17}
                  />
                </button>
                <span className="sentence-text" lang="en">
                  {tokenizeShadowingSentence(sentence.text).map((token, tokenIndex) =>
                    token.isWord ? (
                      <button
                        key={`${token.text}-${tokenIndex}`}
                        type="button"
                        className="word-button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void handleWordLookup(token.text, sentenceIndex);
                        }}
                      >
                        {token.text}
                      </button>
                    ) : (
                      <span key={`${token.text}-${tokenIndex}`}>{token.text}</span>
                    ),
                  )}
                </span>
              </div>
            ))}
          </div>

          <div className="practice-footer" aria-live="polite">
            <span>
              {isLoadingActive
                ? zh
                  ? `正在准备第 ${activeIndex + 1} 句…`
                  : `Preparing sentence ${activeIndex + 1}…`
                : isPlaying
                  ? t('Playing · tap the current sentence again to pause')
                  : t('Playback and word lookups send the selected text to your service.')}
            </span>
            <span className="shadowing-count">
              {activeIndex + 1} / {sentences.length}
            </span>
          </div>

          {errorMessage && (
            <p className="shadowing-error" role="alert">
              {t(errorMessage)}
            </p>
          )}

          {dictionary && (
            <aside className="dictionary-popover" data-glass-host="" aria-live="polite">
              <SurfaceGlass />
              <div className="dictionary-head">
                <strong>{dictionary.word}</strong>
                <GlassButton
                  type="button"
                  className="icon-button"
                  onClick={() => {
                    dictionaryRequestRef.current += 1;
                    setDictionary(null);
                  }}
                  aria-label={t('Close meaning')}
                >
                  <Icon name="close" size={18} />
                </GlassButton>
              </div>
              <p>
                {dictionary.status === 'loading'
                  ? t('Looking up…')
                  : dictionary.status === 'error'
                    ? t(dictionary.meaning)
                    : dictionary.meaning}
              </p>
            </aside>
          )}
        </>
      )}
    </section>
  );
}
