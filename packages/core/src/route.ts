// A route from an OSRM-compatible service, read into what guidance needs: one line for the whole
// route, and its steps, each with the maneuver that starts it and where on the line it is.
import { type FetchLike, type MapConfig, type Profile } from './config';
import { type LatLng, decodePolyline, distance, isLatLng } from './geo';

/** Which way a maneuver goes. */
export type Direction =
  | 'straight'
  | 'slight-left'
  | 'left'
  | 'sharp-left'
  | 'slight-right'
  | 'right'
  | 'sharp-right'
  | 'uturn';

/** What a maneuver is. */
export type ManeuverKind =
  | 'depart'
  | 'arrive'
  | 'turn'
  | 'continue'
  | 'merge'
  | 'ramp-on'
  | 'ramp-off'
  | 'fork'
  | 'end-of-road'
  | 'roundabout'
  | 'roundabout-exit';

export interface Maneuver {
  kind: ManeuverKind;
  direction: Direction;
  /** The exit to take at a roundabout, from 1. */
  exit?: number;
  location: LatLng;
}

/** A step: a maneuver, then the road after it. */
export interface Step {
  maneuver: Maneuver;
  /** The road's name after the maneuver, or its number ("QL1A"), or empty. */
  name: string;
  /** The step's length in metres. */
  distance: number;
  /** The step's time in seconds. */
  duration: number;
  /** Where the maneuver is along the route, in metres from the start. */
  at: number;
}

export interface Route {
  profile: Profile;
  /** The whole route's line. */
  points: LatLng[];
  /** Metres from the start to each point of `points`. */
  along: number[];
  steps: Step[];
  distance: number;
  duration: number;
}

const DIRECTIONS: Record<string, Direction> = {
  straight: 'straight',
  'slight left': 'slight-left',
  left: 'left',
  'sharp left': 'sharp-left',
  'slight right': 'slight-right',
  right: 'right',
  'sharp right': 'sharp-right',
  uturn: 'uturn',
};

const KINDS: Record<string, ManeuverKind> = {
  depart: 'depart',
  arrive: 'arrive',
  turn: 'turn',
  'new name': 'continue',
  continue: 'continue',
  merge: 'merge',
  'on ramp': 'ramp-on',
  'off ramp': 'ramp-off',
  fork: 'fork',
  'end of road': 'end-of-road',
  roundabout: 'roundabout',
  rotary: 'roundabout',
  'roundabout turn': 'turn',
  'exit roundabout': 'roundabout-exit',
  'exit rotary': 'roundabout-exit',
  // a lane change or a notice keeps the way: guidance passes it
  'use lane': 'continue',
  notification: 'continue',
};

/** An error from the route service, with a key the apps translate (`errors.<code>`). */
export class RouteError extends Error {
  code: 'network' | 'noRoute' | 'server';
  constructor(code: RouteError['code'], message: string) {
    super(message);
    this.code = code;
    this.name = 'RouteError';
  }
}

interface OsrmManeuver {
  type?: string;
  modifier?: string;
  exit?: number;
  location?: [number, number];
}
interface OsrmStep {
  name?: string;
  ref?: string;
  distance?: number;
  duration?: number;
  geometry?: string;
  maneuver?: OsrmManeuver;
}
interface OsrmRoute {
  distance?: number;
  duration?: number;
  geometry?: string;
  legs?: { steps?: OsrmStep[] }[];
}

/** The service's URL for a route through `points`. */
export function routeRequestUrl(config: MapConfig, profile: Profile, points: LatLng[]): string {
  const coords = points.map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
  return (
    config.routeUrl.replace('{profile}', config.profileNames[profile]).replace('{coords}', coords) +
    '?overview=full&geometries=polyline6&steps=true&alternatives=false'
  );
}

/**
 * Reads an OSRM answer (`geometries=polyline6`, `steps=true`) into a {@link Route}. Throws a
 * {@link RouteError} when it has no route.
 */
export function parseOsrmRoute(json: unknown, profile: Profile): Route {
  const body = json as { code?: string; message?: string; routes?: OsrmRoute[] };
  if (!body || typeof body !== 'object') throw new RouteError('server', 'Not a route answer');
  if (body.code !== 'Ok' || !body.routes || !body.routes.length) {
    const noRoute = body.code === 'NoRoute' || body.code === 'NoSegment' || (body.code === 'Ok' && !body.routes?.length);
    throw new RouteError(noRoute ? 'noRoute' : 'server', body.message || body.code || 'No route');
  }
  const r = body.routes[0];
  const points: LatLng[] = [];
  const steps: Step[] = [];
  // the steps' lines, joined: each step's first point is the last one of the step before
  for (const leg of r.legs || []) {
    for (const s of leg.steps || []) {
      const line = s.geometry ? decodePolyline(s.geometry, 6) : [];
      const m = s.maneuver || {};
      const loc = m.location && m.location.length === 2 ? { lat: m.location[1], lon: m.location[0] } : line[0];
      const start = points.length ? points.length - 1 : 0;
      for (let i = points.length ? 1 : 0; i < line.length; i++) points.push(line[i]);
      if (!points.length && loc) points.push(loc);
      steps.push({
        maneuver: {
          kind: KINDS[m.type || ''] || 'turn',
          direction: DIRECTIONS[m.modifier || ''] || 'straight',
          exit: typeof m.exit === 'number' ? m.exit : undefined,
          location: isLatLng(loc) ? loc : points[start],
        },
        name: s.name || s.ref || '',
        distance: s.distance || 0,
        duration: s.duration || 0,
        at: start,
      });
    }
  }
  // a route without steps (some servers): the overview line, arriving at its end
  if (!points.length && r.geometry) points.push(...decodePolyline(r.geometry, 6));
  const along: number[] = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + distance(points[i - 1], points[i]));
  // `at` held a point index: now the metres there
  for (const step of steps) step.at = along[Math.min(step.at, along.length - 1)] || 0;
  if (!steps.length && points.length) {
    const end = points[points.length - 1];
    steps.push({ maneuver: { kind: 'depart', direction: 'straight', location: points[0] }, name: '', distance: along[along.length - 1], duration: r.duration || 0, at: 0 });
    steps.push({ maneuver: { kind: 'arrive', direction: 'straight', location: end }, name: '', distance: 0, duration: 0, at: along[along.length - 1] });
  }
  return {
    profile,
    points,
    along,
    steps,
    distance: r.distance ?? along[along.length - 1] ?? 0,
    duration: r.duration ?? 0,
  };
}

/** Asks the route service for a route from `from` to `to`. */
export async function fetchRoute(
  fetcher: FetchLike,
  config: MapConfig,
  profile: Profile,
  from: LatLng,
  to: LatLng,
): Promise<Route> {
  let res;
  try {
    res = await fetcher(routeRequestUrl(config, profile, [from, to]));
  } catch (e) {
    throw new RouteError('network', e instanceof Error ? e.message : String(e));
  }
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new RouteError('server', `HTTP ${res.status}`);
  }
  // OSRM answers 400 with a code for "no route": read it before the status
  return parseOsrmRoute(json, profile);
}
