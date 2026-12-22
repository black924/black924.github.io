import type { Split } from '../../data/types';

/** Revenue types, in stacking order. Colors belong to the type on every chart. */
export const SERIES = [
  { key: 'ad', label: '광고', color: 'var(--ad)' },
  { key: 'inapp', label: '인앱·구독', color: 'var(--inapp)' },
  { key: 'paid', label: '유료앱', color: 'var(--paid)' },
] as const;

export type SeriesKey = keyof Split;

/** Sum of the revenue types that are switched on. */
export const pick = (v: Split, visible: ReadonlySet<SeriesKey>) => SERIES.reduce((a, x) => (visible.has(x.key) ? a + v[x.key] : a), 0);
