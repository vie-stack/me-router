import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import vi from './locales/vi.json';
import { TURN_ANGLE } from './maneuver';

const keys = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));

describe('locales', () => {
  it('have the same keys in English and Vietnamese', () => {
    expect(keys(vi).sort()).toEqual(keys(en).sort());
  });
  it('word every turn, with and without a road', () => {
    for (const d of Object.keys(TURN_ANGLE)) {
      expect((en.maneuver as Record<string, string>)[d]).toBeTruthy();
      expect((en.maneuver as Record<string, string>)[`${d}Onto`]).toContain('{{road}}');
    }
  });
  it('have no empty text', () => {
    const values = (o: object): string[] => Object.values(o).flatMap((v) => (typeof v === 'object' ? values(v) : [v]));
    for (const v of [...values(en), ...values(vi)]) expect(v.trim()).not.toBe('');
  });
});
