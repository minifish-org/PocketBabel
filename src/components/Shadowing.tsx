import { useState } from 'react';
import { requestOpenAICompatibleSpeechForLanguage } from '../lib/apiSpeech';
import { translateWithOpenAICompatibleApi } from '../lib/apiTranslation';
import { useLabels } from '../lib/labels';
import type { ProviderSettings } from '../lib/providerSettings';
import { SHADOWING_PLAYBACK_RATES } from '../lib/shadowing';
import { Icon } from './Icon';
import { ShadowingPanel } from './ShadowingPanel';

interface Props {
  text: string;
  edit: (text: string) => void;
  practicing: boolean;
  setPracticing: (active: boolean) => void;
  provider: ProviderSettings;
}

export function Shadowing({ text, edit, practicing, setPracticing, provider }: Props) {
  const { t, zh } = useLabels();
  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const canStart = !!text.trim();

  if (!practicing) {
    return (
      <section className="script-editor card" aria-label={t('English script')}>
        <textarea
          rows={9}
          lang="en"
          value={text}
          onChange={(event) => edit(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || !canStart) return;
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
              event.preventDefault();
              setPracticing(true);
            }
          }}
          placeholder={t('Paste or type your English script…')}
          aria-label={t('English shadowing text')}
          spellCheck
        />
        <div className="editor-bottom">
          <span className="char-count">
            {Array.from(text).length.toLocaleString()}
            {zh ? ' 字' : ' chars'}
          </span>
          <button className="primary" disabled={!canStart} onClick={() => setPracticing(true)}>
            {t('Start shadowing')}
            <Icon name="arrow" size={19} />
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="practice card">
      <div className="practice-toolbar">
        <button className="text-button" onClick={() => setPracticing(false)}>
          <Icon name="edit" size={17} />
          {t('Edit script')}
        </button>
        <div className="playback-controls">
          <label>
            <span className="speed-label">{t('Speed')}</span>
            <select
              aria-label={t('Speed')}
              value={rate}
              onChange={(event) => setRate(Number(event.target.value))}
            >
              {SHADOWING_PLAYBACK_RATES.map((value) => (
                <option key={value} value={value}>
                  {value}×
                </option>
              ))}
            </select>
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              aria-label={t('Loop sentence')}
              checked={loop}
              onChange={(event) => setLoop(event.target.checked)}
            />
            {zh ? (
              t('Loop sentence')
            ) : (
              <span>
                Loop<span className="loop-detail"> sentence</span>
              </span>
            )}
          </label>
        </div>
      </div>
      <ShadowingPanel
        text={text}
        playbackRate={rate}
        loopSentence={loop}
        generateAudio={(line) => requestOpenAICompatibleSpeechForLanguage(provider, 'en', line)}
        lookupWord={(word) => translateWithOpenAICompatibleApi(provider, 'en-zh', word)}
        resetKey={JSON.stringify(provider)}
      />
    </div>
  );
}
