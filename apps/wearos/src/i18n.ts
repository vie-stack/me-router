// The texts in English (the default) and Vietnamese, from the core's resources, with i18next as in
// the other vie-stack apps: the language picked (kept in localStorage), else the watch's, else
// English. `t` reads the language signal, so every text drawn with it follows a change in place.
import { createInstance } from 'i18next';
import { LANGUAGES, type Language, pickLanguage, resources } from '@me-router/core';
import { createSignal } from 'solid-js';

export const LANGUAGE_KEY = 'me-router:lang';

const stored = (() => {
  try {
    return localStorage.getItem(LANGUAGE_KEY);
  } catch {
    return null;
  }
})();

const i18next = createInstance();
void i18next.init({
  resources,
  lng: pickLanguage(stored || navigator.language),
  supportedLngs: LANGUAGES as unknown as string[],
  fallbackLng: 'en',
  // drawn on the canvas, not into HTML
  interpolation: { escapeValue: false },
  // the resources are bundled: ready before the first screen
  initAsync: false,
  returnNull: false,
});

const [lang, setLang] = createSignal<Language>(pickLanguage(i18next.language));
document.documentElement.lang = lang();

/** The language shown (reactive). */
export const language = lang;

/** The text of `key` in the language shown, with `{{name}}` filled from `vars` (reactive). */
export function t(key: string, vars?: Record<string, string | number>): string {
  lang();
  return i18next.t(key, vars as never) as unknown as string;
}

/** Shows the app in `lng`, kept for the next start. */
export function setLanguage(lng: Language): void {
  void i18next.changeLanguage(lng);
  try {
    localStorage.setItem(LANGUAGE_KEY, lng);
  } catch {
    // no storage: the choice lasts until the app closes
  }
  document.documentElement.lang = lng;
  setLang(lng);
}
