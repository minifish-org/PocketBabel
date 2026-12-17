import { useLabels } from '../lib/labels';
import { useState } from 'react';
import type { Models } from '../hooks/useModels';
import { modelSizeMB } from '../lib/cache';
import { getDirectionDefinition, getModelStatusLabel, type Direction } from '../lib/translation';
import { GlassButton, SurfaceGlass } from './Glass';
import { Icon } from './Icon';

interface Props {
  models: Models;
  direction: Direction;
  online: boolean;
  compact?: boolean;
}

export function ModelRow({ models, direction, online, compact = false }: Props) {
  const { t } = useLabels();
  const [confirm, setConfirm] = useState(false);
  const { status, detail, progress, recovery } = models.states[direction];
  const selected = models.active?.direction === direction;
  const ready = status === 'ready';
  const failed = status === 'error';
  const downloadable = status === 'not_downloaded' || failed;
  const label = t(getDirectionDefinition(direction).label);
  // The translation field already shows progress and the editor has its own cancel button.
  const inEditor = compact && selected && models.active?.type === 'translate' && !failed;
  const canCancel = selected && status !== 'clearing' && !inEditor;
  const canDownload = downloadable && models.supported && !confirm && (!compact || failed);
  const retry = failed && recovery === 'verify';
  const action = !failed
    ? 'Download'
    : retry
      ? 'Retry'
      : recovery === 'resume'
        ? 'Resume'
        : 'Repair';

  return (
    <div
      className={`model-row ${compact ? 'model-strip' : ''} ${failed ? 'has-error' : ''}`}
      data-glass-host={compact && !failed ? '' : undefined}
    >
      {compact && !failed && <SurfaceGlass />}
      <span className={`model-icon ${ready ? 'is-ready' : ''}`}>
        <Icon
          name={
            failed ? 'alert' : inEditor ? 'device' : selected ? 'spin' : ready ? 'shield' : 'box'
          }
          size={22}
        />
      </span>
      <div className="model-info">
        {!compact && <strong>{label}</strong>}
        <div className="model-detail" role={inEditor ? undefined : failed ? 'alert' : 'status'}>
          {compact && `${label} · `}
          {inEditor ? t('On-device') : t(failed && detail ? detail : getModelStatusLabel(status))}
          {!inEditor && typeof progress === 'number' && ` · ${progress}%`}
          {!inEditor && status === 'translating' && detail && ` · ${detail}`}
          {downloadable && !online && !retry
            ? ' · ' + t('Connect to download')
            : !failed && (!compact || downloadable) && ` · ${modelSizeMB(direction)}\u00a0MB`}
        </div>
        {typeof progress === 'number' && (
          <progress aria-label={`${t('Downloading model')} ${label}`} max={100} value={progress} />
        )}
      </div>
      <div className="model-actions">
        {canCancel && (
          <GlassButton type="button" className="secondary" onClick={models.cancel}>
            {t('Cancel')}
          </GlassButton>
        )}
        {canDownload && (
          <GlassButton
            type="button"
            className="secondary"
            aria-label={`${t(action)} ${label}`}
            disabled={(!online && !retry) || !!models.active}
            onClick={() => void models.run({ type: retry ? 'verify' : 'download', direction })}
          >
            {!retry && <Icon name="download" size={17} />}
            {t(action)}
          </GlassButton>
        )}
        {!compact &&
          models.supported &&
          (ready || failed) &&
          (confirm ? (
            <>
              <GlassButton
                type="button"
                className="danger secondary"
                disabled={!!models.active}
                onClick={() => {
                  setConfirm(false);
                  void models.run({ type: 'clear', direction });
                }}
              >
                {t('Remove model')}
              </GlassButton>
              <GlassButton type="button" className="text-button" onClick={() => setConfirm(false)}>
                {t('Keep')}
              </GlassButton>
            </>
          ) : (
            <GlassButton
              type="button"
              className="icon-button"
              disabled={!!models.active}
              title={`${t('Remove')} ${label}`}
              aria-label={`${t('Remove')} ${label}`}
              onClick={() => setConfirm(true)}
            >
              <Icon name="trash" size={18} />
            </GlassButton>
          ))}
      </div>
    </div>
  );
}
