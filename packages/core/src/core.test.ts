import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, makeConfig } from './config';
import { decodePolyline, destinationPoint, distance, encodePolyline } from './geo';
import { CORNER, END, START, osrmAnswer } from './fixtures';
import { createGuidance } from './guidance';
import { arrowShape, drawArrow, instruction } from './maneuver';
import { formatDistance, formatDuration } from './format';
import { RouteError, fetchRoute, parseOsrmRoute, routeRequestUrl } from './route';
import { clampZoom, fromScreen, project, tilesFor, toScreen, unproject, zoomToFit } from './tiles';
import { parseNominatim, searchRequestUrl } from './search';
import { PLACES_KEY, addRecent, createPlaces, parsePlaces, toggleSaved, MAX_RECENT } from './places';
import { parseLink, parsePhoneMessage } from './link';
import { simulateFixes } from './simulate';
import { createNavigation } from './navigation';
import { pickLanguage } from './i18n';
import type { FetchLike } from './config';

const route = () => parseOsrmRoute(osrmAnswer, 'car');
// lets the fake service's answers through (a few promise turns)
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

describe('geo', () => {
  it('measures and moves', () => {
    const p = destinationPoint(START, 90, 1000);
    expect(distance(START, p)).toBeCloseTo(1000, 0);
  });
  it('encodes and decodes polylines', () => {
    const pts = [START, CORNER, END];
    const back = decodePolyline(encodePolyline(pts, 6), 6);
    back.forEach((p, i) => {
      expect(p.lat).toBeCloseTo(pts[i].lat, 5);
      expect(p.lon).toBeCloseTo(pts[i].lon, 5);
    });
    // the format's own example
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      { lat: 38.5, lon: -120.2 },
      { lat: 40.7, lon: -120.95 },
      { lat: 43.252, lon: -126.453 },
    ]);
  });
});

describe('tiles', () => {
  it('projects and back', () => {
    const w = project(START, 15);
    const p = unproject(w, 15);
    expect(p.lat).toBeCloseTo(START.lat, 6);
    expect(p.lon).toBeCloseTo(START.lon, 6);
    expect(project({ lat: 0, lon: 0 }, 0)).toEqual({ x: 128, y: 128 });
  });
  it('covers a view with tiles, the centre first', () => {
    const view = { center: START, zoom: 16, width: 454, height: 454 };
    const tiles = tilesFor(view, 'https://t/{z}/{x}/{y}.png');
    expect(tiles.length).toBeGreaterThanOrEqual(4);
    expect(tiles.length).toBeLessThanOrEqual(9);
    const c = tiles[0];
    expect(c.left).toBeLessThanOrEqual(227);
    expect(c.left + 256).toBeGreaterThan(227);
    expect(c.url).toBe(`https://t/16/${c.x}/${c.y}.png`);
    // every pixel of the view is under a tile
    for (const [x, y] of [[0, 0], [453, 0], [0, 453], [453, 453]]) {
      expect(tiles.some((t) => x >= t.left && x < t.left + 256 && y >= t.top && y < t.top + 256)).toBe(true);
    }
  });
  it('puts points on the screen and back', () => {
    const view = { center: START, zoom: 16, width: 200, height: 300 };
    expect(toScreen(view, START)).toEqual({ x: 100, y: 150 });
    const s = toScreen(view, CORNER);
    expect(s.y).toBeLessThan(150);
    const back = fromScreen(view, s);
    expect(back.lat).toBeCloseTo(CORNER.lat, 6);
  });
  it('fits and clamps zooms', () => {
    expect(zoomToFit([START, END], 454, 454)).toBeGreaterThan(13);
    expect(clampZoom(40)).toBe(19);
    expect(clampZoom(0)).toBe(3);
  });
});

describe('route', () => {
  it('builds the request', () => {
    expect(routeRequestUrl(DEFAULT_CONFIG, 'foot', [START, END])).toMatch(
      /^https:\/\/routing\.openstreetmap\.de\/routed-foot\/route\/v1\/driving\/106\.698000,10\.772500;.*\?overview=full&geometries=polyline6&steps=true/,
    );
    const own = makeConfig({ routeUrl: 'http://osrm:5000/route/v1/{profile}/{coords}', profileNames: { car: 'driving', bike: 'cycling', foot: 'walking' } });
    expect(routeRequestUrl(own, 'bike', [START, END])).toMatch(/^http:\/\/osrm:5000\/route\/v1\/cycling\//);
  });
  it('reads an OSRM answer', () => {
    const r = route();
    expect(r.steps.map((s) => s.maneuver.kind)).toEqual(['depart', 'turn', 'arrive']);
    expect(r.steps[1].maneuver.direction).toBe('right');
    expect(r.steps[1].name).toBe('Lê Lợi');
    expect(r.steps[1].at).toBeCloseTo(500, -1);
    expect(r.along[r.along.length - 1]).toBeCloseTo(800, -1);
    // the steps' lines join without repeating their shared points
    expect(r.points.length).toBe(11 + 6 + 1);
  });
  it('says why there is no route', () => {
    expect(() => parseOsrmRoute({ code: 'NoRoute', message: 'Impossible route' }, 'car')).toThrow(RouteError);
    try {
      parseOsrmRoute({ code: 'NoRoute' }, 'car');
    } catch (e) {
      expect((e as RouteError).code).toBe('noRoute');
    }
  });
  it('turns a failed request into a network error', async () => {
    const failing: FetchLike = () => Promise.reject(new Error('offline'));
    await expect(fetchRoute(failing, DEFAULT_CONFIG, 'car', START, END)).rejects.toMatchObject({ code: 'network' });
  });
});

describe('guidance', () => {
  it('counts down to the turn and buzzes to prepare, then now, then arrived', () => {
    const r = route();
    const g = createGuidance(r);
    const alerts: string[] = [];
    let sawRight = false;
    for (const fix of simulateFixes(r, 10)) {
      const s = g.update(fix);
      if (s.alert) alerts.push(s.alert);
      if (s.next.maneuver.direction === 'right' && s.status === 'navigating') {
        sawRight = true;
        expect(s.next.name).toBe('Lê Lợi');
        expect(s.road).toBe('Đồng Khởi');
      }
    }
    expect(sawRight).toBe(true);
    expect(alerts).toEqual(['prepare', 'now', 'arrived']);
    expect(g.state.status).toBe('arrived');
  });
  it('gives the distance to the next maneuver', () => {
    const r = route();
    const g = createGuidance(r);
    const s = g.update({ ...destinationPoint(START, 0, 100) });
    expect(s.stepIndex).toBe(1);
    expect(s.distanceToNext).toBeCloseTo(400, -1);
    expect(s.distanceRemaining).toBeCloseTo(700, -1);
  });
  it('says off route after two fixes away from it, once', () => {
    const r = route();
    const g = createGuidance(r);
    const away = destinationPoint(destinationPoint(START, 0, 200), 270, 150);
    expect(g.update(away).status).toBe('navigating');
    const s = g.update(away);
    expect(s.status).toBe('offRoute');
    expect(s.alert).toBe('offRoute');
    expect(g.update(away).alert).toBeUndefined();
  });
  it('takes a poor fix as still on the route', () => {
    const g = createGuidance(route());
    const near = destinationPoint(destinationPoint(START, 0, 200), 270, 60);
    g.update({ ...near, accuracy: 50 });
    expect(g.update({ ...near, accuracy: 50 }).status).toBe('navigating');
  });
});

describe('navigation', () => {
  const ok: FetchLike = () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(osrmAnswer) });
  it('waits for a position, routes, guides and arrives', async () => {
    const alerts: string[] = [];
    const nav = createNavigation({ fetcher: ok, config: DEFAULT_CONFIG, onAlert: (a) => alerts.push(a) });
    await nav.start({ id: 'x', name: 'End', detail: '', ...END });
    expect(nav.state.phase).toBe('locating');
    nav.setPosition(START);
    await flush();
    expect(nav.state.phase).toBe('guiding');
    for (const fix of simulateFixes(nav.state.route!, 15)) nav.setPosition(fix);
    expect(nav.state.phase).toBe('arrived');
    expect(alerts).toContain('arrived');
  });
  it('asks for a new route off the route, not more often than set', async () => {
    let asks = 0;
    const counting: FetchLike = (...a) => {
      asks++;
      return ok(...a);
    };
    let clock = 0;
    const nav = createNavigation({ fetcher: counting, config: DEFAULT_CONFIG, now: () => clock, rerouteEvery: 10000 });
    nav.setPosition(START);
    await nav.start({ id: 'x', name: 'End', detail: '', ...END });
    const away = destinationPoint(destinationPoint(START, 0, 200), 270, 150);
    clock = 20000;
    nav.setPosition(away);
    nav.setPosition(away);
    nav.setPosition(away);
    expect(asks).toBe(2);
    await flush();
    expect(nav.state.rerouting).toBe(false);
  });
  it('shows an error and retries', async () => {
    let fail = true;
    const flaky: FetchLike = (...a) => (fail ? Promise.reject(new Error('x')) : ok(...a));
    const nav = createNavigation({ fetcher: flaky, config: DEFAULT_CONFIG });
    nav.setPosition(START);
    await nav.start({ id: 'x', name: 'End', detail: '', ...END });
    expect(nav.state).toMatchObject({ phase: 'error', error: 'network' });
    fail = false;
    await nav.retry();
    expect(nav.state.phase).toBe('guiding');
    nav.stop();
    expect(nav.state.phase).toBe('idle');
  });
});

describe('maneuvers', () => {
  it('has an arrow for every kind and direction', () => {
    const calls: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, k) => (typeof k === 'string' && /^[a-z]+[A-Z]?[a-z]*$/.test(k) && !(k in t) ? (...a: unknown[]) => calls.push(`${k}(${a.length})`) : t[k as string]),
      set: (t, k, v) => ((t[k as string] = v), true),
    });
    for (const direction of ['straight', 'left', 'slight-right', 'sharp-left', 'uturn'] as const) {
      const shape = arrowShape({ kind: 'turn', direction });
      expect(shape.head.length).toBe(6);
      drawArrow(ctx as never, shape, 0, 0, 48, '#fff');
    }
    expect(arrowShape({ kind: 'roundabout', direction: 'right', exit: 2 }).ring).toBeTruthy();
    expect(arrowShape({ kind: 'arrive', direction: 'straight' }).dot).toBeTruthy();
    expect(calls.length).toBeGreaterThan(10);
  });
  it('words each step', () => {
    const r = route();
    expect(instruction(r.steps[1])).toEqual({ key: 'maneuver.rightOnto', values: { road: 'Lê Lợi', exit: 1 } });
    expect(instruction({ ...r.steps[1], name: '' }).key).toBe('maneuver.right');
    expect(instruction(r.steps[2]).key).toBe('maneuver.arrive');
    expect(instruction({ ...r.steps[1], maneuver: { kind: 'roundabout', direction: 'left', exit: 3, location: START } })).toMatchObject({ key: 'maneuver.roundaboutOnto', values: { exit: 3 } });
  });
});

describe('format', () => {
  it('rounds distances for a glance', () => {
    expect(formatDistance(42)).toEqual({ value: '40', unit: 'm' });
    expect(formatDistance(347)).toEqual({ value: '350', unit: 'm' });
    expect(formatDistance(997)).toEqual({ value: '1.0', unit: 'km' });
    expect(formatDistance(1260)).toEqual({ value: '1.3', unit: 'km' });
    expect(formatDistance(23456)).toEqual({ value: '23', unit: 'km' });
    expect(formatDuration(30)).toEqual({ hours: 0, minutes: 1 });
    expect(formatDuration(3900)).toEqual({ hours: 1, minutes: 5 });
  });
});

describe('search', () => {
  it('asks around the position in the language shown', () => {
    const url = searchRequestUrl(DEFAULT_CONFIG, 'chợ Bến Thành', 'vi', START);
    expect(url).toContain('q=ch%E1%BB%A3%20B%E1%BA%BFn%20Th%C3%A0nh');
    expect(url).toContain('accept-language=vi');
    expect(url).toContain('viewbox=');
  });
  it('reads results, nearest first', () => {
    const far = { osm_type: 'node', osm_id: 1, lat: '21.03', lon: '105.85', name: 'Far', display_name: 'Far, Hà Nội, Việt Nam' };
    const near = { osm_type: 'way', osm_id: 2, lat: String(CORNER.lat), lon: String(CORNER.lon), display_name: 'Near, Quận 1, Hồ Chí Minh' };
    const places = parseNominatim([far, near, { lat: 'x' }], START);
    expect(places.map((p) => p.name)).toEqual(['Near', 'Far']);
    expect(places[0]).toMatchObject({ id: 'way/2', detail: 'Quận 1, Hồ Chí Minh' });
  });
});

describe('places', () => {
  const p = (id: string) => ({ id, name: id, detail: '', ...START });
  it('saves, unsaves and keeps recent ones', () => {
    let data = parsePlaces(null);
    data = toggleSaved(data, p('a'));
    data = toggleSaved(data, p('b'));
    data = toggleSaved(data, p('a'));
    expect(data.saved.map((x) => x.id)).toEqual(['b']);
    for (let i = 0; i < 15; i++) data = addRecent(data, p(String(i % 12)));
    expect(data.recent.length).toBe(MAX_RECENT);
    expect(data.recent[0].id).toBe('2');
    expect(parsePlaces(JSON.stringify(data))).toEqual(data);
  });
  it('keeps a place added while the store is read', async () => {
    let answer!: (v: string) => void;
    const kept = new Map<string, string>();
    const places = createPlaces({ get: () => new Promise<string>((r) => (answer = r)), set: (k, v) => void kept.set(k, v) });
    const loading = places.load();
    places.addRecent(p('new'));
    answer(JSON.stringify({ version: 1, saved: [p('home')], recent: [p('old')] }));
    const data = await loading;
    expect(data.saved.map((x) => x.id)).toEqual(['home']);
    expect(data.recent.map((x) => x.id)).toEqual(['new', 'old']);
    expect(JSON.parse(kept.get(PLACES_KEY)!).recent.length).toBe(2);
  });
  it('reads nothing from rubbish', () => {
    expect(parsePlaces('{').saved).toEqual([]);
    expect(parsePlaces(JSON.stringify({ version: 1, saved: [{ id: 1 }] })).saved).toEqual([]);
  });
});

describe('phone link', () => {
  it('reads links', () => {
    expect(parseLink('merouter://go?lat=10.77&lon=106.70&name=Ch%E1%BB%A3&profile=foot')).toMatchObject({
      type: 'destination',
      profile: 'foot',
      place: { lat: 10.77, lon: 106.7, name: 'Chợ' },
    });
    expect(parseLink('geo:10.5,106.5?q=Home')).toMatchObject({ place: { lat: 10.5, lon: 106.5, name: 'Home' } });
    expect(parseLink('geo:0,0?q=21.03,105.85(Hồ Gươm)')).toMatchObject({ place: { lat: 21.03, lon: 105.85, name: 'Hồ Gươm' } });
    expect(parseLink('merouter://go?lat=200&lon=1')).toBeUndefined();
    expect(parseLink('https://example.com')).toBeUndefined();
  });
  it('reads messages', () => {
    expect(parsePhoneMessage({ type: 'destination', lat: 1, lon: 2, name: 'A' })).toMatchObject({ place: { name: 'A' } });
    expect(parsePhoneMessage('{"type":"position","lat":1,"lon":2,"speed":3}')).toEqual({
      type: 'position', lat: 1, lon: 2, speed: 3, accuracy: undefined, heading: undefined, time: undefined,
    });
    expect(parsePhoneMessage('nonsense')).toBeUndefined();
  });
});

describe('i18n', () => {
  it('picks a language', () => {
    expect(pickLanguage('vi-VN')).toBe('vi');
    expect(pickLanguage('fr')).toBe('en');
    expect(pickLanguage(undefined)).toBe('en');
  });
});
