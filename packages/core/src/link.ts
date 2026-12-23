// What the phone sends to the wrist: a destination, as a message or a link. The same reader serves
// the watch's deep links (`merouter://go?...`, `geo:`) and the band's messages from the phone.
import { isLatLng } from './geo';
import type { Place } from './search';
import { pointId } from './search';

/** A message from the phone. */
export type PhoneMessage =
  | { type: 'destination'; place: Place; profile?: 'car' | 'bike' | 'foot' }
  | { type: 'position'; lat: number; lon: number; accuracy?: number; speed?: number; heading?: number; time?: number };

const PROFILES = ['car', 'bike', 'foot'];

const place = (lat: number, lon: number, name?: string, detail?: string): Place | undefined => {
  const p = { lat, lon };
  if (!isLatLng(p)) return undefined;
  return { id: pointId(p), name: name || pointId(p), detail: detail || '', lat, lon };
};

/** Reads a `merouter://go?lat=..&lon=..&name=..&profile=..` or `geo:lat,lon?q=name` link. */
export function parseLink(link: string): PhoneMessage | undefined {
  const text = link.trim();
  const query = (s: string) => {
    const out: Record<string, string> = {};
    for (const pair of s.split('&')) {
      const eq = pair.indexOf('=');
      if (eq < 0) continue;
      try {
        out[decodeURIComponent(pair.slice(0, eq))] = decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, ' '));
      } catch {
        // a broken escape: leave that value out
      }
    }
    return out;
  };
  const geo = /^geo:(-?[\d.]+),(-?[\d.]+)(?:[^?]*)(?:\?(.*))?$/i.exec(text);
  if (geo) {
    const q = query(geo[3] || '');
    // geo:0,0?q=lat,lon(Name) is how maps apps share a labelled point
    const labelled = /^(-?[\d.]+),\s*(-?[\d.]+)\s*(?:\((.*)\))?$/.exec(q.q || '');
    const p = labelled
      ? place(Number(labelled[1]), Number(labelled[2]), labelled[3])
      : place(Number(geo[1]), Number(geo[2]), q.q);
    return p ? { type: 'destination', place: p } : undefined;
  }
  const go = /^merouter:\/\/go\/?\?(.*)$/i.exec(text);
  if (go) {
    const q = query(go[1]);
    const p = place(Number(q.lat), Number(q.lon), q.name, q.detail);
    if (!p) return undefined;
    return { type: 'destination', place: p, profile: PROFILES.indexOf(q.profile) >= 0 ? (q.profile as 'car') : undefined };
  }
  return undefined;
}

/** Reads a message from the phone: JSON (an object or its text) or a link. */
export function parsePhoneMessage(data: unknown): PhoneMessage | undefined {
  let value = data;
  if (typeof value === 'string') {
    const link = parseLink(value);
    if (link) return link;
    try {
      value = JSON.parse(value);
    } catch {
      return undefined;
    }
  }
  if (!value || typeof value !== 'object') return undefined;
  const m = value as Record<string, unknown>;
  if (m.type === 'destination') {
    const p = place(Number(m.lat), Number(m.lon), typeof m.name === 'string' ? m.name : undefined, typeof m.detail === 'string' ? m.detail : undefined);
    if (!p) return undefined;
    const profile = PROFILES.indexOf(m.profile as string) >= 0 ? (m.profile as 'car') : undefined;
    return { type: 'destination', place: p, profile };
  }
  if (m.type === 'position') {
    const p = { lat: Number(m.lat), lon: Number(m.lon) };
    if (!isLatLng(p)) return undefined;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
    return { type: 'position', ...p, accuracy: num(m.accuracy), speed: num(m.speed), heading: num(m.heading), time: num(m.time) };
  }
  return undefined;
}
