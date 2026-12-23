// Place search on a Nominatim-compatible service: the places that match a text, nearest first
// when the position is known, in the language shown.
import type { FetchLike, MapConfig } from './config';
import { type LatLng, distance } from './geo';

export interface Place extends LatLng {
  /** A stable id: the service's, or the point's. */
  id: string;
  /** Its short name ("Bến Thành Market"). */
  name: string;
  /** The rest of its address, for the second line. */
  detail: string;
}

interface NominatimResult {
  osm_type?: string;
  osm_id?: number;
  place_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
}

/** The search URL. `near` asks for results around a position first (a box about 50 km wide). */
export function searchRequestUrl(config: MapConfig, query: string, language: string, near?: LatLng, limit = 8): string {
  let url = `${config.searchUrl}/search?format=jsonv2&limit=${limit}&q=${encodeURIComponent(query.trim())}&accept-language=${encodeURIComponent(language)}`;
  if (near) {
    const d = 0.25;
    url += `&viewbox=${(near.lon - d).toFixed(4)},${(near.lat + d).toFixed(4)},${(near.lon + d).toFixed(4)},${(near.lat - d).toFixed(4)}`;
  }
  return url;
}

/** A place id from a point, for places that come without one (sent from the phone, dropped on the map). */
export function pointId(p: LatLng): string {
  return `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
}

/** Reads a Nominatim answer into places, nearest to `near` first when given. */
export function parseNominatim(json: unknown, near?: LatLng): Place[] {
  if (!Array.isArray(json)) return [];
  const places: Place[] = [];
  for (const r of json as NominatimResult[]) {
    const lat = Number(r.lat);
    const lon = Number(r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const full = r.display_name || '';
    const parts = full.split(', ');
    const name = r.name || parts[0] || '';
    const detail = parts.filter((p, i) => !(i === 0 && p === name)).slice(0, 3).join(', ');
    const id = r.osm_type && r.osm_id ? `${r.osm_type}/${r.osm_id}` : pointId({ lat, lon });
    places.push({ id, name: name || full, detail, lat, lon });
  }
  if (near) places.sort((a, b) => distance(near, a) - distance(near, b));
  return places;
}

/** Searches for places. An empty text finds nothing without asking. */
export async function searchPlaces(
  fetcher: FetchLike,
  config: MapConfig,
  query: string,
  language: string,
  near?: LatLng,
): Promise<Place[]> {
  if (!query.trim()) return [];
  const res = await fetcher(searchRequestUrl(config, query, language, near));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseNominatim(await res.json(), near);
}
