import { describe, expect, it } from 'vitest';
import type { CrowdCount } from '../../data/analytics';
import { crowdFallback } from '../../data/analytics';
import { avatarCounts, flagEmoji, reconcile, seeded, step, W, type Area } from './sim';

const area: Area = { x0: 4, x1: 188, y0: 78, y1: 104 };
const c = (country: string, platform: CrowdCount['platform'], users: number): CrowdCount => ({ country, platform, users });

describe('avatarCounts', () => {
  it('gives one avatar per user under the cap', () => {
    expect([...avatarCounts([c('KR', 'android', 3), c('JP', 'ios', 1)])]).toEqual([['android|KR', 3], ['ios|JP', 1]]);
  });

  it('scales down above the cap and keeps small groups visible', () => {
    const m = avatarCounts([c('KR', 'android', 900), c('US', 'ios', 95), c('JP', 'ios', 5)], 40);
    expect([...m.values()].reduce((a, b) => a + b, 0)).toBe(40);
    expect(m.get('ios|JP')).toBeGreaterThanOrEqual(1);
    expect(m.get('android|KR')).toBeGreaterThan(m.get('ios|US')!);
  });
});

describe('reconcile', () => {
  it('keeps existing avatars, adds the missing and sends the extra ones away', () => {
    const rng = seeded(1);
    const a = reconcile([], new Map([['android|KR', 2], ['ios|JP', 1]]), area, rng, true);
    expect(a).toHaveLength(3);
    expect(a.every((x) => x.x >= area.x0 && x.x <= area.x1)).toBe(true);
    const ids = a.map((x) => x.id);

    const b = reconcile(a, new Map([['android|KR', 1], ['ios|US', 1]]), area, rng);
    expect(b.filter((x) => ids.includes(x.id) && !x.leaving).map((x) => x.key)).toEqual(['android|KR']);
    expect(b.filter((x) => x.leaving)).toHaveLength(2);
    const newcomer = b.find((x) => x.key === 'ios|US')!;
    expect(newcomer.country).toBe('US');
    expect(newcomer.platform).toBe('ios');
    expect(newcomer.x < 0 || newcomer.x > W).toBe(true); // walks in from an edge
  });

  it('drops avatars once they have walked off', () => {
    const rng = seeded(2);
    let a = reconcile([], new Map([['android|KR', 1]]), area, rng, true);
    a = reconcile(a, new Map(), area, rng);
    for (let i = 0; i < 400 && a.length; i++) a = step(a, 0.1, area, rng);
    expect(a).toHaveLength(0);
  });
});

describe('labels and fallback', () => {
  it('turns ISO codes into flags', () => {
    expect(flagEmoji('KR')).toBe('🇰🇷');
    expect(flagEmoji('(not set)')).toBeNull();
  });

  it('spreads countries over the platform split for old documents', () => {
    expect(crowdFallback({ android: 3, ios: 1, countries: [{ name: 'KR', users: 4 }] })).toEqual([c('KR', 'android', 3), c('KR', 'ios', 1)]);
  });
});
