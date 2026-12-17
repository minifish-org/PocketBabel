import type { ReactNode } from 'react';
import { useLabels } from '../lib/labels';
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogTitle,
} from '../vendor/liquid-glass/glass-dialog';
import { GlassButton } from './Glass';
import { Icon } from './Icon';

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const { t } = useLabels();
  return (
    <GlassDialog
      defaultOpen
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <GlassDialogContent data-glass-scope="" className="dialog-pane" tint={0.76} blur={16}>
        <div className="dialog-top">
          <GlassDialogTitle>{title}</GlassDialogTitle>
          <GlassButton className="icon-button" aria-label={t('Close')} onClick={close}>
            <Icon name="close" />
          </GlassButton>
        </div>
        {children}
      </GlassDialogContent>
    </GlassDialog>
  );
}
