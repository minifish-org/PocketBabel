import { useState } from 'react';
import { requestOpenAICompatibleSpeechForLanguage } from '../lib/apiSpeech';
import { translateWithOpenAICompatibleApi } from '../lib/apiTranslation';
import { useLabels } from '../lib/labels';
import type { ProviderSettings } from '../lib/providerSettings';
import { SHADOWING_PLAYBACK_RATES } from '../lib/shadowing';
import { GlassSelect } from '../vendor/liquid-glass/glass-select';
import { Switch } from '../vendor/liquid-glass/controls/Switch';
import { GlassButton, WorkspaceCard } from './Glass';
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
      <WorkspaceCard role="region" className="script-editor card" aria-label={t('English script')}>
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
          <GlassButton
            material="tinted"
            className="primary"
            disabled={!canStart}
            onClick={() => setPracticing(true)}
          >
            {t('Start shadowing')}
            <Icon name="arrow" size={19} />
          </GlassButton>
        </div>
      </WorkspaceCard>
    );
  }

  return (
    <WorkspaceCard className="practice card">
      <div className="practice-toolbar">
        <GlassButton className="text-button" onClick={() => setPracticing(false)}>
          <Icon name="edit" size={17} />
          <span className="edit-label">{t('Edit script')}</span>
        </GlassButton>
        <div className="playback-controls">
          <GlassSelect
            className="speed"
            label={<span className="speed-label">{t('Speed')}</span>}
            value={String(rate)}
            onValueChange={(value) => {
              if (value) setRate(Number(value));
            }}
            tempo="quick"
            options={SHADOWING_PLAYBACK_RATES.map((value) => ({
              value: String(value),
              label: `${value}×`,
            }))}
          />
          <Switch
            checked={loop}
            onChange={setLoop}
            size="sm"
            color="#235ae9"
            label={t('Loop sentence')}
            labelSide="left"
          />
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
    </WorkspaceCard>
  );
}
