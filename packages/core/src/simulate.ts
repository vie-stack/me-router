// Positions along a route at a steady speed: for tests, the screenshots and `?simulate` in the
// dev server, where no one walks the route.
import { type LatLng, bearing, lerp } from './geo';
import type { Fix } from './guidance';

/** The position `metres` along a line. */
export function pointAlong(points: LatLng[], along: number[], metres: number): { point: LatLng; heading: number } {
  if (points.length < 2) return { point: points[0] || { lat: 0, lon: 0 }, heading: 0 };
  let i = 1;
  while (i < along.length - 1 && along[i] < metres) i++;
  const a = points[i - 1];
  const b = points[i];
  const len = along[i] - along[i - 1];
  const t = len > 0 ? Math.max(0, Math.min(1, (metres - along[i - 1]) / len)) : 0;
  return { point: lerp(a, b, t), heading: bearing(a, b) };
}

/** A fix every `stepSeconds` along a route at `speed` metres a second, from `start` metres. */
export function* simulateFixes(
  route: { points: LatLng[]; along: number[] },
  speed: number,
  stepSeconds = 1,
  start = 0,
): Generator<Fix> {
  const total = route.along[route.along.length - 1] || 0;
  let time = 0;
  for (let m = start; ; m += speed * stepSeconds) {
    const at = pointAlong(route.points, route.along, Math.min(m, total));
    yield { ...at.point, heading: at.heading, speed, accuracy: 5, time: (time += stepSeconds * 1000) };
    if (m >= total) return;
  }
}
