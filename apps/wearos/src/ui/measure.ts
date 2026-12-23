// A text's width in the app's font, measured once on a canvas of the page.
import { FONT } from '../theme';

const ctx = document.createElement('canvas').getContext('2d');

export function measureLine(text: string, size: number, weight = 'normal'): number {
  if (!ctx) return text.length * size * 0.55;
  ctx.font = `${weight} ${size}px ${FONT}`;
  return Math.ceil(ctx.measureText(text).width);
}
