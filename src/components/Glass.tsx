import { useLabels } from '../lib/labels';
import { GlassButton as Button, type GlassButtonProps } from '../vendor/liquid-glass/glass-button';
import { GlassCard, type GlassCardProps } from '../vendor/liquid-glass/glass-card';
import { GlassLayer } from '../vendor/liquid-glass/glass-layer';
import { GlassLens } from '../vendor/liquid-glass/glass-lens';

export function ModeLens({ shadowing }: { shadowing: boolean }) {
  return <GlassLens value={shadowing ? 'shadowing' : 'translate'} />;
}

export function GlassButton(props: GlassButtonProps) {
  const { zh } = useLabels();
  // Discard the old canvas when localization changes the button width.
  return <Button key={zh ? 'zh' : 'en'} tempo="quick" tint={0.8} {...props} />;
}

const paneOptics = {
  borderColor: '#fff',
  borderAlpha: 0.86,
  saturation: 1.2,
  dark: { tintColor: '#142544', tint: 0.66, borderAlpha: 0.28 },
};

export function WorkspaceCard(props: GlassCardProps) {
  return <GlassCard tint={0.53} blur={14} optics={paneOptics} {...props} />;
}

const surfaceOptics = {
  ...paneOptics,
  inner: 0.2,
  reflection: 0.25,
  rim: 0.4,
  shadow: 0.24,
  dark: { ...paneOptics.dark, tint: 0.82 },
};

// A stationary surface under text, without the full workspace card's drop shadow.
export function SurfaceGlass() {
  return <GlassLayer swell={false} blur={10} tint={0.76} optics={surfaceOptics} />;
}
