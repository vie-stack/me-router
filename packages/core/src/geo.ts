// Points on the Earth and the few measures guidance needs: distances, bearings, the nearest point
// of a line, and the encoded polylines a route comes in.

/** A point on the Earth, in degrees. */
export interface LatLng {
  lat: number;
  lon: number;
}

/** The Earth's mean radius in metres. */
export const EARTH_RADIUS = 6371008.8;

const RAD = Math.PI / 180;

/** The great-circle distance between two points, in metres. */
export function distance(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** The initial bearing from `a` to `b`, in degrees clockwise from north (0 to 360). */
export function bearing(a: LatLng, b: LatLng): number {
  const φ1 = a.lat * RAD;
  const φ2 = b.lat * RAD;
  const dλ = (b.lon - a.lon) * RAD;
  const y = Math.sin(dλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(dλ);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

/** The point `metres` from `from` along `bearingDeg`. */
export function destinationPoint(from: LatLng, bearingDeg: number, metres: number): LatLng {
  const δ = metres / EARTH_RADIUS;
  const θ = bearingDeg * RAD;
  const φ1 = from.lat * RAD;
  const λ1 = from.lon * RAD;
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return { lat: φ2 / RAD, lon: ((λ2 / RAD + 540) % 360) - 180 };
}

/** The point at `t` (0 to 1) of the way from `a` to `b`, along the straight line in degrees. */
export function lerp(a: LatLng, b: LatLng, t: number): LatLng {
  return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
}

/** Where a point falls on a segment: the nearest point, how far along (0 to 1), how far away (m). */
export interface SegmentHit {
  point: LatLng;
  t: number;
  distance: number;
}

/**
 * The nearest point of segment `a`-`b` to `p`. Flat-Earth around `p` (metres east and north),
 * which is exact enough for the length of a street.
 */
export function nearestOnSegment(p: LatLng, a: LatLng, b: LatLng): SegmentHit {
  const kx = Math.cos(p.lat * RAD) * RAD * EARTH_RADIUS;
  const ky = RAD * EARTH_RADIUS;
  const ax = (a.lon - p.lon) * kx;
  const ay = (a.lat - p.lat) * ky;
  const bx = (b.lon - p.lon) * kx;
  const by = (b.lat - p.lat) * ky;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
  const x = ax + dx * t;
  const y = ay + dy * t;
  return { point: lerp(a, b, t), t, distance: Math.sqrt(x * x + y * y) };
}

/**
 * Decodes an encoded polyline (the format OSRM and Valhalla answer with) into points.
 * `precision` is 5 for `polyline`, 6 for `polyline6`.
 */
export function decodePolyline(encoded: string, precision = 5): LatLng[] {
  const factor = 10 ** precision;
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lon = 0;
  const next = (): number => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += next();
    lon += next();
    points.push({ lat: lat / factor, lon: lon / factor });
  }
  return points;
}

/** Encodes points as a polyline (the inverse of {@link decodePolyline}), for tests and messages. */
export function encodePolyline(points: LatLng[], precision = 5): string {
  const factor = 10 ** precision;
  let out = '';
  let lastLat = 0;
  let lastLon = 0;
  const put = (value: number) => {
    let v = value < 0 ? ~(value << 1) : value << 1;
    while (v >= 0x20) {
      out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    out += String.fromCharCode(v + 63);
  };
  for (const p of points) {
    const lat = Math.round(p.lat * factor);
    const lon = Math.round(p.lon * factor);
    put(lat - lastLat);
    put(lon - lastLon);
    lastLat = lat;
    lastLon = lon;
  }
  return out;
}

/** The length of a line in metres. */
export function lineLength(points: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  return total;
}

/** Whether a value is a usable latitude and longitude. */
export function isLatLng(value: unknown): value is LatLng {
  if (!value || typeof value !== 'object') return false;
  const { lat, lon } = value as LatLng;
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  );
}
