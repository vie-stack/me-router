// What only the watch gives, behind one interface: the screen's shape, the crown or bezel, a
// destination from the phone, the vibration. In the Android app it is the `Watch` plugin of
// MainActivity.java; in a browser the mouse wheel is the crown and `?to=` sends a destination.
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { parseLink, parsePhoneMessage, type PhoneMessage } from '@me-router/core';
import { params, shape } from './env';

interface WatchPlugin {
  info(): Promise<{ round: boolean }>;
  keepScreenOn(options: { on: boolean }): Promise<void>;
  addListener(event: 'rotary', fn: (e: { delta: number }) => void): Promise<PluginListenerHandle>;
  addListener(event: 'message', fn: (e: { data: string }) => void): Promise<PluginListenerHandle>;
}

const native = Capacitor.isNativePlatform();
const Watch = registerPlugin<WatchPlugin>('Watch');

/** Asks Android whether the screen is round (before the first screen is laid out). */
export async function readShape(): Promise<void> {
  if (!native) return;
  try {
    shape.round = (await Watch.info()).round;
  } catch {
    // an old build without the plugin: keep the guess
  }
}

/**
 * Calls `fn` with each turn of the crown or bezel: positive turns clockwise (down a list, zoom
 * in), in steps of about one detent.
 */
export function onRotary(fn: (steps: number) => void): void {
  if (native) void Watch.addListener('rotary', (e) => fn(e.delta));
  // a browser's wheel, and a WebView that sends the crown as a wheel
  let acc = 0;
  addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      // a line or page wheel counts a step a notch; a pixel wheel a step each 40 px
      acc += e.deltaMode ? Math.sign(e.deltaY) * 40 : e.deltaY;
      const steps = Math.trunc(acc / 40);
      if (steps) {
        acc -= steps * 40;
        fn(steps);
      }
    },
    { passive: false },
  );
}

/** Calls `fn` with each destination or position the phone sends (and a `?to=` link in the dev server). */
export function onPhoneMessage(fn: (m: PhoneMessage) => void): void {
  if (native) {
    void Watch.addListener('message', (e) => {
      const m = parsePhoneMessage(e.data);
      if (m) fn(m);
    });
  }
  const to = params.get('to');
  if (to) {
    const m = parseLink(to);
    if (m) setTimeout(() => fn(m), 0);
  }
}

/** Buzzes the wrist (milliseconds on and off). */
export function vibrate(pattern: number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // no vibrator: the screen still shows the turn
  }
}

/** Keeps the screen on (while guiding) or lets it sleep again. */
export function keepScreenOn(on: boolean): void {
  if (native) void Watch.keepScreenOn({ on }).catch(() => undefined);
}
