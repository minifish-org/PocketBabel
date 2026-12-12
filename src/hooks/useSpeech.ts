import { useEffect, useRef, useState } from 'react';
import { requestOpenAICompatibleSpeech } from '../lib/apiSpeech';
import type { Preferences } from '../lib/providerSettings';
import type { Direction } from '../lib/translation';

export function useSpeech(settings: Preferences, direction: Direction, text: string) {
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const release = useRef<(() => void) | null>(null);
  const version = useRef(0);

  function stop() {
    version.current++;
    release.current?.();
    release.current = null;
    setPlaying(false);
  }

  useEffect(() => {
    setError('');
    return stop;
  }, [settings, direction, text]);

  async function toggle() {
    if (playing) return stop();
    const id = ++version.current;
    setError('');
    setPlaying(true);
    function fail(message: string) {
      if (id === version.current) {
        stop();
        setError(message);
      }
    }

    try {
      if (settings.engine === 'api') {
        const blob = await requestOpenAICompatibleSpeech(settings.provider, direction, text);
        if (version.current !== id) return;
        const audio = new Audio();
        audio.src = URL.createObjectURL(blob);
        release.current = () => {
          audio.onerror = audio.onended = null;
          audio.pause();
          URL.revokeObjectURL(audio.src);
        };
        audio.onended = stop;
        audio.onerror = () => fail('Audio playback failed. Check the API speech settings.');
        await audio.play();
      } else {
        const language = direction === 'en-zh' ? 'zh' : 'en';
        const voice = window.speechSynthesis
          ?.getVoices()
          .find((item) => item.localService && item.lang.startsWith(language));
        if (!voice) {
          fail(
            'No local voice for this language. Install a system voice or enable API speech in Settings.',
          );
          return;
        }
        const speech = new SpeechSynthesisUtterance(text);
        speech.voice = voice;
        speech.lang = voice.lang;
        speech.onend = () => {
          if (id === version.current) stop();
        };
        speech.onerror = () => fail('The system voice could not read this translation.');
        release.current = () => window.speechSynthesis.cancel();
        window.speechSynthesis.speak(speech);
      }
    } catch (error) {
      fail(error instanceof Error ? error.message : 'Speech playback failed.');
    }
  }

  return { playing, error, toggle, stop };
}
