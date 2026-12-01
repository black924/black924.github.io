// Realtime active users (last 30 minutes) → realtime/now.
// minutesAgo "00" is the current minute. Totals come from a report without dimensions because a user
// can appear under several streams or countries.
import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../shared/firestore';
import { dimension, metric, runRealtimeReport, type ReportResponse, type StreamApp } from './ga4';

const MINUTES = 30;

export interface NamedCount {
  name: string;
  users: number;
}

export interface RealtimeApp {
  appId: string;
  name: string; // stream name (used when the app is not in the dashboard list)
  users: number;
  android: number;
  ios: number;
  countries: NamedCount[];
  perMinute: number[]; // index 0 = current minute
  perMinuteAndroid: number[];
  perMinuteIos: number[];
  /** Users per country × platform (each GA4 stream is one platform), for the Fun screen's avatars. */
  crowd: CrowdCount[];
}

export interface CrowdCount {
  country: string;
  platform: string; // android | ios | web
  users: number;
}

const CROWD_LIMIT = 60;

export function toCrowd(m: Map<string, number>): CrowdCount[] {
  return [...m]
    .filter(([, n]) => n > 0)
    .map(([key, users]) => {
      const [platform, country] = key.split('|');
      return { country, platform, users };
    })
    .sort((a, b) => b.users - a.users || a.country.localeCompare(b.country) || a.platform.localeCompare(b.platform))
    .slice(0, CROWD_LIMIT);
}

/** Index 0 = current minute … 29. Missing minutes are 0. */
export function perMinute(res: ReportResponse): number[] {
  const out = new Array<number>(MINUTES).fill(0);
  for (const r of res.rows ?? []) {
    const m = Number(dimension(r));
    if (Number.isInteger(m) && m >= 0 && m < MINUTES) out[m] = metric(r);
  }
  return out;
}

export function total(res: ReportResponse): number {
  return res.rows?.[0] ? metric(res.rows[0]) : 0;
}

export function topCounts(entries: Iterable<[string, number]>, top: number): NamedCount[] {
  return [...entries]
    .filter(([, n]) => n > 0)
    .map(([name, users]) => ({ name, users }))
    .sort((a, b) => b.users - a.users || a.name.localeCompare(b.name))
    .slice(0, top);
}

/**
 * Rows of a streamId × countryId report (and optionally streamId × minutesAgo) grouped into dashboard apps.
 * Android and iOS streams of one app are added up.
 */
export function realtimeApps(byCountry: ReportResponse, streams: Map<string, StreamApp>, byMinute: ReportResponse = {}): RealtimeApp[] {
  type Acc = { name: string; android: number; ios: number; countries: Map<string, number>; crowd: Map<string, number>; perMinute: number[]; perMinuteAndroid: number[]; perMinuteIos: number[] };
  const zeros = () => new Array<number>(MINUTES).fill(0);
  const apps = new Map<string, Acc>();
  const app = (streamId: string) => {
    const s = streams.get(streamId) ?? { appId: `ga_${streamId}`, platform: 'web' as const, name: streamId };
    const a = apps.get(s.appId) ?? { name: s.name, android: 0, ios: 0, countries: new Map(), crowd: new Map(), perMinute: zeros(), perMinuteAndroid: zeros(), perMinuteIos: zeros() };
    apps.set(s.appId, a);
    return { s, a };
  };
  for (const r of byCountry.rows ?? []) {
    const { s, a } = app(dimension(r, 0));
    const country = dimension(r, 1) || '(not set)';
    const n = metric(r);
    if (s.platform === 'android') a.android += n;
    if (s.platform === 'ios') a.ios += n;
    a.countries.set(country, (a.countries.get(country) ?? 0) + n);
    const key = `${s.platform}|${country}`;
    a.crowd.set(key, (a.crowd.get(key) ?? 0) + n);
  }
  for (const r of byMinute.rows ?? []) {
    const m = Number(dimension(r, 1));
    if (!Number.isInteger(m) || m < 0 || m >= MINUTES) continue;
    const { s, a } = app(dimension(r, 0));
    const n = metric(r);
    a.perMinute[m] += n;
    if (s.platform === 'android') a.perMinuteAndroid[m] += n;
    if (s.platform === 'ios') a.perMinuteIos[m] += n;
  }
  return [...apps]
    .map(([appId, a]) => {
      const users = [...a.countries.values()].reduce((x, y) => x + y, 0);
      return { appId, name: a.name, users, android: a.android, ios: a.ios, countries: topCounts(a.countries, 10), perMinute: a.perMinute, perMinuteAndroid: a.perMinuteAndroid, perMinuteIos: a.perMinuteIos, crowd: toCrowd(a.crowd) };
    })
    .filter((a) => a.users > 0)
    .sort((x, y) => y.users - x.users);
}

export interface RealtimeData {
  activeUsers: number;
  perMinute: number[];
  apps: RealtimeApp[];
  countries: [string, number][];
}

export async function fetchRealtime(propertyId: string, streams: Map<string, StreamApp>): Promise<RealtimeData> {
  const users = [{ name: 'activeUsers' }];
  const [all, minutes, byStreamCountry, byCountry, byStreamMinute] = await Promise.all([
    runRealtimeReport(propertyId, { metrics: users }),
    runRealtimeReport(propertyId, { dimensions: [{ name: 'minutesAgo' }], metrics: users }),
    runRealtimeReport(propertyId, { dimensions: [{ name: 'streamId' }, { name: 'countryId' }], metrics: users, limit: '1000' }),
    runRealtimeReport(propertyId, { dimensions: [{ name: 'countryId' }], metrics: users, limit: '50' }),
    runRealtimeReport(propertyId, { dimensions: [{ name: 'streamId' }, { name: 'minutesAgo' }], metrics: users, limit: '1000' }),
  ]);
  return {
    activeUsers: total(all),
    perMinute: perMinute(minutes),
    apps: realtimeApps(byStreamCountry, streams, byStreamMinute),
    countries: (byCountry.rows ?? []).map((r) => [dimension(r) || '(not set)', metric(r)]),
  };
}

/** Several GA4 properties (one per Firebase project) into one view. Different properties never share users. */
export function mergeRealtime(parts: RealtimeData[]) {
  const countries = new Map<string, number>();
  const apps = new Map<string, RealtimeApp & { all: Map<string, number>; people: Map<string, number> }>();
  for (const p of parts) {
    for (const [c, n] of p.countries) countries.set(c, (countries.get(c) ?? 0) + n);
    for (const a of p.apps) {
      const z = () => new Array<number>(MINUTES).fill(0);
      const m = apps.get(a.appId) ?? { ...a, users: 0, android: 0, ios: 0, countries: [], perMinute: z(), perMinuteAndroid: z(), perMinuteIos: z(), crowd: [], all: new Map<string, number>(), people: new Map<string, number>() };
      a.perMinute.forEach((n, i) => (m.perMinute[i] += n));
      a.perMinuteAndroid.forEach((n, i) => (m.perMinuteAndroid[i] += n));
      a.perMinuteIos.forEach((n, i) => (m.perMinuteIos[i] += n));
      m.users += a.users;
      m.android += a.android;
      m.ios += a.ios;
      for (const c of a.countries) m.all.set(c.name, (m.all.get(c.name) ?? 0) + c.users);
      for (const c of a.crowd ?? []) {
        const key = `${c.platform}|${c.country}`;
        m.people.set(key, (m.people.get(key) ?? 0) + c.users);
      }
      apps.set(a.appId, m);
    }
  }
  const merged = [...apps.values()].map(({ all, people, ...a }) => ({ ...a, countries: topCounts(all, 10), crowd: toCrowd(people) })).sort((x, y) => y.users - x.users);
  const sumMinutes = (key: 'perMinuteAndroid' | 'perMinuteIos') => Array.from({ length: MINUTES }, (_, i) => merged.reduce((x, a) => x + a[key][i], 0));
  return {
    activeUsers: parts.reduce((x, p) => x + p.activeUsers, 0),
    // Platform splits add up the apps' streams; the overall total is GA4's deduplicated count.
    android: merged.reduce((x, a) => x + a.android, 0),
    ios: merged.reduce((x, a) => x + a.ios, 0),
    perMinute: Array.from({ length: MINUTES }, (_, i) => parts.reduce((x, p) => x + (p.perMinute[i] ?? 0), 0)),
    perMinuteAndroid: sumMinutes('perMinuteAndroid'),
    perMinuteIos: sumMinutes('perMinuteIos'),
    apps: merged,
    countries: topCounts(countries, 10),
  };
}

export async function writeRealtime(parts: RealtimeData[], error: string | null): Promise<void> {
  await db.doc('realtime/now').set({ ...mergeRealtime(parts), state: error ? 'error' : 'ok', error, updatedAt: Timestamp.now() });
}
