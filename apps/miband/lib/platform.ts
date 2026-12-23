// The band's modules behind the core's interfaces: its request API as `fetch`, its storage as a
// string store, its vibrator for the alerts, its location and the phone's messages.
import configuration from '@system.configuration';
import fetch from '@system.fetch';
import geolocation from '@system.geolocation';
import interconnect from '@system.interconnect';
import storage from '@system.storage';
import vibrator from '@system.vibrator';
import { type Alert, type FetchLike, type Fix, type KeyValue, type PhoneMessage, VIBRATION, parsePhoneMessage } from '@me-router/core';

/** The band's request API as the core's `fetch`. Requests go through the phone's connection. */
export const bandFetch: FetchLike = (url, init) =>
  new Promise((resolve, reject) => {
    fetch.fetch({
      url,
      header: init?.headers,
      responseType: 'json',
      success: (res) => {
        const body = typeof res.data === 'string' ? safeJson(res.data) : res.data;
        resolve({ ok: res.code >= 200 && res.code < 300, status: res.code, json: () => Promise.resolve(body) });
      },
      fail: (_data, code) => reject(new Error(`fetch failed: ${code}`)),
    });
  });

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** The band's storage as the core's string store. */
export const bandStore: KeyValue = {
  get: (key) =>
    new Promise((resolve) => storage.get({ key, default: '', success: (v) => resolve(v || null), fail: () => resolve(null) })),
  set: (key, value) => new Promise<void>((resolve) => storage.set({ key, value, success: () => resolve(), fail: () => resolve() })),
};

/**
 * An alert on the wrist. The band's vibrator has two kinds (short and long, no pattern), so the
 * core's pattern is played as them: a pulse of 300 ms or more is a long one.
 */
export function buzz(alert: Alert): void {
  const pattern = VIBRATION[alert];
  let at = 0;
  for (let i = 0; i < pattern.length; i += 2) {
    const mode = pattern[i] >= 300 ? 'long' : 'short';
    setTimeout(() => {
      try {
        vibrator.vibrate({ mode });
      } catch {
        // no vibrator: the screen still shows the turn
      }
    }, at);
    at += pattern[i] + (pattern[i + 1] || 0) + (mode === 'long' ? 400 : 150);
  }
}

/** The band's language: `en`, `vi`... */
export function bandLanguage(): string {
  try {
    return configuration.getLocale().language;
  } catch {
    return 'en';
  }
}

/** Positions from the band's location, when it has one (a band with GPS, or the phone's). */
export function watchLocation(onFix: (fix: Fix) => void, onOff: () => void): () => void {
  try {
    geolocation.subscribe({
      callback: (d) => onFix({ lat: d.latitude, lon: d.longitude, accuracy: d.accuracy, time: d.time || Date.now() }),
      fail: () => onOff(),
    });
  } catch {
    onOff();
    return () => undefined;
  }
  return () => {
    try {
      geolocation.unsubscribe();
    } catch {
      // already stopped
    }
  };
}

/** The phone's messages (a destination, or a position when the band has no location of its own). */
export function listenToPhone(onMessage: (m: PhoneMessage) => void): void {
  try {
    const conn = interconnect.instance();
    // the band's connection object has no addEventListener: its handler is a property
    // oxlint-disable-next-line unicorn/prefer-add-event-listener
    conn.onmessage = (m) => {
      const message = parsePhoneMessage(m && m.data);
      if (message) onMessage(message);
    };
  } catch {
    // no phone link on this build
  }
}
