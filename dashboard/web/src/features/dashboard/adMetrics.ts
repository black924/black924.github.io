// Ad-unit rates. They are ratios of sums, so they are always computed from the added-up counts.
import type { AdUnitRow } from '../../data/types';

export interface UnitTotals {
  requests: number;
  matched: number;
  impressions: number;
  earnings: number;
}

export const NO_UNITS: UnitTotals = { requests: 0, matched: 0, impressions: 0, earnings: 0 };

export const toTotals = (u: AdUnitRow): UnitTotals => ({ requests: u.requests, matched: u.matchedRequests, impressions: u.impressions, earnings: u.earningsMicros });

export const sumUnits = (units: AdUnitRow[]): UnitTotals =>
  units.map(toTotals).reduce(
    (a, u) => ({ requests: a.requests + u.requests, matched: a.matched + u.matched, impressions: a.impressions + u.impressions, earnings: a.earnings + u.earnings }),
    NO_UNITS,
  );

/** Rate as 0-100, or null without a denominator. */
const ratio = (num: number, den: number) => (den > 0 ? (num / den) * 100 : null);
export const matchRate = (t: UnitTotals) => ratio(t.matched, t.requests);
export const showRate = (t: UnitTotals) => ratio(t.impressions, t.matched);
/** eCPM in won micros: earnings per 1,000 impressions. */
export const ecpm = (t: UnitTotals) => (t.impressions > 0 ? Math.round((t.earnings * 1000) / t.impressions) : null);

export const rateText = (r: number | null) => (r === null ? '–' : `${r.toFixed(1)}%`);

// AdMob FORMAT values are lowercase words per the API docs' examples ("banner", "native"); match loosely.
const FORMAT_LABEL: Record<string, string> = {
  banner: '배너',
  interstitial: '전면',
  rewarded: '보상형',
  rewarded_interstitial: '보상형 전면',
  rewardedinterstitial: '보상형 전면',
  native: '네이티브',
  app_open: '앱 오프닝',
  appopen: '앱 오프닝',
};
export const formatLabel = (f: string) => FORMAT_LABEL[f.toLowerCase().replace(/[\s-]/g, '_')] ?? (f || '–');

export const PLATFORM_LABEL = { android: 'Android', ios: 'iOS' } as const;
