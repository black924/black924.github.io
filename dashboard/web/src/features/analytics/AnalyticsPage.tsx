import { useEffect, useMemo, useState } from 'react';
import { useAuth, type SessionUser } from '../../app/auth';
import { dataMode } from '../../lib/firebase';
import { addDays, hhmm, kstDateKey } from '../../lib/kst';
import appsJson from '../../data/apps.json';
import { byAppOrder } from '../../data/appOrder';
import type { AppInfo } from '../../data/types';
import {
  changeAt, countryName, fillDays, platformSeries, useAnalytics,
  type AnalyticsDaily, type DayPoint, type NamedCount, type Realtime, type RealtimeApp,
} from '../../data/analytics';
import { AppIcon } from '../dashboard/AppIcon';
import { Delta } from '../dashboard/Delta';
import { Header } from '../dashboard/Header';
import page from '../dashboard/DashboardPage.module.css';
import { LineChart } from './LineChart';
import s from './Analytics.module.css';

const APPS = appsJson as AppInfo[];
const CHART_DAYS = 30;
const MINUTES = 30;
const fmt = (n: number) => n.toLocaleString('ko-KR');
const zeros = () => new Array<number>(MINUTES).fill(0);

export function AnalyticsPage({ user }: { user: SessionUser }) {
  const { signOut } = useAuth();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  const today = kstDateKey(now);
  const state = useAnalytics(today);

  return (
    <>
      <Header screen="analytics" now={now} user={user} onLogout={signOut} />
      <div className={page.page}>
        {state.disabled && (
          <p className={page.error} role="alert">
            Google Analytics 속성 ID(config/app.ga4PropertyIds)가 설정되지 않았습니다.
          </p>
        )}
        {state.loading ? (
          <p className={page.loading} role="status">데이터 불러오는 중…</p>
        ) : (
          <Body realtime={state.realtime} daily={state.daily} today={today} />
        )}
      </div>
    </>
  );
}

function appInfo(id: string, fallbackName?: string): AppInfo {
  return APPS.find((a) => a.id === id) ?? { id, name: fallbackName ?? id, platform: [], iconColor: '#4A5468' };
}

// ---------- Platform split (Android / iOS in their own colors) ----------

function Split({ android, ios }: { android: number; ios: number }) {
  if (!android && !ios) return null;
  return (
    <span className={`num ${s.split}`}>
      {android > 0 && <span className={s.and}>Android {fmt(android)}</span>}
      {ios > 0 && <span className={s.ios}>iOS {fmt(ios)}</span>}
    </span>
  );
}

function Legend() {
  return (
    <span className={s.legend}>
      <span><i className={s.swAnd} aria-hidden /> Android</span>
      <span><i className={s.swIos} aria-hidden /> iOS</span>
    </span>
  );
}

// ---------- Page body ----------

function Body({ realtime, daily, today }: { realtime: Realtime | null; daily: AnalyticsDaily | null; today: string }) {
  const [appId, setAppId] = useState<string>('all');
  const lastDay = addDays(today, -1); // today is still filling up

  const appIds = useMemo(() => {
    const ids = new Set<string>([...Object.keys(daily?.apps ?? {}), ...(realtime?.apps.map((a) => a.appId) ?? [])]);
    return [...ids].sort(byAppOrder);
  }, [daily, realtime]);
  const nameOf = (id: string) => appInfo(id, daily?.names[id] ?? realtime?.apps.find((a) => a.appId === id)?.name).name;

  const series: DayPoint[] = appId === 'all' ? daily?.total ?? [] : daily?.apps[appId] ?? [];
  const andSeries = platformSeries(daily, appId, 'android');
  const iosSeries = platformSeries(daily, appId, 'ios');
  const chartDays = fillDays(series, lastDay, CHART_DAYS);
  const errors = [realtime?.error, daily?.error].filter((e): e is string => Boolean(e));
  const metrics = [
    { key: 'dau', label: '하루 사용자 (DAU)', sub: '일별 활성 사용자', color: 'var(--ad)' },
    { key: 'mau', label: '월간 사용자 (MAU)', sub: '각 날짜 기준 28일', color: 'var(--paid)' },
    { key: 'newUsers', label: '새 사용자', sub: '일별 신규', color: 'var(--inapp)' },
  ] as const;

  return (
    <main className={page.main}>
      <AppPicker appIds={appIds} value={appId} onChange={setAppId} nameOf={nameOf} />

      {errors.map((e) => (
        <p key={e} className={page.error} role="alert">
          {e}
        </p>
      ))}

      <RealtimeCard realtime={realtime} appId={appId} nameOf={nameOf} onPickApp={setAppId} />

      <div className={s.metrics}>
        {metrics.map((m) => {
          const now = changeAt(series, lastDay, m.key);
          return (
            <section key={m.key} className="card" aria-labelledby={`${m.key}-title`}>
              <h2 id={`${m.key}-title`} className={s.metricTitle}>
                {m.label} <span>{m.sub}</span>
              </h2>
              <p className={s.metricValue}>
                {fmt(now.value)}
                <span className={s.metricDelta}>
                  <Delta cur={now.value} prev={now.base > 0 ? now.base : null} prevText={`${fmt(now.base)}명`} /> 7일 전보다
                </span>
              </p>
              <Split android={changeAt(andSeries, lastDay, m.key).value} ios={changeAt(iosSeries, lastDay, m.key).value} />
              <LineChart points={chartDays.map((p) => ({ date: p.date, value: p[m.key] }))} color={m.color} label={m.label} />
            </section>
          );
        })}
      </div>

      <AppUsersTable selected={appId} onPick={setAppId} appIds={appIds} nameOf={nameOf} realtime={realtime} daily={daily} lastDay={lastDay} />

      <footer className={page.footer}>
        <p>출처는 Google Analytics 4입니다. 실시간은 지난 30분, 나머지는 어제({lastDay})까지이며 1분마다 갱신합니다.</p>
        <p>앱별·플랫폼별 값은 스트림별 값을 더한 것이라 전체 합계와 조금 다를 수 있습니다.</p>
        {daily?.timeZone && daily.timeZone !== 'Asia/Seoul' && <p>속성 시간대가 {daily.timeZone}이라 날짜 경계가 한국 시간과 다릅니다.</p>}
        {daily?.updatedAt && <p>일별 데이터는 {hhmm(daily.updatedAt)}에 갱신했습니다.</p>}
        {dataMode === 'mock' && <p>현재 예시 데이터로 표시 중입니다.</p>}
      </footer>
    </main>
  );
}

/** One tap per app; everything below follows the choice. */
function AppPicker({ appIds, value, onChange, nameOf }: { appIds: string[]; value: string; onChange: (id: string) => void; nameOf: (id: string) => string }) {
  return (
    <div className={s.picker} role="group" aria-label="앱 선택">
      <button type="button" aria-pressed={value === 'all'} onClick={() => onChange('all')}>
        전체 앱
      </button>
      {appIds.map((id) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
          <AppIcon app={appInfo(id, nameOf(id))} size={24} />
          {nameOf(id)}
        </button>
      ))}
    </div>
  );
}

// ---------- Realtime ----------

interface RealtimeView {
  activeUsers: number;
  android: number;
  ios: number;
  perMinute: number[];
  perMinuteAndroid: number[];
  perMinuteIos: number[];
  countries: NamedCount[];
}

/** All apps, or one app's slice. */
function realtimeView(realtime: Realtime | null, appId: string): RealtimeView {
  const empty = { activeUsers: 0, android: 0, ios: 0, perMinute: zeros(), perMinuteAndroid: zeros(), perMinuteIos: zeros(), countries: [] };
  if (!realtime) return empty;
  if (appId === 'all') return realtime;
  const a = realtime.apps.find((x) => x.appId === appId);
  return a ? { ...a, activeUsers: a.users } : empty;
}

function RealtimeCard({ realtime, appId, nameOf, onPickApp }: {
  realtime: Realtime | null;
  appId: string;
  nameOf: (id: string) => string;
  onPickApp: (id: string) => void;
}) {
  const view = realtimeView(realtime, appId);
  // Oldest → now. Each bar stacks Android (bottom) and iOS; anything else (e.g. web) sits on top in gray.
  const bars = view.perMinute
    .map((total, i) => {
      const and = view.perMinuteAndroid[i] ?? 0;
      const ios = view.perMinuteIos[i] ?? 0;
      return { ago: i, and, ios, other: Math.max(0, total - and - ios) };
    })
    .reverse();
  const max = Math.max(1, ...bars.map((b) => b.and + b.ios + b.other));
  const appName = appId === 'all' ? null : nameOf(appId);
  const pct = (n: number) => `${(n / max) * 100}%`;

  return (
    <section className={`card ${s.realtime}`} aria-labelledby="rt-title">
      <div className={s.rtMain}>
        <h2 id="rt-title" className="card-title">
          <span className={s.rtTitle}>
            지금 쓰는 사용자{appName && <span className={s.rtApp}>{appName}</span>}
          </span>
          <span className="card-sub">{realtime?.updatedAt ? `지난 30분, ${hhmm(realtime.updatedAt)} 기준` : '아직 받은 데이터가 없습니다'}</span>
        </h2>
        <div className={s.rtHead}>
          <b className={`num ${s.rtValue}`}>{fmt(view.activeUsers)}</b>
          <Split android={view.android} ios={view.ios} />
        </div>
        <div className={s.minutes} role="img" aria-label="분당 활성 사용자(Android·iOS), 30분 전부터 지금까지">
          {bars.map((b) => (
            <span key={b.ago} className={s.minute} title={`${b.ago === 0 ? '지금' : `${b.ago}분 전`}: Android ${b.and}명 · iOS ${b.ios}명${b.other ? ` · 기타 ${b.other}명` : ''}`}>
              {b.other > 0 && <i className={s.segOther} style={{ height: pct(b.other) }} />}
              {b.ios > 0 && <i className={s.segIos} style={{ height: pct(b.ios) }} />}
              {b.and > 0 && <i className={s.segAnd} style={{ height: pct(b.and) }} />}
              {b.and + b.ios + b.other === 0 && <i className={s.segEmpty} />}
            </span>
          ))}
        </div>
        <div className={s.minuteAxis}>
          <span aria-hidden>30분 전</span>
          <Legend />
          <span aria-hidden>지금</span>
        </div>
      </div>

      <div>
        <h3 className={s.h3}>국가</h3>
        {view.countries.length === 0 ? <p className={s.empty}>지금 접속한 사용자가 없습니다.</p> : <CountryMeters items={view.countries.slice(0, 7)} />}
      </div>
      {appId === 'all' && (
        <div>
          <h3 className={s.h3}>앱</h3>
          <AppMeters apps={realtime?.apps ?? []} nameOf={nameOf} onPick={onPickApp} />
        </div>
      )}
    </section>
  );
}

function CountryMeters({ items }: { items: NamedCount[] }) {
  const max = Math.max(1, ...items.map((c) => c.users));
  return (
    <ul className={s.meters}>
      {items.map((c) => (
        <li key={c.name}>
          <span className={s.meterName}>{countryName(c.name)}</span>
          <span className={s.track}>
            <i className={s.fill} style={{ width: `${(c.users / max) * 100}%` }} />
          </span>
          <span className={`num ${s.meterVal}`}>{fmt(c.users)}</span>
        </li>
      ))}
    </ul>
  );
}

function AppMeters({ apps, nameOf, onPick }: { apps: RealtimeApp[]; nameOf: (id: string) => string; onPick: (id: string) => void }) {
  if (apps.length === 0) return <p className={s.empty}>지금 접속한 사용자가 없습니다.</p>;
  const max = Math.max(1, ...apps.map((a) => a.users));
  return (
    <ul className={s.meters}>
      {[...apps].sort((a, b) => byAppOrder(a.appId, b.appId)).map((a) => (
        <li key={a.appId}>
          <button type="button" onClick={() => onPick(a.appId)} title={`Android ${a.android}명, iOS ${a.ios}명`}>
            <span className={s.meterName}>
              <AppIcon app={appInfo(a.appId, nameOf(a.appId))} size={20} /> {nameOf(a.appId)}
            </span>
            <span className={s.track}>
              <i className={s.fillAnd} style={{ width: `${(a.android / max) * 100}%` }} />
              <i className={s.fillIos} style={{ width: `${(a.ios / max) * 100}%` }} />
            </span>
            <span className={`num ${s.meterVal}`}>{fmt(a.users)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

// ---------- Table ----------

function AppUsersTable({ appIds, selected, onPick, nameOf, realtime, daily, lastDay }: {
  appIds: string[];
  selected: string;
  onPick: (id: string) => void;
  nameOf: (id: string) => string;
  realtime: Realtime | null;
  daily: AnalyticsDaily | null;
  lastDay: string;
}) {
  const pickApp = (id: string) => {
    onPick(id);
    window.scrollTo({ top: 0 });
  };
  return (
    <section className="card" aria-labelledby="apps-users-title">
      <h2 id="apps-users-title" className="card-title">
        앱별 사용자 <span className="card-sub">증감은 7일 전 대비. 앱을 누르면 위 그래프가 바뀝니다</span>
      </h2>
      {appIds.length === 0 ? (
        <p className={s.empty}>아직 받은 데이터가 없습니다.</p>
      ) : (
        <table className={s.table}>
          <thead>
            <tr>
              <th scope="col">앱</th>
              <th scope="col" className={s.r}>지금</th>
              <th scope="col" className={s.wide}>지금 접속 국가</th>
              <th scope="col" className={s.r}>DAU</th>
              <th scope="col" className={`${s.r} ${s.wide}`}>MAU</th>
              <th scope="col" className={`${s.r} ${s.wide}`} title="DAU ÷ MAU. 한 달 사용자 가운데 하루에 쓰는 비율">DAU/MAU</th>
              <th scope="col" className={s.wide}>DAU 14일</th>
            </tr>
          </thead>
          <tbody>
            {appIds.map((id) => {
              const rt = realtime?.apps.find((a) => a.appId === id);
              const series = daily?.apps[id] ?? [];
              const and = daily?.platforms[id]?.android ?? [];
              const ios = daily?.platforms[id]?.ios ?? [];
              const dau = changeAt(series, lastDay, 'dau');
              const mau = changeAt(series, lastDay, 'mau');
              const metric = (key: 'dau' | 'mau', m: typeof dau) =>
                m.value > 0 || m.base > 0 ? (
                  <>
                    <span className={`num ${s.big}`}>
                      <Delta cur={m.value} prev={m.base > 0 ? m.base : null} prevText={`${fmt(m.base)}명`} /> {fmt(m.value)}
                    </span>
                    <Split android={changeAt(and, lastDay, key).value} ios={changeAt(ios, lastDay, key).value} />
                  </>
                ) : (
                  <span className={s.zero}>–</span>
                );
              return (
                <tr key={id} className={selected === id ? s.selected : undefined}>
                  <th scope="row">
                    <button type="button" className={s.app} onClick={() => pickApp(id)}>
                      <AppIcon app={appInfo(id, nameOf(id))} size={36} />
                      {nameOf(id)}
                    </button>
                  </th>
                  <td className={s.r}>
                    {rt?.users ? (
                      <>
                        <span className={`num ${s.big}`}>{fmt(rt.users)}</span>
                        <Split android={rt.android} ios={rt.ios} />
                      </>
                    ) : (
                      <span className={s.zero}>–</span>
                    )}
                  </td>
                  <td className={s.wide}>{rt?.countries.slice(0, 3).map((c) => `${countryName(c.name)} ${c.users}`).join(', ') || <span className={s.zero}>–</span>}</td>
                  <td className={s.r}>{metric('dau', dau)}</td>
                  <td className={`${s.r} ${s.wide}`}>{metric('mau', mau)}</td>
                  <td className={`num ${s.r} ${s.wide}`}>{mau.value > 0 ? `${((dau.value / mau.value) * 100).toFixed(1)}%` : <span className={s.zero}>–</span>}</td>
                  <td className={s.wide}><Spark values={fillDays(series, lastDay, 14).map((p) => p.dau)} label={`${nameOf(id)} DAU 14일 추이`} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Spark({ values, label }: { values: number[]; label: string }) {
  const w = 104;
  const h = 30;
  const max = Math.max(...values);
  if (max === 0) return <span className={s.zero}>–</span>;
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 3 - (v / max) * (h - 6)).toFixed(1)}`).join('');
  return (
    <svg width={w} height={h} role="img" aria-label={label} className={s.spark}>
      <path d={d} />
    </svg>
  );
}
