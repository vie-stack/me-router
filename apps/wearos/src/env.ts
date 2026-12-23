// The screen the app draws on, and the dev server's switches.

export const params = new URLSearchParams(location.search);

/** The stage: the window in CSS pixels, so a font size is the same on every watch. */
export const WIDTH = Math.max(160, Math.round(innerWidth));
export const HEIGHT = Math.max(160, Math.round(innerHeight));
/** Canvas pixels a stage pixel: the screen's own, so lines and text are sharp. */
export const RATIO = Math.min(3, devicePixelRatio || 1);

/**
 * Whether the screen is round. The app says so from Android (`Watch.info`, before the first
 * screen); in a browser `?round=0` or `?round=1`, else round when the window is square.
 */
export const shape = { round: params.has('round') ? params.get('round') !== '0' : WIDTH === HEIGHT };

/**
 * Where content can go without being cut by a round screen's edge: the inset of the square inside
 * the circle, and a smaller one for lists whose middle rows are wider.
 */
export function insets() {
  const r = Math.min(WIDTH, HEIGHT) / 2;
  if (!shape.round) return { square: 8, list: 8, top: 8 };
  return { square: Math.round(r - r / Math.SQRT2) + 2, list: Math.round(r * 0.2), top: Math.round(r * 0.22) };
}

/** The width of the screen's visible line at `y` (the chord of a round screen), less `margin` each side. */
export function chordAt(y: number, margin = 6): number {
  if (!shape.round) return WIDTH - margin * 2;
  const r = Math.min(WIDTH, HEIGHT) / 2;
  const d = Math.min(Math.abs(r - y), r);
  return Math.max(0, 2 * Math.sqrt(r * r - d * d) - margin * 2);
}
