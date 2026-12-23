import { Match, Switch, createEffect } from 'solid-js';
import { screen, trip } from './store';
import { keepScreenOn } from './watch';
import { Guide } from './screens/Guide';
import { Home } from './screens/Home';
import { Menu } from './screens/Menu';
import { PlaceScreen } from './screens/Place';
import { Search } from './screens/Search';

/** The screen shown: one at a time, each made again when shown (its focus starts at its first button). */
export function App() {
  // Android's Back (MainActivity.java) reads it: it leaves the app only from the map
  createEffect(
    () => screen(),
    (s) => {
      document.documentElement.dataset.at = s;
    },
  );
  // the screen stays on while a trip is shown
  createEffect(
    () => screen() === 'guide' && trip().phase !== 'idle',
    (on) => keepScreenOn(on),
  );
  return (
    <Switch>
      <Match when={screen() === 'home'}>
        <Home />
      </Match>
      <Match when={screen() === 'menu'}>
        <Menu />
      </Match>
      <Match when={screen() === 'search'}>
        <Search />
      </Match>
      <Match when={screen() === 'place'}>
        <PlaceScreen />
      </Match>
      <Match when={screen() === 'guide'}>
        <Guide />
      </Match>
    </Switch>
  );
}
