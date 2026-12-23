// The band's app, apart from the band's modules (given in `BandPlatform`, so the tests run it in
// Node): the trip from the core, the places kept, the map's view, and what each page shows, as
// plain values a page's template binds to. The pages (src/pages) only call these.
import {
  type Alert,
  type FetchLike,
  type Fix,
  type KeyValue,
  type LatLng,
  type Place,
  type PhoneMessage,
  type Profile,
  type View,
  DEFAULT_CONFIG,
  LANGUAGES,
  PROFILES,
  arrivalClock,
  arrowShape,
  clampZoom,
  createNavigation,
  createPlaces,
  distance,
  drawArrow,
  formatDistance,
  formatDuration,
  fromScreen,
  instruction,
  isSaved,
  lineOnScreen,
  pickLanguage,
  tilesFor,
  toScreen,
  type Canvas2D,
  type MapConfig,
} from '@me-router/core';
import { language, setLanguage, t } from './i18n';

export interface BandPlatform {
  fetcher: FetchLike;
  store: KeyValue;
  buzz: (alert: Alert) => void;
  /** The band's own language. */
  language: () => string;
  config?: MapConfig;
}

/** What the map page shows. */
export interface MapPage {
  phase: string;
  /** A line over the map when there is no turn to show (finding your location, an error...). */
  status: string;
  guiding: boolean;
  arrived: boolean;
  error: boolean;
  distance: string;
  instruction: string;
  remaining: string;
  destination: string;
  tiles: { key: string; url: string; style: string }[];
  attribution: string;
  labels: Record<'places' | 'stop' | 'retry' | 'ok' | 'zoomIn' | 'zoomOut', string>;
}

/** A row of the places page. */
export interface PlaceRow {
  key: string;
  heading: boolean;
  label: string;
  detail: string;
  /** What a tap does: `go:<index>`, `save:<index>`, `profile`, `language`. */
  action: string;
  star: string;
}

const LANGUAGE_KEY = 'me-router:lang';
const PROFILE_KEY = 'me-router:profile';

export function createBand(platform: BandPlatform) {
  const config = platform.config || DEFAULT_CONFIG;
  const listeners: (() => void)[] = [];
  const changed = () => listeners.slice().forEach((fn) => fn());
  let position: Fix | undefined;
  let locationOff = false;
  let zoom = 16;
  let profile: Profile = 'foot';
  let fromPhone: Place | undefined;
  const places = createPlaces(platform.store);

  const navigation = createNavigation({
    fetcher: platform.fetcher,
    config,
    profile,
    onChange: changed,
    onAlert: platform.buzz,
  });

  setLanguage(platform.language());
  // the choices kept on the band
  const ready = Promise.all([
    places.load(),
    Promise.resolve(platform.store.get(LANGUAGE_KEY)).then((v) => v && setLanguage(v)),
    Promise.resolve(platform.store.get(PROFILE_KEY)).then((v) => {
      if (v && PROFILES.indexOf(v as Profile) >= 0) profile = v as Profile;
    }),
  ]).then(changed);

  const center = (): LatLng | undefined => {
    const g = navigation.state.guidance;
    return (g && g.snapped) || position || navigation.state.destination;
  };

  /** The map's view on a screen of `w` by `h`, you a little below the middle while guiding. */
  const view = (w: number, h: number): View | undefined => {
    const c = center();
    if (!c) return undefined;
    const v = { center: c, zoom, width: w, height: h };
    if (navigation.state.phase !== 'guiding') return v;
    return { ...v, center: fromScreen(v, { x: w / 2, y: h * 0.4 }) };
  };

  const distanceText = (m: number) => {
    const d = formatDistance(m);
    return t(`units.${d.unit}`, { value: d.value });
  };

  const rows = (): { rows: PlaceRow[]; list: Place[] } => {
    const list: Place[] = [];
    const out: PlaceRow[] = [];
    const add = (p: Place) => {
      const i = list.push(p) - 1;
      const far = position ? distanceText(distance(position, p)) : p.detail;
      out.push({ key: `p${i}-${p.id}`, heading: false, label: p.name, detail: far, action: `go:${i}`, star: isSaved(places.data, p) ? '★' : '☆' });
    };
    const heading = (key: string, label: string) => out.push({ key, heading: true, label, detail: '', action: '', star: '' });
    if (fromPhone) {
      heading('h-phone', t('menu.fromPhone'));
      add(fromPhone);
    }
    heading('h-saved', t('menu.saved'));
    if (!places.data.saved.length) heading('h-empty', t('menu.empty'));
    places.data.saved.forEach(add);
    if (places.data.recent.length) {
      heading('h-recent', t('menu.recent'));
      places.data.recent.forEach(add);
    }
    heading('h-settings', t('menu.settings'));
    out.push({ key: 'profile', heading: false, label: t('menu.profile'), detail: t(`profile.${profile}`), action: 'profile', star: '' });
    out.push({ key: 'language', heading: false, label: t('menu.language'), detail: t(`language.${language()}`), action: 'language', star: '' });
    return { rows: out, list };
  };

  return {
    ready,
    navigation,
    /** Calls `fn` after every change; returns the function that stops it. */
    onChange(fn: () => void) {
      listeners.push(fn);
      return () => {
        const i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    },
    setPosition(fix: Fix) {
      position = fix;
      locationOff = false;
      navigation.setPosition(fix);
      changed();
    },
    setLocationOff() {
      locationOff = true;
      changed();
    },
    /** A message from the phone: a destination goes at once; a position is the band's position. */
    phoneMessage(m: PhoneMessage) {
      if (m.type === 'position') {
        this.setPosition(m);
        return;
      }
      fromPhone = m.place;
      this.go(m.place, m.profile);
    },
    go(place: Place, how?: Profile) {
      places.addRecent(place);
      void navigation.start(place, how || profile);
      changed();
    },
    stop() {
      navigation.stop();
      changed();
    },
    retry() {
      void navigation.retry();
    },
    zoomBy(steps: number) {
      zoom = clampZoom(zoom + steps, config.maxZoom);
      changed();
    },

    /** The map page's values. */
    mapPage(w: number, h: number): MapPage {
      const s = navigation.state;
      const g = s.guidance;
      let status = '';
      if (s.phase === 'idle') status = locationOff ? t('map.noLocation') : position ? '' : t('map.locating');
      if (s.phase === 'locating') status = t('guide.waiting');
      if (s.phase === 'routing') status = t('guide.routing');
      if (s.phase === 'error') status = t(`errors.${s.error || 'network'}`);
      if (s.phase === 'arrived') status = t('guide.arrived');
      const guiding = s.phase === 'guiding' && !!g;
      const v = view(w, h);
      let text = '';
      if (g) {
        const i = instruction(g.next);
        text = s.rerouting || g.status === 'offRoute' ? t('guide.rerouting') : t(i.key, i.values);
      }
      const time = g ? formatDuration(g.timeRemaining) : { hours: 0, minutes: 0 };
      return {
        phase: s.phase,
        status,
        guiding,
        arrived: s.phase === 'arrived',
        error: s.phase === 'error',
        distance: g ? distanceText(g.distanceToNext) : '',
        instruction: text,
        remaining: g
          ? `${distanceText(g.distanceRemaining)} · ${time.hours ? t('units.hm', time) : t('units.min', time)} · ${arrivalClock(new Date(), g.timeRemaining)}`
          : '',
        destination: s.destination ? s.destination.name : '',
        tiles: v
          ? tilesFor(v, config.tileUrl, config.tileSubdomains).map((tile) => ({
              key: tile.key,
              url: tile.url,
              style: `left: ${tile.left}px; top: ${tile.top}px;`,
            }))
          : [],
        attribution: config.attribution,
        labels: {
          places: t('map.whereTo'),
          stop: t('guide.stop'),
          retry: t('errors.retry'),
          ok: 'OK',
          zoomIn: '+',
          zoomOut: '−',
        },
      };
    },

    /** Draws the route, the destination and you on the map's canvas (over the tiles). */
    drawMap(ctx: Canvas2D & { clearRect(x: number, y: number, w: number, h: number): void }, w: number, h: number) {
      ctx.clearRect(0, 0, w, h);
      const v = view(w, h);
      if (!v) return;
      const route = navigation.state.route;
      if (route && route.points.length > 1) {
        const pts = lineOnScreen(v, route.points, 2);
        const stroke = (color: string, width: number) => {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();
        };
        stroke('#ffffff', 10);
        stroke('#2f80ed', 6);
      }
      const dot = (p: LatLng | undefined, r: number, color: string) => {
        if (!p) return;
        const s = toScreen(v, p);
        ctx.beginPath();
        ctx.arc(s.x, s.y, r + 3, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      };
      dot(navigation.state.destination, 6, '#e5484d');
      const g = navigation.state.guidance;
      dot((g && g.snapped) || position, 7, '#4fc3f7');
    },

    /** Draws the next turn's arrow on its canvas. */
    drawArrow(ctx: Canvas2D & { clearRect(x: number, y: number, w: number, h: number): void }, size: number) {
      ctx.clearRect(0, 0, size, size);
      const s = navigation.state;
      const m = s.phase === 'arrived' ? { kind: 'arrive' as const, direction: 'straight' as const } : s.guidance && s.guidance.next.maneuver;
      if (m) drawArrow(ctx, arrowShape(m), 0, 0, size, s.guidance && s.guidance.status === 'offRoute' ? '#a3b3c6' : '#ffffff');
    },

    /** The places page's rows, and what a tap on one does. */
    placesPage() {
      const r = rows();
      return { title: t('menu.title'), rows: r.rows, back: t('menu.back') };
    },
    tap(action: string): 'map' | 'stay' {
      const r = rows();
      const [kind, index] = action.split(':');
      if (kind === 'go') {
        const p = r.list[Number(index)];
        if (p) this.go(p);
        return 'map';
      }
      if (kind === 'save') {
        const p = r.list[Number(index)];
        if (p) places.toggleSaved(p);
      } else if (kind === 'profile') {
        profile = PROFILES[(PROFILES.indexOf(profile) + 1) % PROFILES.length];
        void platform.store.set(PROFILE_KEY, profile);
      } else if (kind === 'language') {
        const next = LANGUAGES[(LANGUAGES.indexOf(language()) + 1) % LANGUAGES.length];
        setLanguage(next);
        void platform.store.set(LANGUAGE_KEY, pickLanguage(next));
      }
      changed();
      return 'stay';
    },
  };
}

export type Band = ReturnType<typeof createBand>;
