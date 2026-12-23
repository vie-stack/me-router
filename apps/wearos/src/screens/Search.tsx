// Search: the watch's own keyboard (or voice) types into a real input kept out of sight, the text
// is drawn here, and Enter asks the search service (once a request, as its usage policy asks: no
// search while typing). The results open a place.
import { type Place, searchPlaces } from '@me-router/core';
import { createMemo, createSignal, onSettled } from 'solid-js';
import { language, t } from '../i18n';
import { back, config, openPlace, position } from '../store';
import { List, type ListItem } from '../ui/List';
import { away } from './Menu';

const input = () => document.getElementById('query') as HTMLInputElement | null;

/** Opens the keyboard: called straight from a tap or a key, which the WebView needs to show it. */
export function openKeyboard(clear = false): void {
  const el = input();
  if (!el) return;
  if (clear) el.value = '';
  el.focus();
}

type Status = 'idle' | 'searching' | 'done' | 'failed';

export function Search() {
  const [query, setQuery] = createSignal('');
  const [status, setStatus] = createSignal<Status>('idle');
  const [results, setResults] = createSignal<Place[]>([]);
  let asked = '';
  let ask = 0;

  const run = async (q: string) => {
    if (!q.trim() || q === asked) return;
    asked = q;
    const mine = ++ask;
    setStatus('searching');
    try {
      const found = await searchPlaces((u, i) => fetch(u, i as RequestInit), config, q, language(), position());
      if (mine !== ask) return;
      setResults(found);
      setStatus('done');
    } catch {
      if (mine !== ask) return;
      setStatus('failed');
    }
  };

  onSettled(() => {
    const el = input();
    if (!el) return;
    const onInput = () => setQuery(el.value);
    const onKey = (e: KeyboardEvent) => {
      // the app's own key handler (main.tsx) does not see the input's keys
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        el.blur();
        void run(el.value);
      } else if (e.key === 'Escape') {
        el.blur();
      }
    };
    // the keyboard closed with a text: search it
    const onBlur = () => void run(el.value);
    el.addEventListener('input', onInput);
    el.addEventListener('keydown', onKey);
    el.addEventListener('blur', onBlur);
    return () => {
      el.removeEventListener('input', onInput);
      el.removeEventListener('keydown', onKey);
      el.removeEventListener('blur', onBlur);
      el.blur();
    };
  });

  const items = createMemo(() => {
    const list: ListItem[] = [
      { key: 'query', label: query() || t('search.placeholder'), variant: query() ? 'plain' : 'primary', onPress: () => openKeyboard() },
    ];
    const s = status();
    if (s === 'searching') list.push({ key: 'status', heading: true, label: t('search.searching') });
    if (s === 'failed') list.push({ key: 'status', heading: true, label: t('search.failed') });
    if (s === 'done' && !results().length) list.push({ key: 'status', heading: true, label: t('search.none') });
    for (const p of results()) list.push({ key: `r-${p.id}`, label: p.name, detail: away(p) || p.detail, onPress: () => openPlace(p) });
    list.push({ key: 'back', label: t('menu.back'), onPress: () => back() });
    return list;
  });
  return <List title={t('menu.search')} items={items()} />;
}
