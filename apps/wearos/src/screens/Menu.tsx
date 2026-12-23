// Where to: search, the place the phone sent, the saved and the recent places, and the settings
// (how you travel, the language).
import { LANGUAGES, distance, formatDistance } from '@me-router/core';
import { createMemo } from 'solid-js';
import { language, setLanguage, t } from '../i18n';
import { back, fromPhone, go, nextProfile, openPlace, placesData, position, profile } from '../store';
import { List, type ListItem } from '../ui/List';
import { openKeyboard } from './Search';
import type { Place } from '@me-router/core';

/** "350 m" or "1.2 km" from here, when the position is known. */
export function away(place: Place): string | undefined {
  const p = position();
  if (!p) return undefined;
  const d = formatDistance(distance(p, place));
  return t(`units.${d.unit}`, { value: d.value });
}

export function Menu() {
  const items = createMemo(() => {
    const list: ListItem[] = [
      {
        key: 'search',
        label: t('menu.search'),
        variant: 'primary',
        onPress: () => {
          openKeyboard(true);
          go('search');
        },
      },
    ];
    const phone = fromPhone();
    if (phone) {
      list.push({ key: 'h-phone', heading: true, label: t('menu.fromPhone') });
      list.push({ key: `phone-${phone.id}`, label: phone.name, detail: away(phone) || phone.detail, onPress: () => openPlace(phone) });
    }
    const data = placesData();
    list.push({ key: 'h-saved', heading: true, label: t('menu.saved') });
    if (!data.saved.length) list.push({ key: 'h-saved-empty', heading: true, label: `  ${t('menu.empty')}` });
    for (const p of data.saved) list.push({ key: `saved-${p.id}`, label: p.name, detail: away(p) || p.detail, onPress: () => openPlace(p) });
    if (data.recent.length) {
      list.push({ key: 'h-recent', heading: true, label: t('menu.recent') });
      for (const p of data.recent) list.push({ key: `recent-${p.id}`, label: p.name, detail: away(p) || p.detail, onPress: () => openPlace(p) });
    }
    list.push({ key: 'h-settings', heading: true, label: t('menu.settings') });
    list.push({ key: 'profile', label: t('menu.profile'), detail: t(`profile.${profile()}`), onPress: nextProfile });
    list.push({
      key: 'language',
      label: t('menu.language'),
      detail: t(`language.${language()}`),
      onPress: () => setLanguage(LANGUAGES[(LANGUAGES.indexOf(language()) + 1) % LANGUAGES.length]),
    });
    list.push({ key: 'back', label: t('menu.back'), onPress: () => back() });
    return list;
  });
  return <List title={t('menu.title')} items={items()} />;
}
