import { useLabels } from '../lib/labels';
import { useState } from 'react';
import { requestOpenAICompatibleSpeechForLanguage } from '../lib/apiSpeech';
import { translateWithOpenAICompatibleApi } from '../lib/apiTranslation';
import type { ProviderSettings } from '../lib/providerSettings';
import { SHADOWING_PLAYBACK_RATES } from '../lib/shadowing';
import { ShadowingPanel } from './ShadowingPanel';

interface Props {
  text: string;
  edit: (text: string) => void;
  provider: ProviderSettings;
  configure: () => void;
}

export function Shadowing({ text, edit, provider, configure }: Props) {
  const { t, zh } = useLabels();
  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  return (
    <>
      <div className="workspace-heading">
        <h1>{t('Shadowing')}</h1>
        <div className="playback-controls">
          <label>
            {t('Speed')}
            <select value={rate} onChange={(event) => setRate(Number(event.target.value))}>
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
              checked={loop}
              onChange={(event) => setLoop(event.target.checked)}
            />
            {t('Loop sentence')}
          </label>
        </div>
      </div>
      <div className="shadowing-workspace card">
        <div className="script-editor">
          <div className="section-head">
            <h2>{t('English script')}</h2>
            <span>
              {text.trim().length}
              {zh ? ' 字' : ' chars'}
            </span>
          </div>
          <textarea
            rows={9}
            value={text}
            onChange={(event) => edit(event.target.value)}
            placeholder={t('Paste or type English text…')}
            aria-label={t('English shadowing text')}
            spellCheck
          />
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
      <div className="api-note">
        {t('Playback and word lookups send text to your API.')}
        <button type="button" className="text-button" onClick={configure}>
          {t('API settings')}
        </button>
      </div>
    </>
  );
}
