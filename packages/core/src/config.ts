// Where the map, the routes and the search come from: open data only, every server replaceable by
// a self-hosted one. The defaults are the OpenStreetMap community's public servers, which are
// for light use under their usage policies: a release with many users points these at its own.

/** How a route is travelled. */
export type Profile = 'car' | 'bike' | 'foot';

export const PROFILES: readonly Profile[] = ['car', 'bike', 'foot'];

export interface MapConfig {
  /** Raster tiles: `{z}`, `{x}`, `{y}`, and `{s}` for a subdomain. */
  tileUrl: string;
  /** The letters `{s}` takes, empty for none. */
  tileSubdomains: string;
  /** The highest zoom the tile server has. */
  maxZoom: number;
  /** The credit shown on the map, always. */
  attribution: string;
  /**
   * An OSRM-compatible route service: `{profile}` and `{coords}` (`lon,lat;lon,lat`) are filled
   * in. Valhalla's OSRM-compatible output and a self-hosted OSRM both answer this.
   */
  routeUrl: string;
  /** The name each profile has in `routeUrl`. */
  profileNames: Record<Profile, string>;
  /** A Nominatim-compatible search service (`/search` and `/reverse` under it). */
  searchUrl: string;
}

/** OpenStreetMap's credit, as its licence asks: on the map, readable, linking to the copyright page where there are links. */
export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';
export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

export const DEFAULT_CONFIG: MapConfig = {
  tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileSubdomains: '',
  maxZoom: 19,
  attribution: OSM_ATTRIBUTION,
  // FOSSGIS's public OSRM servers, one per profile (the ones openstreetmap.org's directions use)
  routeUrl: 'https://routing.openstreetmap.de/routed-{profile}/route/v1/driving/{coords}',
  profileNames: { car: 'car', bike: 'bike', foot: 'foot' },
  searchUrl: 'https://nominatim.openstreetmap.org',
};

/** The defaults with some values replaced (from an app's settings or build variables). */
export function makeConfig(overrides: Partial<MapConfig> = {}): MapConfig {
  const out: MapConfig = { ...DEFAULT_CONFIG, profileNames: { ...DEFAULT_CONFIG.profileNames } };
  for (const key of Object.keys(overrides) as (keyof MapConfig)[]) {
    const value = overrides[key];
    if (value !== undefined && value !== '') (out as unknown as Record<string, unknown>)[key] = value;
  }
  return out;
}

/** The part of a `fetch` response the clients read: the band's request API is wrapped to look like it. */
export interface FetchResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

/** `fetch`, or the band's request API wrapped as it. */
export type FetchLike = (url: string, init?: { headers?: Record<string, string>; signal?: unknown }) => Promise<FetchResponse>;
