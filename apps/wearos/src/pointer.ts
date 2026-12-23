// Touch and the mouse on the canvas: the renderer draws, this finds what was hit. A tap presses
// the topmost target under it; a drag goes to the topmost target that pans or scrolls; the mouse
// hovering a target changes its background. Keys and the crown show the focus ring; a touch hides it.
import type { Node } from '@js-stack/renderer';
import { createSignal } from 'solid-js';

export interface Target {
  node: Node;
  onTap?: () => void;
  onHover?: (on: boolean) => void;
  onPress?: (on: boolean) => void;
  /** A drag: the move since the last call, and `end` once lifted. */
  onDrag?: (dx: number, dy: number, end: boolean) => void;
}

const targets: Target[] = [];

/** Whether focus came from keys or the crown (the ring shows) rather than touch. */
const [focusVisible, setFocusVisible] = createSignal(false);
export { focusVisible, setFocusVisible };

/** Adds a target; returns the function that takes it out. */
export function addTarget(t: Target): () => void {
  targets.push(t);
  return () => {
    const i = targets.indexOf(t);
    if (i >= 0) targets.splice(i, 1);
  };
}

/** Whether a node is drawn: in the tree, with no hidden node above it. */
function shown(node: Node): boolean {
  let n: Node | null | undefined = node;
  while (n) {
    if (n.hidden || n.alpha === 0) return false;
    if (!n.parent) return n === root;
    n = n.parent;
  }
  return false;
}

function hit(x: number, y: number, want: (t: Target) => boolean): Target | undefined {
  // the last added is drawn on top
  for (let i = targets.length - 1; i >= 0; i--) {
    const t = targets[i];
    if (!want(t) || !shown(t.node)) continue;
    const r = t.node.screenRect();
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return t;
  }
  return undefined;
}

let root: Node | undefined;
const SLOP = 8;

/** Listens on the canvas. `root` is the renderer's root: a target outside it is not hit. */
export function listen(canvas: HTMLCanvasElement, rootNode: Node): void {
  root = rootNode;
  let down: { x: number; y: number; lastX: number; lastY: number; tap?: Target; drag?: Target; dragging: boolean } | undefined;
  let hovered: Target | undefined;
  const at = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const hover = (t: Target | undefined) => {
    if (t === hovered) return;
    hovered?.onHover?.(false);
    hovered = t;
    t?.onHover?.(true);
  };
  canvas.addEventListener('pointerdown', (e) => {
    const p = at(e);
    setFocusVisible(false);
    canvas.setPointerCapture?.(e.pointerId);
    const tap = hit(p.x, p.y, (t) => !!t.onTap);
    tap?.onPress?.(true);
    down = { ...p, lastX: p.x, lastY: p.y, tap, drag: hit(p.x, p.y, (t) => !!t.onDrag), dragging: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = at(e);
    if (!down) {
      if (e.pointerType === 'mouse') hover(hit(p.x, p.y, (t) => !!t.onHover));
      return;
    }
    if (!down.dragging && Math.abs(p.x - down.x) + Math.abs(p.y - down.y) > SLOP && down.drag) {
      down.dragging = true;
      down.tap?.onPress?.(false);
      down.tap = undefined;
    }
    if (down.dragging) down.drag?.onDrag?.(p.x - down.lastX, p.y - down.lastY, false);
    down.lastX = p.x;
    down.lastY = p.y;
  });
  const up = (e: PointerEvent, cancel: boolean) => {
    if (!down) return;
    const d = down;
    down = undefined;
    if (d.dragging) d.drag?.onDrag?.(0, 0, true);
    d.tap?.onPress?.(false);
    const p = at(e);
    // a tap lands where it started: the target still under the finger
    if (!cancel && d.tap && hit(p.x, p.y, (t) => !!t.onTap) === d.tap) d.tap.onTap?.();
  };
  canvas.addEventListener('pointerup', (e) => up(e, false));
  canvas.addEventListener('pointercancel', (e) => up(e, true));
  canvas.addEventListener('pointerleave', () => hover(undefined));
}
