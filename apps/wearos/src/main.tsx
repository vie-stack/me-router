// Starts the app: the shape of the screen, the renderer on a canvas the size of the window at the
// screen's own pixels, the focus engine for the crown and keys, touch, the location, the phone's
// messages, then the first screen.
import { createRenderer } from '@js-stack/renderer';
import { render } from '@js-stack/renderer/solid';
import { createFocusEngine, keyAction } from '@vie-stack/focus';
import { App } from './App';
import { HEIGHT, RATIO, WIDTH } from './env';
import { startLocation } from './location';
import { listen, setFocusVisible } from './pointer';
import { back, openPlace, screen, setFromPhone, setPosition, zoomBy } from './store';
import { COLORS } from './theme';
import { onPhoneMessage, onRotary, readShape } from './watch';

function start(): void {
  const renderer = createRenderer({
    target: document.getElementById('app')!,
    width: WIDTH,
    height: HEIGHT,
    ratio: RATIO,
    clearColor: COLORS.bg,
    // a watch's GPU: a picture goes up in bands of at most this, and few are kept
    uploadByteBudget: 512 * 1024,
    imageBudget: 32 * 1024 * 1024,
    // Tiles load on the page, not in a worker: a worker made from a blob: URL sends no Referer,
    // and OpenStreetMap's tile servers answer a request without one with a "blocked" tile. Tiles
    // are drawn at their own size, so nothing is resized on the main thread.
    imageWorker: false,
  });
  renderer.canvas.style.width = `${WIDTH}px`;
  renderer.canvas.style.height = `${HEIGHT}px`;

  const focus = createFocusEngine();
  listen(renderer.canvas, renderer.root);

  /** The map screens zoom with the crown; the lists move their focus with it. */
  const mapScreen = () => screen() === 'home' || screen() === 'guide';

  addEventListener('keydown', (e) => {
    if (mapScreen() && (e.key === '+' || e.key === '=' || e.key === '-')) {
      zoomBy(e.key === '-' ? -1 : 1);
      return;
    }
    const action = keyAction(e);
    if (!action) return;
    setFocusVisible(true);
    const result = focus.handleKey(e);
    if (result?.handledBy || result?.move?.moved) e.preventDefault();
    else if (action === 'back') {
      e.preventDefault();
      back();
    }
  });

  onRotary((steps) => {
    if (mapScreen()) {
      zoomBy(steps > 0 ? 1 : -1);
      return;
    }
    setFocusVisible(true);
    for (let i = 0; i < Math.abs(steps); i++) focus.dispatch(steps > 0 ? 'down' : 'up');
  });

  onPhoneMessage((m) => {
    if (m.type === 'position') {
      setPosition(m);
      return;
    }
    setFromPhone(m.place);
    // a destination sent from the phone opens at once, ready to go
    if (screen() !== 'guide') openPlace(m.place);
  });

  render(() => <App />, renderer, focus);
  startLocation();
}

void readShape().then(start);
