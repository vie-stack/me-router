// The texts on the band: the core's English and Vietnamese with i18next, as on the watch. The
// language is the one picked on the band (kept in its storage), else the band's own, else English.
import { createInstance } from 'i18next';
import { LANGUAGES, type Language, pickLanguage, resources } from '@me-router/core';

const i18next = createInstance();
void i18next.init({
  resources,
  lng: 'en',
  supportedLngs: LANGUAGES as unknown as string[],
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  initAsync: false,
  returnNull: false,
});

export function t(key: string, vars?: Record<string, string | number>): string {
  return i18next.t(key, vars as never) as unknown as string;
}

export function language(): Language {
  return pickLanguage(i18next.language);
}

export function setLanguage(lng: string): void {
  void i18next.changeLanguage(pickLanguage(lng));
}
