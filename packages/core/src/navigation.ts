// A trip, from picking a destination to arriving: it waits for a position, asks for the route,
// guides along it, asks again when the route is left, and says when to buzz. Both watch apps run
// it; they give it positions and draw its state.
import type { FetchLike, MapConfig, Profile } from './config';
import { type Alert, type Fix, type GuidanceState, createGuidance } from './guidance';
import { RouteError, type Route, fetchRoute } from './route';
import type { Place } from './search';

export type Phase = 'idle' | 'locating' | 'routing' | 'guiding' | 'arrived' | 'error';

export interface NavigationState {
  phase: Phase;
  destination?: Place;
  profile: Profile;
  route?: Route;
  guidance?: GuidanceState;
  /** Why routing failed: `network`, `noRoute` or `server` (the texts' `errors.*`). */
  error?: RouteError['code'];
  /** A new route is on its way after leaving the old one. */
  rerouting: boolean;
}

export interface NavigationOptions {
  fetcher: FetchLike;
  config: MapConfig;
  profile?: Profile;
  /** Every change of state. */
  onChange?: (state: NavigationState) => void;
  /** A moment to buzz the wrist. */
  onAlert?: (alert: Alert) => void;
  /** Milliseconds now (tests pass their own clock). */
  now?: () => number;
  /** Milliseconds between two asks for a new route. */
  rerouteEvery?: number;
}

export interface Navigation {
  readonly state: NavigationState;
  /** The latest position, if any. */
  readonly position: Fix | undefined;
  /** A new position from the location source. */
  setPosition(fix: Fix): void;
  /** Goes to a place (now, or as soon as there is a position). */
  start(place: Place, profile?: Profile): Promise<void>;
  /** Asks for the route again (after an error). */
  retry(): Promise<void>;
  /** Ends the trip. */
  stop(): void;
}

export function createNavigation(options: NavigationOptions): Navigation {
  const now = options.now || (() => Date.now());
  const rerouteEvery = options.rerouteEvery ?? 10000;
  let state: NavigationState = { phase: 'idle', profile: options.profile || 'car', rerouting: false };
  let position: Fix | undefined;
  let guidance: ReturnType<typeof createGuidance> | undefined;
  // each ask for a route has a number: an answer to an older one is dropped
  let ask = 0;
  let lastReroute = -Infinity;

  const set = (next: Partial<NavigationState>) => {
    state = { ...state, ...next };
    options.onChange?.(state);
  };

  const route = async (reroute: boolean) => {
    const dest = state.destination;
    if (!dest || !position) return;
    const mine = ++ask;
    if (reroute) {
      lastReroute = now();
      set({ rerouting: true });
    } else set({ phase: 'routing', error: undefined });
    try {
      const r = await fetchRoute(options.fetcher, options.config, state.profile, position, dest);
      if (mine !== ask) return;
      guidance = createGuidance(r);
      const g = guidance.update(position);
      set({ phase: g.status === 'arrived' ? 'arrived' : 'guiding', route: r, guidance: g, rerouting: false, error: undefined });
      if (g.alert && g.alert !== 'offRoute') options.onAlert?.(g.alert);
    } catch (e) {
      if (mine !== ask) return;
      const code = e instanceof RouteError ? e.code : 'network';
      // a failed reroute keeps the old route on the screen, and tries again later
      if (reroute) set({ rerouting: false });
      else set({ phase: 'error', error: code });
    }
  };

  return {
    get state() {
      return state;
    },
    get position() {
      return position;
    },
    setPosition(fix) {
      position = fix;
      if (state.phase === 'locating') {
        void route(false);
        return;
      }
      if (state.phase !== 'guiding' || !guidance) return;
      const g = guidance.update(fix);
      if (g.status === 'arrived') set({ phase: 'arrived', guidance: g });
      else set({ guidance: g });
      if (g.alert) options.onAlert?.(g.alert);
      if (g.status === 'offRoute' && !state.rerouting && now() - lastReroute >= rerouteEvery) void route(true);
    },
    async start(place, profile) {
      ask++;
      guidance = undefined;
      set({ destination: place, profile: profile || state.profile, route: undefined, guidance: undefined, error: undefined, rerouting: false });
      if (!position) {
        set({ phase: 'locating' });
        return;
      }
      await route(false);
    },
    retry() {
      return route(false);
    },
    stop() {
      ask++;
      guidance = undefined;
      set({ phase: 'idle', destination: undefined, route: undefined, guidance: undefined, error: undefined, rerouting: false });
    },
  };
}
