// Analytics screen data: realtime/now and analytics/daily, written by functions/src/analytics.
// While the page is visible it asks the server (requestAnalytics) to refresh about once a minute.
import { useEffect, useState } from 'react';
import { doc, onSnapshot, Timestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { dataMode, firebaseEnabled, firebaseFunctions, firestore } from '../lib/firebase';
import { addDays, kstDateKey } from '../lib/kst';

export interface NamedCount {
  name: string; // ISO country code for countries
  users: number;
}

export interface RealtimeApp {
  appId: string;
  name: string;
  users: number;
  android: number;
  ios: number;
  countries: NamedCount[];
  perMinute: number[]; // index 0 = current minute … 29
  perMinuteAndroid: number[];
  perMinuteIos: number[];
  /** Users per country × platform (Fun screen avatars). */
  crowd: CrowdCount[];
}

export interface CrowdCount {
  country: string; // ISO code, or "(not set)"
  platform: 'android' | 'ios' | 'web';
  users: number;
}

export interface Realtime {
  activeUsers: number;
  android: number;
  ios: number;
  perMinute: number[]; // index 0 = current minute … 29
  perMinuteAndroid: number[];
  perMinuteIos: number[];
  apps: RealtimeApp[];
  countries: NamedCount[];
  updatedAt: Date | null;
  error: string | null;
}

export interface DayPoint {
  date: string;
  dau: number;
  mau: number; // 28-day active users
  newUsers: number;
}

export type Platform = 'android' | 'ios';

export interface AnalyticsDaily {
  timeZone: string | null;
  total: DayPoint[];
  apps: Record<string, DayPoint[]>;
  platforms: Record<string, Partial<Record<Platform, DayPoint[]>>>;
  names: Record<string, string>;
  updatedAt: Date | null;
  error: string | null;
}

export interface AnalyticsState {
  realtime: Realtime | null;
  daily: AnalyticsDaily | null;
  loading: boolean;
  disabled: boolean; // config/app.ga4PropertyId not set
}

// ---------- Mappers ----------

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const str = (v: unknown) => (typeof v === 'string' ? v : null);
const when = (v: unknown) => (v instanceof Timestamp ? v.toDate() : null);
const counts = (v: unknown): NamedCount[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x.name === 'string').map((x) => ({ name: x.name, users: num(x.users) })) : [];
const points = (v: unknown): DayPoint[] =>
  Array.isArray(v)
    ? v.filter((p) => p && typeof p.date === 'string').map((p) => ({ date: p.date, dau: num(p.dau), mau: num(p.mau), newUsers: num(p.newUsers) }))
    : [];

const crowd = (v: unknown): CrowdCount[] =>
  Array.isArray(v)
    ? v
        .filter((c) => c && typeof c.country === 'string')
        .map((c) => ({ country: c.country, platform: c.platform === 'android' || c.platform === 'ios' ? c.platform : 'web', users: num(c.users) }))
    : [];

/**
 * Documents written before `crowd` existed: spread the app's top countries over its platform split.
 * Only an approximation, used until the next realtime refresh (≤ 1 minute).
 */
export function crowdFallback(a: Pick<RealtimeApp, 'android' | 'ios' | 'countries'>): CrowdCount[] {
  const total = a.countries.reduce((x, c) => x + c.users, 0);
  if (!total) return [];
  const iosShare = a.android + a.ios > 0 ? a.ios / (a.android + a.ios) : 0;
  return a.countries.flatMap((c) => {
    const ios = Math.round(c.users * iosShare);
    return [
      { country: c.name, platform: 'android' as const, users: c.users - ios },
      { country: c.name, platform: 'ios' as const, users: ios },
    ].filter((x) => x.users > 0);
  });
}

const minutes = (v: unknown) => {
  const pm = Array.isArray(v) ? v : [];
  return Array.from({ length: 30 }, (_, i) => num(pm[i]));
};

export function toRealtime(d: Record<string, unknown>): Realtime {
  return {
    activeUsers: num(d.activeUsers),
    android: num(d.android),
    ios: num(d.ios),
    perMinute: minutes(d.perMinute),
    perMinuteAndroid: minutes(d.perMinuteAndroid),
    perMinuteIos: minutes(d.perMinuteIos),
    apps: Array.isArray(d.apps)
      ? d.apps
          .filter((a) => a && typeof a.appId === 'string')
          .map((a) => {
            const base = { appId: a.appId, name: str(a.name) ?? a.appId, users: num(a.users), android: num(a.android), ios: num(a.ios), countries: counts(a.countries), perMinute: minutes(a.perMinute), perMinuteAndroid: minutes(a.perMinuteAndroid), perMinuteIos: minutes(a.perMinuteIos) };
            return { ...base, crowd: Array.isArray(a.crowd) ? crowd(a.crowd) : crowdFallback(base) };
          })
      : [],
    countries: counts(d.countries),
    updatedAt: when(d.updatedAt),
    error: d.state === 'error' ? str(d.error) ?? '실시간 정보를 불러오지 못했습니다.' : null,
  };
}

export function toDaily(d: Record<string, unknown>): AnalyticsDaily {
  const apps: Record<string, DayPoint[]> = {};
  if (d.apps && typeof d.apps === 'object') for (const [k, v] of Object.entries(d.apps)) apps[k] = points(v);
  const platforms: AnalyticsDaily['platforms'] = {};
  if (d.platforms && typeof d.platforms === 'object') {
    for (const [k, v] of Object.entries(d.platforms as Record<string, Record<string, unknown>>)) {
      platforms[k] = { android: points(v?.android), ios: points(v?.ios) };
    }
  }
  const names: Record<string, string> = {};
  if (d.names && typeof d.names === 'object') for (const [k, v] of Object.entries(d.names)) if (typeof v === 'string') names[k] = v;
  return {
    timeZone: str(d.timeZone),
    total: points(d.total),
    apps,
    platforms,
    names,
    updatedAt: when(d.updatedAt),
    error: d.state === 'error' ? str(d.error) ?? '일별 사용자 정보를 불러오지 못했습니다.' : null,
  };
}

// ---------- Derived values (pure, tested) ----------

/** The series up to and including `lastDate`, with missing days filled with 0, newest last. */
export function fillDays(series: DayPoint[], lastDate: string, days: number): DayPoint[] {
  const byDate = new Map(series.map((p) => [p.date, p]));
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(lastDate, -i);
    out.push(byDate.get(date) ?? { date, dau: 0, mau: 0, newUsers: 0 });
  }
  return out;
}

/** Value at `date` and the percent change against `daysBack` earlier (null without a baseline). */
export function changeAt(series: DayPoint[], date: string, key: 'dau' | 'mau' | 'newUsers', daysBack = 7) {
  const byDate = new Map(series.map((p) => [p.date, p]));
  const value = byDate.get(date)?.[key] ?? 0;
  const base = byDate.get(addDays(date, -daysBack))?.[key] ?? 0;
  return { value, base, change: base > 0 ? ((value - base) / base) * 100 : null };
}

/** One platform's series for an app, or summed over all apps for 'all'. */
export function platformSeries(daily: AnalyticsDaily | null, appId: string, platform: Platform): DayPoint[] {
  if (!daily) return [];
  if (appId !== 'all') return daily.platforms[appId]?.[platform] ?? [];
  const byDate = new Map<string, DayPoint>();
  for (const p of Object.values(daily.platforms)) {
    for (const d of p[platform] ?? []) {
      const q = byDate.get(d.date) ?? { date: d.date, dau: 0, mau: 0, newUsers: 0 };
      q.dau += d.dau;
      q.mau += d.mau;
      q.newUsers += d.newUsers;
      byDate.set(d.date, q);
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Korean country name from an ISO code ("KR" → "대한민국"); unknown codes stay as they are. */
const regionNames = (() => {
  try {
    return new Intl.DisplayNames(['ko'], { type: 'region' });
  } catch {
    return null;
  }
})();
export function countryName(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return code === '(not set)' ? '알 수 없음' : code;
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

// ---------- Mock (no Firebase config) ----------

const split = (v: number[], share: number) => v.map((n) => Math.round(n * share));
const mockMinutes = (scale: number) => Array.from({ length: 30 }, (_, i) => Math.max(0, Math.round(scale * (1 + 0.4 * Math.sin(i / 2.5)) - i / 20)));

function mockApp(perMinute: number[], androidShare: number, crowd: [string, CrowdCount['platform'], number][]) {
  const perMinuteAndroid = split(perMinute, androidShare);
  return {
    perMinute, perMinuteAndroid, perMinuteIos: perMinute.map((n, i) => n - perMinuteAndroid[i]),
    crowd: crowd.map(([country, platform, users]) => ({ country, platform, users })),
  };
}

function mockSeries(base: number, mauBase: number, seed: number, today: string): DayPoint[] {
  return Array.from({ length: 60 }, (_, i) => {
    const date = addDays(today, i - 59);
    const wave = 1 + 0.12 * Math.sin((i + seed) / 1.1) + i * 0.004;
    return { date, dau: Math.round(base * wave), mau: Math.round(mauBase * (1 + i * 0.003)), newUsers: Math.round(base * 0.18 * wave) };
  });
}

export function mockAnalytics(today: string): { realtime: Realtime; daily: AnalyticsDaily } {
  const apps = { noiselog: mockSeries(820, 9_400, 1, today), defectchecker: mockSeries(240, 3_100, 3, today), vinylwave: mockSeries(130, 1_600, 5, today) };
  const total = apps.noiselog.map((p, i) => ({
    date: p.date,
    dau: p.dau + apps.defectchecker[i].dau + apps.vinylwave[i].dau,
    mau: p.mau + apps.defectchecker[i].mau + apps.vinylwave[i].mau,
    newUsers: p.newUsers + apps.defectchecker[i].newUsers + apps.vinylwave[i].newUsers,
  }));
  const rtApps: RealtimeApp[] = [
    { appId: 'noiselog', name: '층소일지', users: 29, android: 21, ios: 8, countries: [{ name: 'KR', users: 26 }, { name: 'US', users: 2 }, { name: 'JP', users: 1 }], ...mockApp(mockMinutes(5), 0.7, [['KR', 'android', 20], ['KR', 'ios', 6], ['US', 'ios', 2], ['JP', 'android', 1]]) },
    { appId: 'defectchecker', name: '셀프사전점검', users: 9, android: 6, ios: 3, countries: [{ name: 'KR', users: 9 }], ...mockApp(mockMinutes(2), 0.65, [['KR', 'android', 6], ['KR', 'ios', 3]]) },
    { appId: 'vinylwave', name: 'Vinyl Wave', users: 3, android: 0, ios: 3, countries: [{ name: 'JP', users: 2 }, { name: 'US', users: 1 }], ...mockApp(mockMinutes(1), 0, [['JP', 'ios', 2], ['US', 'ios', 1]]) },
    { appId: 'mungsil', name: '뭉실', users: 5, android: 0, ios: 5, countries: [{ name: 'KR', users: 3 }, { name: 'JP', users: 2 }], ...mockApp(mockMinutes(1), 0, [['KR', 'ios', 3], ['JP', 'ios', 2]]) },
    { appId: 'brainypang', name: 'Brainy Pang', users: 7, android: 0, ios: 7, countries: [{ name: 'KR', users: 4 }, { name: 'TW', users: 2 }, { name: 'US', users: 1 }], ...mockApp(mockMinutes(1), 0, [['KR', 'ios', 4], ['TW', 'ios', 2], ['US', 'ios', 1]]) },
    { appId: 'bannyeo', name: '오늘도 반려', users: 6, android: 6, ios: 0, countries: [{ name: 'KR', users: 5 }, { name: 'VN', users: 1 }], ...mockApp(mockMinutes(1), 1, [['KR', 'android', 5], ['VN', 'android', 1]]) },
    { appId: 'pockle', name: 'Pockle', users: 4, android: 4, ios: 0, countries: [{ name: 'KR', users: 2 }, { name: 'DE', users: 1 }, { name: 'BR', users: 1 }], ...mockApp(mockMinutes(1), 1, [['KR', 'android', 2], ['DE', 'android', 1], ['BR', 'android', 1]]) },
    { appId: 'remit', name: 'Remit', users: 3, android: 3, ios: 0, countries: [{ name: 'KR', users: 2 }, { name: 'TW', users: 1 }], ...mockApp(mockMinutes(1), 1, [['KR', 'android', 2], ['TW', 'android', 1]]) },
  ];
  const sum = (k: 'perMinute' | 'perMinuteAndroid' | 'perMinuteIos') => Array.from({ length: 30 }, (_, i) => rtApps.reduce((x, a) => x + a[k][i], 0));
  const platformOf = (s: DayPoint[], share: number): DayPoint[] =>
    s.map((p) => ({ date: p.date, dau: Math.round(p.dau * share), mau: Math.round(p.mau * share), newUsers: Math.round(p.newUsers * share) }));
  return {
    realtime: {
      activeUsers: 66,
      android: 40,
      ios: 26,
      perMinute: sum('perMinute'),
      perMinuteAndroid: sum('perMinuteAndroid'),
      perMinuteIos: sum('perMinuteIos'),
      apps: rtApps,
      countries: [{ name: 'KR', users: 54 }, { name: 'JP', users: 5 }, { name: 'US', users: 4 }],
      updatedAt: new Date(),
      error: null,
    },
    daily: {
      timeZone: 'Asia/Seoul',
      total,
      apps,
      platforms: {
        noiselog: { android: platformOf(apps.noiselog, 0.7), ios: platformOf(apps.noiselog, 0.3) },
        defectchecker: { android: platformOf(apps.defectchecker, 0.65), ios: platformOf(apps.defectchecker, 0.35) },
        vinylwave: { ios: apps.vinylwave },
      },
      names: {},
      updatedAt: new Date(),
      error: null,
    },
  };
}

// ---------- Hook ----------

const REFRESH_MS = 60_000;

export function useAnalytics(today: string): AnalyticsState {
  const [state, setState] = useState<AnalyticsState>(() =>
    firebaseEnabled ? { realtime: null, daily: null, loading: true, disabled: false } : { ...mockAnalytics(today), loading: false, disabled: false },
  );

  useEffect(() => {
    if (!firebaseEnabled) return;
    const db = firestore();
    let seen = 0;
    const loaded = () => (++seen >= 2 ? { loading: false } : {});
    const unsubs = [
      onSnapshot(
        doc(db, 'realtime', 'now'),
        (s) => setState((p) => ({ ...p, ...loaded(), realtime: s.exists() ? toRealtime(s.data()) : null })),
        (e) => console.error('Firestore realtime:', e.code),
      ),
      onSnapshot(
        doc(db, 'analytics', 'daily'),
        (s) => setState((p) => ({ ...p, ...loaded(), daily: s.exists() ? toDaily(s.data()) : null })),
        (e) => console.error('Firestore analytics:', e.code),
      ),
    ];
    if (dataMode !== 'live') return () => unsubs.forEach((u) => u());

    const call = httpsCallable<void, { status: string }>(firebaseFunctions(), 'requestAnalytics', { timeout: 65_000 });
    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      call()
        .then((r) => setState((p) => ({ ...p, disabled: r.data.status === 'disabled' })))
        .catch((e) => console.error('requestAnalytics:', e?.code ?? e));
    };
    tick();
    const t = window.setInterval(tick, REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      unsubs.forEach((u) => u());
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  return state;
}

/** Daily users for the revenue screen: reads what the users screen last stored, never asks GA4 itself. */
export function useDailyUsers(): AnalyticsDaily | null {
  const [daily, setDaily] = useState<AnalyticsDaily | null>(() => (firebaseEnabled ? null : mockAnalytics(kstDateKey(new Date())).daily));
  useEffect(() => {
    if (!firebaseEnabled) return;
    return onSnapshot(
      doc(firestore(), 'analytics', 'daily'),
      (s) => setDaily(s.exists() ? toDaily(s.data()) : null),
      (e) => console.error('Firestore analytics:', e.code),
    );
  }, []);
  return daily;
}
