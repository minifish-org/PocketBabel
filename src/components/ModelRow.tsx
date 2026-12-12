import { useLabels } from '../lib/labels';
import { useState } from 'react';
import type { Models } from '../hooks/useModels';
import { modelSizeMB } from '../lib/cache';
import { getDirectionDefinition, getModelStatusLabel, type Direction } from '../lib/translation';
import { Icon } from './Icon';

interface Props {
  models: Models;
  direction: Direction;
  online: boolean;
  manage?: () => void;
}

export function ModelRow({ models, direction, online, manage }: Props) {
  const { t, zh } = useLabels();
  const [confirm, setConfirm] = useState(false);
  const { status, detail, progress, recovery } = models.states[direction];
  const selected = models.active?.direction === direction;
  const ready = status === 'ready';
  const failed = status === 'error';
  const downloadable = status === 'not_downloaded' || failed;
  const label = t(getDirectionDefinition(direction).label);
  const isTranslation = selected && models.active?.type === 'translate';
  const retry = failed && recovery === 'verify';
  const action = !failed
    ? 'Download'
    : retry
      ? 'Retry'
      : recovery === 'resume'
        ? 'Resume'
        : 'Repair';

  return (
    <div className={`model-row ${manage ? 'model-strip' : ''} ${failed ? 'has-error' : ''}`}>
      <span className={`model-icon ${ready ? 'is-ready' : ''}`}>
        <Icon name={failed ? 'alert' : selected ? 'spin' : ready ? 'shield' : 'box'} size={22} />
      </span>
      <div className="model-info">
        <strong>
          {label}
          {manage && (zh ? '模型' : ' model')}
        </strong>
        <div className="model-detail" role={failed ? 'alert' : 'status'}>
          {t(failed && detail ? detail : getModelStatusLabel(status))}
          {typeof progress === 'number' && ` · ${progress}%`}
          {status === 'translating' && detail && ` · ${detail}`}
          {downloadable && !online && !retry
            ? ' · ' + t('Connect to download')
            : !failed && ` · ${modelSizeMB(direction)} MB`}
        </div>
        {typeof progress === 'number' && (
          <progress aria-label={`${t('Downloading model')} ${label}`} max={100} value={progress} />
        )}
      </div>
      <div className="model-actions">
        {selected && status !== 'clearing' && (!manage || !isTranslation) && (
          <button type="button" className="secondary" onClick={models.cancel}>
            {t('Cancel')}
          </button>
        )}
        {downloadable && models.supported && !confirm && (
          <button
            type="button"
            className="secondary"
            aria-label={`${t(action)} ${label}`}
            disabled={(!online && !retry) || !!models.active}
            onClick={() => void models.run({ type: retry ? 'verify' : 'download', direction })}
          >
            {!retry && <Icon name="download" size={17} />}
            {t(action)}
          </button>
        )}
        {manage && (
          <button type="button" className="text-button" onClick={manage}>
            {t('Manage')}
            <Icon name="right" size={15} />
          </button>
        )}
        {!manage &&
          models.supported &&
          (ready || failed) &&
          (confirm ? (
            <>
              <button
                type="button"
                className="danger secondary"
                disabled={!!models.active}
                onClick={() => {
                  setConfirm(false);
                  void models.run({ type: 'clear', direction });
                }}
              >
                {t('Remove model')}
              </button>
              <button type="button" className="text-button" onClick={() => setConfirm(false)}>
                {t('Keep')}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="icon-button"
              disabled={!!models.active}
              title={`${t('Remove')} ${label}`}
              aria-label={`${t('Remove')} ${label}`}
              onClick={() => setConfirm(true)}
            >
              <Icon name="trash" size={18} />
            </button>
          ))}
      </div>
    </div>
  );
}
