// A place: its name and address, how far it is, Go, and Save or Unsave.
import { isSaved } from '@me-router/core';
import { Show, createMemo } from 'solid-js';
import { t } from '../i18n';
import { back, placesData, selected, startTrip, toggleSaved } from '../store';
import { List, type ListItem } from '../ui/List';
import { away } from './Menu';

export function PlaceScreen() {
  const items = createMemo(() => {
    const p = selected();
    if (!p) return [];
    const list: ListItem[] = [];
    if (p.detail) list.push({ key: 'detail', heading: true, label: p.detail });
    const far = away(p);
    if (far) list.push({ key: 'away', heading: true, label: t('place.away', { distance: far }) });
    list.push({ key: 'go', label: t('place.go'), variant: 'primary', onPress: () => startTrip(p) });
    list.push({
      key: 'save',
      label: isSaved(placesData(), p) ? t('place.unsave') : t('place.save'),
      onPress: () => toggleSaved(p),
    });
    list.push({ key: 'back', label: t('menu.back'), onPress: () => back() });
    return list;
  });
  return (
    <Show when={selected()}>
      <List title={selected()?.name} items={items()} />
    </Show>
  );
}
