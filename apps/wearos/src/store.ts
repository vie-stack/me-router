// The app's state: the screen shown, the trip (the core's navigation), the position, the places
// kept and the map's view. Screens read these signals and call these actions.
import {
  type Fix,
  type LatLng,
  type Place,
  type PlacesData,
  type Profile,
  PROFILES,
  VIBRATION,
  clampZoom,
  createNavigation,
  createPlaces,
  makeConfig,
} from '@me-router/core';
import { createSignal } from 'solid-js';
import { vibrate } from './watch';

/** The servers, from the build's variables (`.env.local`, see the README), else OpenStreetMap's. */
export const config = makeConfig({
  tileUrl: import.meta.env.VITE_TILE_URL,
  tileSubdomains: import.meta.env.VITE_TILE_SUBDOMAINS,
  routeUrl: import.meta.env.VITE_ROUTE_URL,
  searchUrl: import.meta.env.VITE_SEARCH_URL,
  maxZoom: import.meta.env.VITE_TILE_MAX_ZOOM ? Number(import.meta.env.VITE_TILE_MAX_ZOOM) : undefined,
});

export type Screen = 'home' | 'menu' | 'search' | 'place' | 'guide';

const [screen, setScreen] = createSignal<Screen>('home');
const history: Screen[] = [];
export { screen };

/** Shows a screen; Back comes back here. */
export function go(next: Screen): void {
  if (next === screen()) return;
  history.push(screen());
  setScreen(next);
}

/** Goes back a screen; false on the map, where Back leaves the app. */
export function back(): boolean {
  const prev = history.pop();
  if (!prev) return false;
  setScreen(prev);
  return true;
}

/** Shows a screen with nothing to go back to but the map. */
export function reset(next: Screen): void {
  history.length = 0;
  if (next !== 'home') history.push('home');
  setScreen(next);
}

// --- the position

const [position, setPositionSignal] = createSignal<Fix | undefined>(undefined);
const [locationOff, setLocationOff] = createSignal(false);
export { position, locationOff, setLocationOff };

// --- the trip

const storage = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      // no storage: kept until the app closes
    }
  },
};

const PROFILE_KEY = 'me-router:profile';
const savedProfile = storage.get(PROFILE_KEY) as Profile | null;
const [profile, setProfileSignal] = createSignal<Profile>(savedProfile && PROFILES.indexOf(savedProfile) >= 0 ? savedProfile : 'car');
export { profile };

/** The next way to travel (car, bike, walk, car...). */
export function nextProfile(): void {
  const p = PROFILES[(PROFILES.indexOf(profile()) + 1) % PROFILES.length];
  storage.set(PROFILE_KEY, p);
  setProfileSignal(p);
}

export const navigation = createNavigation({
  fetcher: (url, init) => fetch(url, init as RequestInit),
  config,
  onChange: (s) => setTrip(s),
  onAlert: (a) => vibrate(VIBRATION[a]),
});
const [trip, setTrip] = createSignal(navigation.state);
export { trip };

/** A new position from the location source. */
export function setPosition(fix: Fix): void {
  setLocationOff(false);
  setPositionSignal(fix);
  navigation.setPosition(fix);
}

/** Starts the trip to a place, and shows the guidance. */
export function startTrip(place: Place): void {
  places.addRecent(place);
  setPlaces(places.data);
  void navigation.start(place, profile());
  reset('guide');
}

/** Ends the trip and shows the map. */
export function endTrip(): void {
  navigation.stop();
  reset('home');
}

// --- places

export const places = createPlaces(storage);
const [placesData, setPlaces] = createSignal<PlacesData>(places.data);
export { placesData };
void places.load().then(setPlaces);

export function toggleSaved(place: Place): void {
  setPlaces(places.toggleSaved(place));
}

/** The place being looked at (from search, saved, recent or the phone). */
const [selected, setSelected] = createSignal<Place | undefined>(undefined);
export { selected };
export function openPlace(place: Place): void {
  setSelected(place);
  go('place');
}

/** The last destination the phone sent, offered first in the menu. */
const [fromPhone, setFromPhone] = createSignal<Place | undefined>(undefined);
export { fromPhone, setFromPhone };

// --- the map's view

const [zoom, setZoomSignal] = createSignal(16);
const [follow, setFollow] = createSignal(true);
const [center, setCenter] = createSignal<LatLng | undefined>(undefined);
export { zoom, follow, setFollow, center, setCenter };

/** Zooms by whole steps, within what the tile server has. */
export function zoomBy(steps: number): void {
  setZoomSignal(clampZoom(zoom() + steps, config.maxZoom));
}
