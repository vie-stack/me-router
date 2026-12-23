import { describe, expect, it } from 'vitest';
import { type FetchLike, destinationPoint, simulateFixes } from '@me-router/core';
import { END, START, osrmAnswer } from '../../../packages/core/src/fixtures';
import { createBand } from './band';

const ok: FetchLike = () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(osrmAnswer) });

function fakeBand(language = 'en') {
  const kept = new Map<string, string>();
  const buzzes: string[] = [];
  const band = createBand({
    fetcher: ok,
    store: { get: (k) => kept.get(k), set: (k, v) => void kept.set(k, v) },
    buzz: (a) => buzzes.push(a),
    language: () => language,
  });
  return { band, kept, buzzes };
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

// a canvas that records its calls
const fakeCanvas = () => {
  const calls: string[] = [];
  const ctx = {
    lineWidth: 0,
    lineCap: '',
    lineJoin: '',
    strokeStyle: '' as unknown,
    fillStyle: '' as unknown,
    beginPath: () => calls.push('beginPath'),
    moveTo: () => calls.push('moveTo'),
    lineTo: () => calls.push('lineTo'),
    arc: () => calls.push('arc'),
    closePath: () => calls.push('closePath'),
    stroke: () => calls.push('stroke'),
    fill: () => calls.push('fill'),
    clearRect: () => calls.push('clearRect'),
  };
  return { ctx, calls };
};

describe('the band', () => {
  it('finds the location first, then shows the map around it', () => {
    const { band } = fakeBand();
    expect(band.mapPage(212, 520).status).toBe('Finding your location…');
    band.setPosition(START);
    const page = band.mapPage(212, 520);
    expect(page.status).toBe('');
    expect(page.phase).toBe('idle');
    expect(page.tiles.length).toBeGreaterThan(1);
    expect(page.tiles[0].url).toMatch(/^https:\/\/tile\.openstreetmap\.org\/16\//);
    expect(page.attribution).toBe('© OpenStreetMap contributors');
  });

  it('goes to a place the phone sends, guides, buzzes and arrives', async () => {
    const { band, buzzes } = fakeBand();
    band.setPosition(START);
    band.phoneMessage({ type: 'destination', place: { id: 'end', name: 'Chợ', detail: '', ...END } });
    await flush();
    let page = band.mapPage(212, 520);
    expect(page.guiding).toBe(true);
    expect(page.instruction).toBe('Turn right onto Lê Lợi');
    expect(page.distance).toBe('500 m');
    const { ctx, calls } = fakeCanvas();
    band.drawMap(ctx, 212, 520);
    expect(calls.filter((c) => c === 'stroke').length).toBe(2);
    band.drawArrow(ctx, 64);
    for (const fix of simulateFixes(band.navigation.state.route!, 10)) band.setPosition(fix);
    page = band.mapPage(212, 520);
    expect(page.arrived).toBe(true);
    expect(page.status).toBe('You have arrived');
    expect(buzzes).toEqual(['prepare', 'now', 'arrived']);
    // the place is kept as recent and offered first as the phone's
    const rows = band.placesPage().rows;
    expect(rows[0]).toMatchObject({ heading: true, label: 'Sent from your phone' });
    expect(rows.some((r) => r.label === 'Recent')).toBe(true);
    band.stop();
    expect(band.mapPage(212, 520).phase).toBe('idle');
  });

  it('saves a place, and switches the way to travel and the language', async () => {
    const { band, kept } = fakeBand();
    await band.ready;
    band.setPosition(START);
    band.phoneMessage({ type: 'destination', place: { id: 'end', name: 'Chợ', detail: '', ...END } });
    await flush();
    band.tap('save:0');
    expect(band.placesPage().rows.find((r) => r.action === 'go:0')?.star).toBe('★');
    expect(JSON.parse(kept.get('me-router:places')!).saved[0].id).toBe('end');
    band.tap('profile');
    expect(kept.get('me-router:profile')).toBe('car');
    band.tap('language');
    expect(band.placesPage().title).toBe('Đi đâu?');
    expect(kept.get('me-router:lang')).toBe('vi');
  });

  it('speaks the band\'s language', () => {
    const { band } = fakeBand('vi');
    band.setPosition(destinationPoint(START, 0, 10));
    expect(band.mapPage(212, 520).labels.places).toBe('Đi đâu?');
  });

  it('says when the route service cannot be reached, and tries again', async () => {
    let fail = true;
    const kept = new Map<string, string>();
    const band = createBand({
      fetcher: (...a) => (fail ? Promise.reject(new Error('offline')) : ok(...a)),
      store: { get: (k) => kept.get(k), set: (k, v) => void kept.set(k, v) },
      buzz: () => undefined,
      language: () => 'en',
    });
    band.setPosition(START);
    band.go({ id: 'end', name: 'End', detail: '', ...END });
    await flush();
    expect(band.mapPage(212, 520)).toMatchObject({ error: true, status: 'No connection' });
    fail = false;
    band.retry();
    await flush();
    expect(band.mapPage(212, 520).guiding).toBe(true);
  });
});
