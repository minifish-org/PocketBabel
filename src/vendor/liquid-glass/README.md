# Liquid Glass in PocketBabel

Vendored from [bilalgursen/liquid-glass at eb79ea7](https://github.com/bilalgursen/liquid-glass/tree/eb79ea775ff7f099145a2731c4468dc756337fbf/src/components/liquid-glass)
by Bilal Abdullah Gürşen under the [MIT license](../../../public/liquid-glass-LICENSE.txt).
The React controls depend on [UI SDK](../../../public/ui-sdk-LICENSE.txt) (Apache 2.0).

The subset includes the shared engine, snapshot, layer, lens, button,
card, dialog, input, tabs, select with popup, the switch with its
canvas runtime, and the center wave. The app builds the kit's Tailwind utilities locally without
Preflight in [glass.css](../../glass.css). It precaches the resulting JS and CSS
with the rest of the app shell. No CDN or remote rendering service is involved.

The two `glass-wave-*.ts` files are unmodified copies of the kit's
[Distortion Waves](../../../public/distortion-waves-LICENSE.txt) model and
WebGL2 renderer by Jakub Antalik. [translationWave.ts](../../lib/translationWave.ts)
adapts the center wave loop and palette mapping from `glass-sweep.ts`, using
the blues from `glass-action-button-basic.tsx`. Its transparent overlay draws
only the light and particles, keeping the live translation selectable without
capturing the user's text or starting a page transition.

Keep these local changes when updating the pinned sources.

- `engine.ts` limits glass fusion to controls with the same nearest
  `data-glass-scope`. Page controls, modal actions and scrolling controls can
  occupy the same screen coordinates.
- `glass-lens.tsx` accepts `data-glass-option` on the native navigation
  buttons so the current mode retains `aria-current`.
- `glass-select.tsx` takes the trigger tint from the app and renders the
  controlled option label immediately when direction or locale changes.
- `glass-popup.tsx` uses the frosted CSS list if a 2D canvas is unavailable.
- The switch checks the shared engine before starting. Its runtime marks
  painted canvases and clears them on context loss, allowing the stylesheet
  to display the checked state before or without WebGL2.

PocketBabel excludes the header, main content and dialogs from backdrop
snapshots with `data-glass-skip`. Only the active sentence mounts a playback
lens, keeping the canvas count independent of script length.
