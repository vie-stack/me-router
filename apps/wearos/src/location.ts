// Where the watch is: the WebView's geolocation (the watch's GPS, or the phone's through Wear OS),
// asked once the app starts. `?simulate` in the dev server walks the route instead, a fix a second,
// from `?at=lat,lon` (else Hồ Chí Minh City's Opera House) until there is one.
import { type Fix, type Profile, pointAlong } from '@me-router/core';
import { params } from './env';
import { navigation, setLocationOff, setPosition } from './store';

const SPEED: Record<Profile, number> = { car: 11, bike: 5, foot: 1.4 };

export function startLocation(): void {
  if (params.has('simulate')) {
    simulate();
    return;
  }
  if (!('geolocation' in navigator)) {
    setLocationOff(true);
    return;
  }
  navigator.geolocation.watchPosition(
    (p) =>
      setPosition({
        lat: p.coords.latitude,
        lon: p.coords.longitude,
        accuracy: p.coords.accuracy,
        speed: p.coords.speed ?? undefined,
        heading: p.coords.heading ?? undefined,
        time: p.timestamp,
      }),
    () => setLocationOff(true),
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 },
  );
}

function simulate(): void {
  const at = (params.get('at') || '10.77651,106.70303').split(',').map(Number);
  let fix: Fix = { lat: at[0], lon: at[1], accuracy: 5 };
  let route = navigation.state.route;
  let metres = 0;
  setPosition(fix);
  setInterval(() => {
    const s = navigation.state;
    if (s.route !== route) {
      route = s.route;
      metres = 0;
    }
    if (route && s.phase === 'guiding' && !s.rerouting) {
      metres += SPEED[route.profile] * Number(params.get('simulate') || 1);
      const p = pointAlong(route.points, route.along, metres);
      fix = { ...p.point, heading: p.heading, speed: SPEED[route.profile], accuracy: 5, time: Date.now() };
    }
    setPosition({ ...fix, time: Date.now() });
  }, 1000);
}
