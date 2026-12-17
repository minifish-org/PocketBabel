import { useLayoutEffect, useRef } from 'react';
import { useLabels } from '../lib/labels';
import type { ModelState } from '../lib/modelJobs';
import { getModelStatusLabel } from '../lib/translation';

export interface TranslationResult {
  text: string;
  origin: 'translation' | 'swap';
}

interface Props {
  label: string;
  lang: string;
  pending?: ModelState;
  result?: TranslationResult;
}

export function TranslationField({ label, lang, pending, result }: Props) {
  const { t } = useLabels();
  const target = useRef<HTMLTextAreaElement>(null);
  const complete = result?.origin === 'translation';

  // Keep the textarea interactive. Each success gets one reveal, even for identical text.
  useLayoutEffect(() => {
    if (!complete || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const reveal = target.current?.animate?.(
      [
        { opacity: 0.65, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 230, easing: 'cubic-bezier(.2,.8,.25,1)' },
    );
    return () => reveal?.cancel();
  }, [result, complete]);

  return (
    <>
      <span className={pending ? 'translation-pending' : 'sr-only'} role="status">
        {pending ? (
          <>
            <span className="translation-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {t(getModelStatusLabel(pending.status))}
            {pending.status === 'translating' && pending.detail && (
              <span className="translation-progress">{pending.detail}</span>
            )}
            {pending.progress !== undefined && (
              <span className="translation-progress" aria-hidden="true">
                {pending.progress}%
              </span>
            )}
          </>
        ) : (
          complete && t('Translation complete')
        )}
      </span>
      <textarea
        ref={target}
        readOnly
        id="translated-text"
        lang={lang}
        aria-label={label}
        aria-busy={!!pending}
        placeholder={pending ? '' : t('Translation')}
        value={result?.text ?? ''}
      />
    </>
  );
}
