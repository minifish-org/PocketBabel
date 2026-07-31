import { useEffect, useMemo, useRef, useState } from 'react';
import {
  splitIntoShadowingSentences,
  tokenizeShadowingSentence,
  type ShadowingSentence,
} from '../lib/shadowing';

interface ShadowingPanelProps {
  text: string;
  generateAudio: (sentence: string) => Promise<Blob>;
  lookupWord: (word: string) => Promise<string>;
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

const PLAYBACK_RATES = [0.75, 0.9, 1, 1.25];
const REWIND_SECONDS = 0.5;

function describeError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function ShadowingPanel({
  text,
  generateAudio,
  lookupWord,
  resetKey,
}: ShadowingPanelProps) {
  const sentences = useMemo(() => splitIntoShadowingSentences(text), [text]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [rewindOnRelease, setRewindOnRelease] = useState(true);
  const [loopSentence, setLoopSentence] = useState(false);
  const [loadingSentenceId, setLoadingSentenceId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [dictionary, setDictionary] = useState<DictionaryState | null>(null);
  const audioCacheRef = useRef(new Map<string, CachedAudio>());
  const audioPromiseCacheRef = useRef(new Map<string, Promise<HTMLAudioElement>>());
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const isHoldingRef = useRef(false);
  const holdRequestRef = useRef(0);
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
    holdRequestRef.current += 1;
    dictionaryRequestRef.current += 1;
    isHoldingRef.current = false;
    releaseAudioCache();
    setActiveIndex(0);
    setLoadingSentenceId(null);
    setIsPlaying(false);
    setErrorMessage('');
    setDictionary(null);

    return () => {
      sessionRef.current += 1;
      holdRequestRef.current += 1;
      dictionaryRequestRef.current += 1;
      isHoldingRef.current = false;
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

  function pauseActiveAudio(shouldRewind: boolean) {
    const audio = activeAudioRef.current;
    if (!audio) {
      return;
    }

    audio.pause();
    if (shouldRewind) {
      audio.currentTime = Math.max(0, audio.currentTime - REWIND_SECONDS);
    }
    setIsPlaying(false);
  }

  function selectSentence(index: number) {
    holdRequestRef.current += 1;
    isHoldingRef.current = false;
    pauseActiveAudio(false);
    const nextSentence = sentences[index];
    const nextAudio = nextSentence ? audioCacheRef.current.get(nextSentence.id)?.audio : null;
    if (nextAudio) {
      nextAudio.currentTime = 0;
    }
    activeAudioRef.current = nextAudio ?? null;
    setActiveIndex(index);
    setErrorMessage('');
  }

  async function startHoldPlayback() {
    const sentence = sentences[activeIndex];
    if (!sentence || isHoldingRef.current) {
      return;
    }

    isHoldingRef.current = true;
    const holdRequestId = holdRequestRef.current + 1;
    holdRequestRef.current = holdRequestId;
    const sessionId = sessionRef.current;
    setErrorMessage('');

    try {
      const audio = await getSentenceAudio(sentence, sessionId);
      if (
        !isHoldingRef.current ||
        holdRequestRef.current !== holdRequestId ||
        sessionRef.current !== sessionId
      ) {
        return;
      }

      if (activeAudioRef.current && activeAudioRef.current !== audio) {
        activeAudioRef.current.pause();
      }
      activeAudioRef.current = audio;
      audio.playbackRate = playbackRateRef.current;
      audio.loop = loopSentenceRef.current;
      await audio.play();
      if (isHoldingRef.current && holdRequestRef.current === holdRequestId) {
        setIsPlaying(true);
      } else {
        audio.pause();
      }
    } catch (error) {
      if (sessionRef.current === sessionId) {
        setLoadingSentenceId(null);
        setIsPlaying(false);
        setErrorMessage(describeError(error, 'Could not prepare sentence audio.'));
      }
    }
  }

  function endHoldPlayback() {
    if (!isHoldingRef.current) {
      return;
    }
    isHoldingRef.current = false;
    holdRequestRef.current += 1;
    pauseActiveAudio(rewindOnRelease);
  }

  async function handleWordLookup(word: string, sentenceIndex: number) {
    if (sentenceIndex !== activeIndex) {
      selectSentence(sentenceIndex);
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
    <section className="shadowing-card" aria-labelledby="shadowing-title">
      <div className="shadowing-head">
        <div>
          <p className="eyebrow">Practice</p>
          <h2 id="shadowing-title">English shadowing</h2>
        </div>
        <span className="shadowing-count">
          {sentences.length ? `${activeIndex + 1} / ${sentences.length}` : 'No English text'}
        </span>
      </div>

      {!sentences.length ? (
        <p className="shadowing-empty">
          Enter English text, or translate Chinese into English, to start sentence practice.
        </p>
      ) : (
        <>
          <div className="shadowing-sentences" aria-label="Shadowing sentences">
            {sentences.map((sentence, sentenceIndex) => (
              <div
                key={sentence.id}
                className={`shadowing-sentence ${
                  sentenceIndex === activeIndex ? 'shadowing-sentence-active' : ''
                }`}
                role="button"
                tabIndex={0}
                aria-current={sentenceIndex === activeIndex ? 'true' : undefined}
                onClick={() => selectSentence(sentenceIndex)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    selectSentence(sentenceIndex);
                  }
                }}
              >
                <span className="sentence-number">{sentenceIndex + 1}</span>
                <span className="sentence-text">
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

          <div className="shadowing-controls">
            <label>
              Speed
              <select
                value={playbackRate}
                onChange={(event) => setPlaybackRate(Number(event.target.value))}
              >
                {PLAYBACK_RATES.map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}×
                  </option>
                ))}
              </select>
            </label>
            <label className="check-control">
              <input
                type="checkbox"
                checked={rewindOnRelease}
                onChange={(event) => setRewindOnRelease(event.target.checked)}
              />
              Release rewinds 0.5s
            </label>
            <label className="check-control">
              <input
                type="checkbox"
                checked={loopSentence}
                onChange={(event) => setLoopSentence(event.target.checked)}
              />
              Loop sentence
            </label>
          </div>

          <button
            type="button"
            className={`hold-to-play ${isPlaying ? 'hold-to-play-active' : ''}`}
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              void startHoldPlayback();
            }}
            onPointerUp={endHoldPlayback}
            onPointerCancel={endHoldPlayback}
            onLostPointerCapture={endHoldPlayback}
            onKeyDown={(event) => {
              if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
                event.preventDefault();
                void startHoldPlayback();
              }
            }}
            onKeyUp={(event) => {
              if (event.key === ' ' || event.key === 'Enter') {
                event.preventDefault();
                endHoldPlayback();
              }
            }}
          >
            {isLoadingActive ? 'Preparing sentence audio…' : isPlaying ? 'Playing — release to pause' : 'Hold to play'}
          </button>

          {errorMessage && (
            <p className="shadowing-error" role="alert">
              {errorMessage}
            </p>
          )}

          {dictionary && (
            <aside className="dictionary-popover" aria-live="polite">
              <div className="dictionary-head">
                <strong>{dictionary.word}</strong>
                <button
                  type="button"
                  onClick={() => {
                    dictionaryRequestRef.current += 1;
                    setDictionary(null);
                  }}
                  aria-label="Close meaning"
                >
                  ×
                </button>
              </div>
              <p>
                {dictionary.status === 'loading'
                  ? 'Looking up…'
                  : dictionary.meaning}
              </p>
            </aside>
          )}
        </>
      )}
    </section>
  );
}
