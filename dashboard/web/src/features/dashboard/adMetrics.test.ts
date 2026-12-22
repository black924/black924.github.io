import { describe, expect, it } from 'vitest';
import { ecpm, matchRate, NO_UNITS, showRate, sumUnits } from './adMetrics';

const unit = (key: string, requests: number, matchedRequests: number, impressions: number, earningsMicros: number) =>
  ({ key, name: key, platform: 'android' as const, format: 'banner', requests, matchedRequests, impressions, clicks: 0, earningsMicros });

describe('ad metrics', () => {
  it('computes rates from added-up counts, not from averaged rates', () => {
    const t = sumUnits([unit('a', 100, 100, 50, 1_000_000), unit('b', 900, 400, 50, 3_000_000)]);
    expect(matchRate(t)).toBe(50);
    expect(showRate(t)).toBe(20);
    expect(ecpm(t)).toBe(40_000_000);
  });

  it('has no rate without a denominator', () => {
    expect([matchRate(NO_UNITS), showRate(NO_UNITS), ecpm(NO_UNITS)]).toEqual([null, null, null]);
  });
});
