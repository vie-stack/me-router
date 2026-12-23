// Web Mercator, as raster map tiles use it: a point to "world pixels" at a zoom, the tiles that
// cover a screen, and a route's line on that screen. The same math draws the map on the watch
// (image nodes) and on the band (image elements and a canvas).
import type { LatLng } from './geo';

/** A tile's size in world pixels. */
export const TILE_SIZE = 256;

/** Web Mercator stops here: the map is a square. */
export const MAX_LATITUDE = 85.05112878;

/** A point in world pixels at a zoom: 0,0 is the north-west corner, 256 * 2^zoom the far one. */
export interface WorldPoint {
  x: number;
  y: number;
}

/** A point to world pixels at `zoom`. */
export function project(p: LatLng, zoom: number): WorldPoint {
  const size = TILE_SIZE * 2 ** zoom;
  const lat = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, p.lat));
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((p.lon + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

/** World pixels at `zoom` back to a point. */
export function unproject(w: WorldPoint, zoom: number): LatLng {
  const size = TILE_SIZE * 2 ** zoom;
  const lon = (w.x / size) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * w.y) / size;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lon };
}

/** Metres a world pixel covers at a latitude and zoom. */
export function metresPerPixel(lat: number, zoom: number): number {
  return (Math.cos((lat * Math.PI) / 180) * 2 * Math.PI * 6378137) / (TILE_SIZE * 2 ** zoom);
}

/** A tile on the screen: its address, its URL and where its top-left corner is drawn. */
export interface ScreenTile {
  /** `z/x/y`: a stable key for a list of nodes. */
  key: string;
  z: number;
  x: number;
  y: number;
  url: string;
  left: number;
  top: number;
}

/** What a map view shows: its centre, its zoom and its size in screen pixels. */
export interface View {
  center: LatLng;
  zoom: number;
  width: number;
  height: number;
}

/** The lowest and highest zoom the map offers. */
export const MIN_ZOOM = 3;
export const MAX_ZOOM = 19;

/** A zoom kept between {@link MIN_ZOOM} and {@link MAX_ZOOM}, whole. */
export function clampZoom(zoom: number, max = MAX_ZOOM): number {
  return Math.max(MIN_ZOOM, Math.min(max, Math.round(zoom)));
}

/**
 * A tile URL from a template with `{z}`, `{x}`, `{y}` and optionally `{s}` (a subdomain from
 * `subdomains`, picked by the tile so a tile always comes from the same one and is cached once).
 */
export function tileUrl(template: string, z: number, x: number, y: number, subdomains = ''): string {
  const s = subdomains ? subdomains[Math.abs(x + y) % subdomains.length] : '';
  return template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)).replace('{s}', s);
}

/** The tiles that cover a view, with where each is drawn, the centre tile first. */
export function tilesFor(view: View, template: string, subdomains = ''): ScreenTile[] {
  const z = Math.round(view.zoom);
  const center = project(view.center, z);
  const left = center.x - view.width / 2;
  const top = center.y - view.height / 2;
  const count = 2 ** z;
  const x0 = Math.floor(left / TILE_SIZE);
  const y0 = Math.max(0, Math.floor(top / TILE_SIZE));
  const x1 = Math.floor((left + view.width - 1) / TILE_SIZE);
  const y1 = Math.min(count - 1, Math.floor((top + view.height - 1) / TILE_SIZE));
  const cx = Math.floor(center.x / TILE_SIZE);
  const cy = Math.floor(center.y / TILE_SIZE);
  const tiles: { tile: ScreenTile; far: number }[] = [];
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      // the world goes round east and west
      const wx = ((tx % count) + count) % count;
      const tile: ScreenTile = {
        key: `${z}/${tx}/${ty}`,
        z,
        x: wx,
        y: ty,
        url: tileUrl(template, z, wx, ty, subdomains),
        left: Math.round(tx * TILE_SIZE - left),
        top: Math.round(ty * TILE_SIZE - top),
      };
      tiles.push({ tile, far: Math.abs(tx - cx) + Math.abs(ty - cy) });
    }
  }
  return tiles.sort((a, b) => a.far - b.far).map((t) => t.tile);
}

/** A point of the view on the screen, in pixels from its top-left corner. */
export function toScreen(view: View, p: LatLng): WorldPoint {
  const z = view.zoom;
  const c = project(view.center, z);
  const w = project(p, z);
  return { x: w.x - c.x + view.width / 2, y: w.y - c.y + view.height / 2 };
}

/** A screen point of the view back to a point on the Earth. */
export function fromScreen(view: View, s: WorldPoint): LatLng {
  const c = project(view.center, view.zoom);
  return unproject({ x: c.x + s.x - view.width / 2, y: c.y + s.y - view.height / 2 }, view.zoom);
}

/** The view's centre moved by a drag of `dx`, `dy` screen pixels (the map follows the finger). */
export function panBy(view: View, dx: number, dy: number): LatLng {
  return fromScreen(view, { x: view.width / 2 - dx, y: view.height / 2 - dy });
}

/**
 * A line on the view's screen, with the points too close together to see dropped (under
 * `minStep` pixels), so a long route draws quickly on a small screen. Parts far off the screen
 * are kept: the canvas clips them.
 */
export function lineOnScreen(view: View, points: LatLng[], minStep = 1.5): WorldPoint[] {
  const out: WorldPoint[] = [];
  let last: WorldPoint | undefined;
  for (let i = 0; i < points.length; i++) {
    const s = toScreen(view, points[i]);
    if (last && i < points.length - 1 && Math.abs(s.x - last.x) + Math.abs(s.y - last.y) < minStep) continue;
    out.push(s);
    last = s;
  }
  return out;
}

/** The highest zoom at which every point fits in the view, with `margin` pixels around. */
export function zoomToFit(points: LatLng[], width: number, height: number, margin = 24, max = 17): number {
  if (points.length < 2) return max;
  for (let z = max; z > MIN_ZOOM; z--) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of points) {
      const w = project(p, z);
      minX = Math.min(minX, w.x);
      minY = Math.min(minY, w.y);
      maxX = Math.max(maxX, w.x);
      maxY = Math.max(maxY, w.y);
    }
    if (maxX - minX <= width - 2 * margin && maxY - minY <= height - 2 * margin) return z;
  }
  return MIN_ZOOM;
}
