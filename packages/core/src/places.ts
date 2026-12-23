// The places kept on the wrist: the saved ones (in the order saved) and the recent destinations
// (newest first, at most 10), in any string store (the WebView's localStorage, the band's storage).
import { isLatLng } from './geo';
import type { Place } from './search';

/** A store of strings: `localStorage`, or the band's storage wrapped as it. */
export interface KeyValue {
  get(key: string): string | null | undefined | Promise<string | null | undefined>;
  set(key: string, value: string): void | Promise<void>;
}

export interface PlacesData {
  version: 1;
  saved: Place[];
  recent: Place[];
}

export const PLACES_KEY = 'me-router:places';
export const MAX_RECENT = 10;

const empty = (): PlacesData => ({ version: 1, saved: [], recent: [] });

const isPlace = (p: unknown): p is Place =>
  isLatLng(p) && typeof (p as Place).id === 'string' && typeof (p as Place).name === 'string';

/** Reads the kept places from a string; anything unreadable is an empty list. */
export function parsePlaces(text: string | null | undefined): PlacesData {
  if (!text) return empty();
  try {
    const data = JSON.parse(text) as Partial<PlacesData>;
    if (data.version !== 1) return empty();
    const clean = (list: unknown) =>
      (Array.isArray(list) ? list.filter(isPlace) : []).map((p) => ({ id: p.id, name: p.name, detail: p.detail || '', lat: p.lat, lon: p.lon }));
    return { version: 1, saved: clean(data.saved), recent: clean(data.recent).slice(0, MAX_RECENT) };
  } catch {
    return empty();
  }
}

/** The places with `place` saved (at the end), or unsaved when it was. */
export function toggleSaved(data: PlacesData, place: Place): PlacesData {
  const has = data.saved.some((p) => p.id === place.id);
  return { ...data, saved: has ? data.saved.filter((p) => p.id !== place.id) : [...data.saved, place] };
}

/** Whether a place is saved. */
export function isSaved(data: PlacesData, place: Pick<Place, 'id'>): boolean {
  return data.saved.some((p) => p.id === place.id);
}

/** The places with `place` as the newest recent destination. */
export function addRecent(data: PlacesData, place: Place): PlacesData {
  return { ...data, recent: [place, ...data.recent.filter((p) => p.id !== place.id)].slice(0, MAX_RECENT) };
}

/** Loads and keeps the places in a store. */
export function createPlaces(store: KeyValue) {
  let data = empty();
  let changed = false;
  const save = () => store.set(PLACES_KEY, JSON.stringify(data));
  return {
    /** Reads the kept places; changes made while it read are kept on top of them. */
    async load(): Promise<PlacesData> {
      const kept = parsePlaces(await store.get(PLACES_KEY));
      if (!changed) {
        data = kept;
        return data;
      }
      const has = (list: Place[], p: Place) => list.some((q) => q.id === p.id);
      data = {
        version: 1,
        saved: [...kept.saved, ...data.saved.filter((p) => !has(kept.saved, p))],
        recent: [...data.recent, ...kept.recent.filter((p) => !has(data.recent, p))].slice(0, MAX_RECENT),
      };
      void save();
      return data;
    },
    get data() {
      return data;
    },
    toggleSaved(place: Place) {
      changed = true;
      data = toggleSaved(data, place);
      void save();
      return data;
    },
    addRecent(place: Place) {
      changed = true;
      data = addRecent(data, place);
      void save();
      return data;
    },
  };
}
