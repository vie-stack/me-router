// The texts of both apps, in English (the default) and Vietnamese, as i18next resources. Each app
// runs its own i18next instance on them; the core only holds them, and the keys stay the same in
// both files (`locales.test.ts`).
import en from './locales/en.json';
import vi from './locales/vi.json';

export const LANGUAGES = ['en', 'vi'] as const;
export type Language = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'en';

/** i18next's `resources`. */
export const resources = { en: { translation: en }, vi: { translation: vi } };

/** The language for a locale tag ("vi-VN" is vi), else English. */
export function pickLanguage(tag: string | undefined | null): Language {
  const base = (tag || '').toLowerCase().split(/[-_]/)[0];
  return (LANGUAGES as readonly string[]).indexOf(base) >= 0 ? (base as Language) : DEFAULT_LANGUAGE;
}
