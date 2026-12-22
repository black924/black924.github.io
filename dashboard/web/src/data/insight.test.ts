import { describe, expect, it } from 'vitest';
import { buildDashboard, HISTORY_DAYS } from './aggregate';
import { movers, splitSum } from './insight';
import { generateSeed } from './seed';
import type { DailyDoc, RawData } from './types';

const M = 1_000_000;
const NOW = new Date('2026-11-10T05:30:00Z'); // 14:30 KST

const daily = (date: string, appId: string, ad: number, inapp = 0): DailyDoc => ({
  date, appId, status: 'final',
  ad: { totalMicros: ad * M, bySource: { admob: ad * M, unity: 0, other: 0 } },
  inapp: { google: inapp * M, apple: 0 },
  paid: { google: 0, apple: 0 },
});
const raw = (partial: Partial<RawData>): RawData => ({
  config: null, apps: [], daily: [], hourly: [], transactions: [], refundsThisMonth: [], subscribers: {}, sync: [], fx: null, ...partial,
});

describe('movers', () => {
  it('ranks apps by the size of their change, up or down', () => {
    const r = raw({
      daily: [
        daily('2026-11-09', 'a', 100), daily('2026-11-08', 'a', 90),
        daily('2026-11-09', 'b', 10), daily('2026-11-08', 'b', 60),
        daily('2026-11-09', 'c', 5), daily('2026-11-08', 'c', 5),
      ],
    });
    const m = movers(buildDashboard(r, 'yesterday', NOW).appRows);
    expect(m.map((x) => [x.row.app.id, x.change])).toEqual([['b', -50 * M], ['a', 10 * M]]);
  });

  it('says nothing without a comparison window', () => {
    expect(movers(buildDashboard(raw({ daily: [daily('2026-11-10', 'a', 5)] }), 'today', NOW).appRows)).toEqual([]);
  });
});

describe('comparison and outlook', () => {
  const hourly = [
    { date: '2026-11-09', hour: 9, ad: 30 * M, inapp: 0, paid: 0 },
    { date: '2026-11-09', hour: 20, ad: 70 * M, inapp: 20 * M, paid: 0 },
  ];

  it("compares each app along yesterday's hourly curve, so apps add up to the total", () => {
    const apps = ['a', 'b'].map((id) => ({ id, name: id, platform: [], iconColor: '#000000' }));
    const r = raw({ apps, daily: [daily('2026-11-09', 'a', 60, 20), daily('2026-11-09', 'b', 40)], hourly });
    const d = buildDashboard(r, 'today', NOW);
    expect(d.previous).toEqual({ ad: 30 * M, inapp: 0, paid: 0 });
    expect(d.appRows.map((x) => splitSum(x.prev!))).toEqual([18 * M, 12 * M]);
  });

  it('expects the rest of yesterday for today', () => {
    const r = raw({ daily: [daily('2026-11-09', 'a', 100, 20), daily('2026-11-10', 'a', 35)], hourly });
    expect(buildDashboard(r, 'today', NOW).remaining).toEqual({ ad: 70 * M, inapp: 20 * M, paid: 0 });
  });

  it('fills the rest of the month with the average of the last 7 full days', () => {
    const days = ['03', '04', '05', '06', '07', '08', '09'].map((d) => daily(`2026-11-${d}`, 'a', 240));
    // 20 days after today plus 9.5 hours of today
    expect(buildDashboard(raw({ daily: days }), 'month', NOW).remaining!.ad).toBe(20 * 240 * M + 95 * M);
  });

  it('has no outlook for finished periods or without a reference', () => {
    expect(buildDashboard(generateSeed(NOW), 'yesterday', NOW).remaining).toBeNull();
    expect(buildDashboard(generateSeed(NOW), '7d', NOW).remaining).toBeNull();
    expect(buildDashboard(raw({}), 'today', NOW).remaining).toBeNull();
  });

  it('keeps the same 14-day history per app for every period', () => {
    const seed = generateSeed(NOW);
    for (const p of ['today', '7d', 'month'] as const) {
      const row = buildDashboard(seed, p, NOW).appRows[0];
      expect(row.history).toHaveLength(HISTORY_DAYS);
      expect(row.history.at(-1)).toMatchObject({ date: '2026-11-10', partial: true });
      expect(row.history[0].date).toBe('2026-10-28');
      expect(row.history.every((h) => h.ad > 0)).toBe(true);
    }
  });
});
