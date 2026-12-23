// Turn-by-turn guidance: each position is put on the route, and the state says which maneuver
// comes next, how far it is, the road it leads onto, what is left, and when to buzz the wrist
// (once to get ready, once at the turn). Off the route twice in a row: the app asks for a new one.
import type { Profile } from './config';
import { type LatLng, distance, nearestOnSegment } from './geo';
import type { Route, Step } from './route';

/** A position from the watch's location (or a phone, or a simulation). */
export interface Fix extends LatLng {
  /** The fix's radius of uncertainty in metres. */
  accuracy?: number;
  /** Metres a second, when the source knows. */
  speed?: number;
  /** Degrees from north, when the source knows. */
  heading?: number;
  /** Milliseconds since 1970. */
  time?: number;
}

/** A moment the wrist is told about. */
export type Alert = 'prepare' | 'now' | 'arrived' | 'offRoute';

export interface GuidanceState {
  status: 'navigating' | 'offRoute' | 'arrived';
  /** The index of the next maneuver's step in `route.steps`. */
  stepIndex: number;
  /** The next maneuver. */
  next: Step;
  /** The one after, when it comes soon after the next (shown small: "Then turn left"). */
  after?: Step;
  /** Metres to the next maneuver. */
  distanceToNext: number;
  /** Metres to the end. */
  distanceRemaining: number;
  /** Seconds to the end, at the route's own speeds. */
  timeRemaining: number;
  /** The road being travelled now. */
  road: string;
  /** The position put on the route (the position itself when off it). */
  snapped: LatLng;
  /** Metres from the start, along the route. */
  progress: number;
  /** What to tell the wrist now, once; undefined most of the time. */
  alert?: Alert;
}

export interface GuidanceOptions {
  /** Metres before a maneuver to get ready (buzz once). Default by profile. */
  prepareDistance?: number;
  /** Metres before a maneuver to act (buzz twice). Default by profile. */
  nowDistance?: number;
  /** Metres from the route that count as off it (or 1.5 times the fix's accuracy when larger). */
  offRouteDistance?: number;
  /** Metres from the end that count as arrived. */
  arriveDistance?: number;
}

/** The distances guidance uses for each way to travel: the faster, the earlier. */
export const ALERT_DISTANCES: Record<Profile, { prepare: number; now: number; offRoute: number; arrive: number }> = {
  car: { prepare: 300, now: 60, offRoute: 45, arrive: 30 },
  bike: { prepare: 150, now: 30, offRoute: 35, arrive: 20 },
  foot: { prepare: 60, now: 15, offRoute: 30, arrive: 15 },
};

/** A "then" maneuver is shown when it comes within this many metres after the next one. */
const THEN_WITHIN = 120;
/** A prepare alert is seconds ahead at the current speed, when that is further than the distance. */
const PREPARE_SECONDS = 15;

export interface Guidance {
  readonly route: Route;
  /** Puts a position on the route and returns where it stands. */
  update(fix: Fix): GuidanceState;
  /** The last state, before any update the start of the route. */
  readonly state: GuidanceState;
}

/** Starts guidance along a route. */
export function createGuidance(route: Route, options: GuidanceOptions = {}): Guidance {
  const base = ALERT_DISTANCES[route.profile];
  const prepareAt = options.prepareDistance ?? base.prepare;
  const nowAt = options.nowDistance ?? base.now;
  const offAt = options.offRouteDistance ?? base.offRoute;
  const arriveAt = options.arriveDistance ?? base.arrive;
  const total = route.along[route.along.length - 1] || 0;
  const steps = route.steps;
  // the most alerted for each step: 0 none, 1 prepare, 2 now
  const alerted: number[] = steps.map(() => 0);
  let segment = 0;
  let progress = 0;
  let offCount = 0;
  let arrived = false;
  let offAlerted = false;

  const nextIndex = (at: number) => {
    for (let i = 1; i < steps.length; i++) if (steps[i].at > at + 3) return i;
    return steps.length - 1;
  };

  const make = (snapped: LatLng, status: GuidanceState['status'], alert?: Alert): GuidanceState => {
    const i = Math.max(0, nextIndex(progress));
    const next = steps[i];
    const after = steps[i + 1];
    const distanceToNext = Math.max(0, next.at - progress);
    const distanceRemaining = Math.max(0, total - progress);
    return {
      status,
      stepIndex: i,
      next,
      after: after && after.at - next.at <= THEN_WITHIN ? after : undefined,
      distanceToNext,
      distanceRemaining,
      timeRemaining: total > 0 ? (route.duration * distanceRemaining) / total : 0,
      road: steps[Math.max(0, i - 1)]?.name || '',
      snapped,
      progress,
      alert,
    };
  };

  let state = make(route.points[0] || { lat: 0, lon: 0 }, 'navigating');

  const update = (fix: Fix): GuidanceState => {
    if (arrived) return (state = { ...state, alert: undefined });
    const pts = route.points;
    if (pts.length < 2) return (state = make(fix, 'navigating'));
    // the nearest segment, from a little behind the last one onward: a route that passes the
    // same street twice is followed in order
    let best = { index: segment, hit: nearestOnSegment(fix, pts[segment], pts[segment + 1]) };
    for (let i = 0; i < pts.length - 1; i++) {
      if (route.along[i + 1] < progress - 50) continue;
      const hit = nearestOnSegment(fix, pts[i], pts[i + 1]);
      if (hit.distance < best.hit.distance - 0.01) best = { index: i, hit };
    }
    const limit = Math.max(offAt, (fix.accuracy || 0) * 1.5);
    if (best.hit.distance > limit) {
      offCount++;
      if (offCount >= 2) {
        const alert = offAlerted ? undefined : 'offRoute';
        offAlerted = true;
        return (state = make(fix, 'offRoute', alert));
      }
      return (state = { ...state, alert: undefined });
    }
    offCount = 0;
    offAlerted = false;
    segment = best.index;
    const segLength = route.along[segment + 1] - route.along[segment];
    progress = route.along[segment] + segLength * best.hit.t;

    if (total - progress <= arriveAt || distance(fix, pts[pts.length - 1]) <= arriveAt) {
      arrived = true;
      progress = total;
      return (state = make(pts[pts.length - 1], 'arrived', 'arrived'));
    }

    const s = make(best.hit.point, 'navigating');
    const i = s.stepIndex;
    let alert: Alert | undefined;
    // the arrival is told by `arrived`, not by a turn alert
    if (steps[i].maneuver.kind !== 'arrive') {
      const early = Math.max(prepareAt, (fix.speed || 0) * PREPARE_SECONDS);
      if (s.distanceToNext <= nowAt && alerted[i] < 2) {
        alerted[i] = 2;
        alert = 'now';
      } else if (s.distanceToNext <= early && alerted[i] < 1) {
        alerted[i] = 1;
        alert = 'prepare';
      }
    }
    return (state = { ...s, alert });
  };

  return {
    route,
    update,
    get state() {
      return state;
    },
  };
}

/** How each alert buzzes, in milliseconds on and off: for `navigator.vibrate` and the band's vibrator. */
export const VIBRATION: Record<Alert, number[]> = {
  prepare: [200],
  now: [300, 150, 300],
  arrived: [500, 200, 150, 200, 150],
  offRoute: [100, 100, 100],
};
