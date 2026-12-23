// A maneuver as the wrist shows it: its arrow, drawn from a few lines on any 2D canvas (the
// watch's WebView and the band's canvas have the same calls), and the text key that says it.
import type { Direction, Maneuver, Step } from './route';

/** The turn of each direction, in degrees from straight ahead (negative: to the left). */
export const TURN_ANGLE: Record<Direction, number> = {
  straight: 0,
  'slight-left': -40,
  left: -90,
  'sharp-left': -140,
  'slight-right': 40,
  right: 90,
  'sharp-right': 140,
  uturn: 180,
};

/** An arrow in a 100 by 100 box: lines to stroke, a head to fill, a ring for a roundabout. */
export interface ArrowShape {
  /** Each line as x, y, x, y, ... */
  lines: number[][];
  /** The head: a triangle, x, y three times. */
  head: number[];
  /** A roundabout's ring, or the target of the arrival. */
  ring?: { x: number; y: number; r: number };
  /** The arrival's dot in the middle of its ring. */
  dot?: { x: number; y: number; r: number };
}

const RAD = Math.PI / 180;

/** The triangle of a head at `x`, `y` pointing along `angle` (degrees, 0 up, clockwise). */
function headAt(x: number, y: number, angle: number, size = 18): number[] {
  const a = angle * RAD;
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  // tip ahead, the two corners behind and to each side
  return [
    x + ux * size,
    y + uy * size,
    x - uy * size * 0.8,
    y + ux * size * 0.8,
    x + uy * size * 0.8,
    y - ux * size * 0.8,
  ];
}

/** The arrow of a maneuver. */
export function arrowShape(m: Pick<Maneuver, 'kind' | 'direction' | 'exit'>): ArrowShape {
  if (m.kind === 'arrive') {
    return { lines: [[50, 92, 50, 62]], head: [], ring: { x: 50, y: 36, r: 24 }, dot: { x: 50, y: 36, r: 9 } };
  }
  if (m.kind === 'roundabout' || m.kind === 'roundabout-exit') {
    // the ring, entered from below, left by the exit's direction
    const angle = TURN_ANGLE[m.direction] || 0;
    const a = angle * RAD;
    const cx = 50;
    const cy = 50;
    const r = 16;
    const ex = cx + Math.sin(a) * r;
    const ey = cy - Math.cos(a) * r;
    const tx = cx + Math.sin(a) * (r + 22);
    const ty = cy - Math.cos(a) * (r + 22);
    return { lines: [[50, 96, 50, cy + r], [ex, ey, tx, ty]], head: headAt(tx, ty, angle), ring: { x: cx, y: cy, r } };
  }
  if (m.direction === 'uturn') {
    // up, round to the left, and down
    const arc: number[] = [];
    for (let d = 0; d <= 180; d += 15) arc.push(50 - 18 + 18 * Math.cos(d * RAD), 40 - 18 * Math.sin(d * RAD));
    return { lines: [[68, 92, 68, 40], arc, [14, 40, 14, 62]], head: headAt(14, 66, 180) };
  }
  const angle = TURN_ANGLE[m.direction];
  if (angle === 0) return { lines: [[50, 94, 50, 26]], head: headAt(50, 24, 0) };
  // a stem up the middle, then the turn
  const len = Math.abs(angle) > 100 ? 30 : 36;
  const sx = 50 - Math.sin(angle * RAD) * 10;
  const sy = 56;
  const ex = sx + Math.sin(angle * RAD) * len;
  const ey = sy - Math.cos(angle * RAD) * len;
  return { lines: [[sx, 94, sx, sy, ex, ey]], head: headAt(ex, ey, angle) };
}

/** The 2D canvas calls an arrow is drawn with: the browser's and the band's canvas both have them. */
export interface Canvas2D {
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, start: number, end: number): void;
  closePath(): void;
  stroke(): void;
  fill(): void;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  strokeStyle: unknown;
  fillStyle: unknown;
}

/** Draws an arrow in a `size` square at `x`, `y`. */
export function drawArrow(ctx: Canvas2D, shape: ArrowShape, x: number, y: number, size: number, color: string): void {
  const k = size / 100;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 11 * k;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const line of shape.lines) {
    ctx.beginPath();
    ctx.moveTo(x + line[0] * k, y + line[1] * k);
    for (let i = 2; i < line.length; i += 2) ctx.lineTo(x + line[i] * k, y + line[i + 1] * k);
    ctx.stroke();
  }
  if (shape.ring) {
    ctx.beginPath();
    ctx.arc(x + shape.ring.x * k, y + shape.ring.y * k, shape.ring.r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (shape.dot) {
    ctx.beginPath();
    ctx.arc(x + shape.dot.x * k, y + shape.dot.y * k, shape.dot.r * k, 0, Math.PI * 2);
    ctx.fill();
  }
  if (shape.head.length === 6) {
    const h = shape.head;
    ctx.beginPath();
    ctx.moveTo(x + h[0] * k, y + h[1] * k);
    ctx.lineTo(x + h[2] * k, y + h[3] * k);
    ctx.lineTo(x + h[4] * k, y + h[5] * k);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * The text of a step, as a key and its values for the texts (`maneuver.*` in the locales):
 * "Turn left onto {{road}}", "Take exit {{exit}}", "You have arrived".
 */
export function instruction(step: Step): { key: string; values: Record<string, string | number> } {
  const m = step.maneuver;
  const onto = step.name ? 'Onto' : '';
  const values: Record<string, string | number> = { road: step.name, exit: m.exit || 1 };
  switch (m.kind) {
    case 'arrive':
      return { key: 'maneuver.arrive', values };
    case 'depart':
      return { key: `maneuver.depart${onto}`, values };
    case 'roundabout':
    case 'roundabout-exit':
      return { key: `maneuver.roundabout${onto}`, values };
    case 'merge':
      return { key: `maneuver.merge${onto}`, values };
    case 'ramp-on':
    case 'ramp-off':
      return { key: `maneuver.ramp${onto}`, values };
    default:
      if (m.direction === 'straight') return { key: `maneuver.straight${onto}`, values };
      return { key: `maneuver.${m.direction}${onto}`, values };
  }
}
