import { useEffect, useMemo, useState } from 'react';
import { useAuth, type SessionUser } from '../../app/auth';
import { dataMode } from '../../lib/firebase';
import { addDays, hhmm, kstDateKey } from '../../lib/kst';
import appsJson from '../../data/apps.json';
import type { AppInfo } from '../../data/types';
import {
  changeAt, countryName, fillDays, platformSeries, useAnalytics,
  type AnalyticsDaily, type DayPoint, type NamedCount, type Realtime, type RealtimeApp,
} from '../../data/analytics';
import { AppIcon } from '../dashboard/AppIcon';
import { ChevronIcon } from '../dashboard/Icons';
import { Header } from '../dashboard/Header';
import { useScrolled } from '../dashboard/DashboardPage';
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
  const scrolled = useScrolled();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  const today = kstDateKey(now);
  const state = useAnalytics(today);

  return (
    <>
      <div className={`${page.headerBar} ${scrolled ? page.scrolled : ''}`}>
        <div className={page.headerInner}>
          <Header screen="analytics" now={now} email={user.email} photoURL={user.photoURL} onLogout={signOut} />
        </div>
      </div>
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

function Split({ android, ios, block = false }: { android: number; ios: number; block?: boolean }) {
  if (!android && !ios) return null;
  return (
    <span className={`${s.split} ${block ? s.splitBlock : ''}`}>
      {android > 0 && (
        <span className={s.and}>
          Android <span className="num">{fmt(android)}</span>
        </span>
      )}
      {android > 0 && ios > 0 && <span className={s.dot}> · </span>}
      {ios > 0 && (
        <span className={s.ios}>
          iOS <span className="num">{fmt(ios)}</span>
        </span>
      )}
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
    const order = (id: string) => {
      const i = APPS.findIndex((a) => a.id === id);
      return i < 0 ? 999 : i;
    };
    const live = new Map((realtime?.apps ?? []).map((a) => [a.appId, a.users]));
    // Most realtime users first; ties keep the apps.json order.
    return [...ids].sort((a, b) => (live.get(b) ?? 0) - (live.get(a) ?? 0) || order(a) - order(b) || a.localeCompare(b));
  }, [daily, realtime]);
  const nameOf = (id: string) => appInfo(id, daily?.names[id] ?? realtime?.apps.find((a) => a.appId === id)?.name).name;

  const series: DayPoint[] = appId === 'all' ? daily?.total ?? [] : daily?.apps[appId] ?? [];
  const andSeries = platformSeries(daily, appId, 'android');
  const iosSeries = platformSeries(daily, appId, 'ios');
  const chartDays = fillDays(series, lastDay, CHART_DAYS);
  const errors = [realtime?.error, daily?.error].filter((e): e is string => Boolean(e));
  const kpi = (key: 'dau' | 'mau' | 'newUsers') => ({
    ...changeAt(series, lastDay, key),
    android: changeAt(andSeries, lastDay, key).value,
    ios: changeAt(iosSeries, lastDay, key).value,
  });

  return (
    <main className={page.main}>
      <AppPicker appIds={appIds} value={appId} onChange={setAppId} nameOf={nameOf} />

      {errors.map((e) => (
        <p key={e} className={page.error} role="alert">
          {e}
        </p>
      ))}

      <RealtimeCard realtime={realtime} appId={appId} nameOf={nameOf} onPickApp={setAppId} />

      <div className={s.kpis}>
        <Kpi label="DAU" sub={`${lastDay} 하루`} {...kpi('dau')} />
        <Kpi label="MAU" sub="최근 28일" {...kpi('mau')} />
        <Kpi label="신규 사용자" sub={`${lastDay} 하루`} {...kpi('newUsers')} />
      </div>

      <div className={s.charts}>
        <section className="card" aria-labelledby="dau-title">
          <h2 id="dau-title" className="card-title">
            DAU 추이 <span className="card-sub">최근 {CHART_DAYS}일 · 일별 활성 사용자</span>
          </h2>
          <LineChart points={chartDays.map((p) => ({ date: p.date, value: p.dau }))} color="var(--ad)" label="DAU" />
        </section>
        <section className="card" aria-labelledby="mau-title">
          <h2 id="mau-title" className="card-title">
            MAU 추이 <span className="card-sub">최근 {CHART_DAYS}일 · 각 날짜 기준 28일 활성 사용자</span>
          </h2>
          <LineChart points={chartDays.map((p) => ({ date: p.date, value: p.mau }))} color="var(--paid)" label="MAU" />
        </section>
        <section className="card" aria-labelledby="new-title">
          <h2 id="new-title" className="card-title">
            새 사용자 추이 <span className="card-sub">최근 {CHART_DAYS}일 · 일별 신규 사용자</span>
          </h2>
          <LineChart points={chartDays.map((p) => ({ date: p.date, value: p.newUsers }))} color="var(--inapp)" label="새 사용자" />
        </section>
      </div>

      <AppUsersTable appIds={appIds} nameOf={nameOf} realtime={realtime} daily={daily} lastDay={lastDay} />

      <footer className={page.footer}>
        <p>출처: Google Analytics 4 (Firebase Analytics). 실시간은 지난 30분, DAU·MAU는 어제까지의 완료된 날 기준이며 1분마다 갱신합니다.</p>
        <p>MAU는 GA4의 28일 활성 사용자입니다. 증감은 7일 전 같은 요일 대비입니다. 앱별·플랫폼별 값은 스트림별 값을 더한 것이라 전체 합계와 조금 다를 수 있습니다.</p>
        {daily?.timeZone && daily.timeZone !== 'Asia/Seoul' && <p>속성 시간대가 {daily.timeZone}이라 날짜 경계가 한국 시간과 다릅니다.</p>}
        {daily?.updatedAt && <p>일별 데이터 갱신: <span className="num">{hhmm(daily.updatedAt)}</span></p>}
        {dataMode === 'mock' && <p className={page.mock}>현재 목업 데이터로 표시 중입니다.</p>}
      </footer>
    </main>
  );
}

function AppPicker({ appIds, value, onChange, nameOf }: { appIds: string[]; value: string; onChange: (id: string) => void; nameOf: (id: string) => string }) {
  return (
    <div className={s.picker}>
      <span className={s.pickerIcon} aria-hidden>
        {value === 'all' ? <span className={s.allMark}>All</span> : <AppIcon app={appInfo(value, nameOf(value))} size={24} />}
      </span>
      <label className="sr-only" htmlFor="app-picker">앱 선택</label>
      <select id="app-picker" className={s.select} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="all">전체 앱</option>
        {appIds.map((id) => (
          <option key={id} value={id}>
            {nameOf(id)}
          </option>
        ))}
      </select>
      <span className={s.pickerChevron} aria-hidden>
        <ChevronIcon />
      </span>
    </div>
  );
}

function Change({ value }: { value: number | null }) {
  if (value === null) return <span className={s.flat}>—</span>;
  const up = value >= 0;
  return (
    <span className={`num ${s.chg} ${up ? s.up : s.down}`}>
      <span aria-hidden>{up ? '▲' : '▼'}</span>
      <span className="sr-only">{up ? '증가' : '감소'}</span> {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function Kpi({ label, sub, value, change, android, ios }: { label: string; sub: string; value: number; change: number | null; android: number; ios: number }) {
  return (
    <section className={`card ${s.kpi}`}>
      <span className={s.kpiLabel}>
        {label} <span className={s.kpiSub}>{sub}</span>
      </span>
      <b className={`num ${s.kpiValue}`}>{fmt(value)}</b>
      <Split android={android} ios={ios} />
      <span className={s.kpiFoot}>
        <Change value={change} /> <span className={s.kpiSub}>7일 전 대비</span>
      </span>
    </section>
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

type Tab = 'country' | 'app';

function RealtimeCard({ realtime, appId, nameOf, onPickApp }: {
  realtime: Realtime | null;
  appId: string;
  nameOf: (id: string) => string;
  onPickApp: (id: string) => void;
}) {
  const [tab, setTab] = useState<Tab>('country');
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
            <span className={s.liveDot} aria-hidden /> 실시간 사용자{appName && <span className={s.rtApp}> · {appName}</span>}
          </span>
          <span className="card-sub">{realtime?.updatedAt ? `${hhmm(realtime.updatedAt)} 기준 · 지난 30분` : '아직 받은 데이터가 없습니다'}</span>
        </h2>
        <div className={s.rtHead}>
          <b className={`num ${s.rtValue}`}>{fmt(view.activeUsers)}</b>
          <Split android={view.android} ios={view.ios} block />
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

      <div className={s.rtSide}>
        <div className={s.tabs} role="tablist" aria-label="실시간 사용자 나눠 보기">
          {([['country', '국가별'], ['app', '앱별']] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`rt-tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`rt-panel-${id}`}
              className={s.tab}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`rt-panel-${tab}`} aria-labelledby={`rt-tab-${tab}`}>
          {tab === 'country' ? (
            view.countries.length === 0 ? (
              <p className={s.empty}>지금 접속한 사용자가 없습니다.</p>
            ) : (
              <CountryMeters items={view.countries.slice(0, 6)} />
            )
          ) : (
            <AppMeters apps={realtime?.apps ?? []} selected={appId} nameOf={nameOf} onPick={onPickApp} />
          )}
        </div>
      </div>
    </section>
  );
}

function CountryMeters({ items }: { items: NamedCount[] }) {
  const total = items.reduce((a, c) => a + c.users, 0);
  return (
    <ul className={s.meters}>
      {items.map((c) => (
        <li key={c.name}>
          <span className={s.meterName}>{countryName(c.name)}</span>
          <span className={`num ${s.meterVal}`}>{fmt(c.users)}</span>
          <span className={s.track}>
            <span className={s.fill} style={{ width: `${total ? (c.users / total) * 100 : 0}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function AppMeters({ apps, selected, nameOf, onPick }: { apps: RealtimeApp[]; selected: string; nameOf: (id: string) => string; onPick: (id: string) => void }) {
  if (apps.length === 0) return <p className={s.empty}>지금 접속한 사용자가 없습니다.</p>;
  const max = Math.max(1, ...apps.map((a) => a.users));
  return (
    <ul className={s.meters}>
      {apps.slice(0, 8).map((a) => (
        <li key={a.appId}>
          <button type="button" className={`${s.meterBtn} ${selected === a.appId ? s.meterOn : ''}`} onClick={() => onPick(selected === a.appId ? 'all' : a.appId)} aria-pressed={selected === a.appId}>
            <span className={s.meterName}>
              <AppIcon app={appInfo(a.appId, nameOf(a.appId))} size={16} /> {nameOf(a.appId)}
            </span>
            <span className={s.meterVal}>
              <span className="num">{fmt(a.users)}</span>
            </span>
            <span className={s.track}>
              <span className={s.fillAnd} style={{ width: `${(a.android / max) * 100}%` }} />
              <span className={s.fillIos} style={{ width: `${(a.ios / max) * 100}%` }} />
            </span>
            <Split android={a.android} ios={a.ios} block />
          </button>
        </li>
      ))}
    </ul>
  );
}

// ---------- Table ----------

function AppUsersTable({ appIds, nameOf, realtime, daily, lastDay }: {
  appIds: string[];
  nameOf: (id: string) => string;
  realtime: Realtime | null;
  daily: AnalyticsDaily | null;
  lastDay: string;
}) {
  return (
    <section className="card" aria-labelledby="apps-users-title">
      <h2 id="apps-users-title" className="card-title">
        앱별 사용자 <span className="card-sub">DAU·MAU는 {lastDay} 기준</span>
      </h2>
      <div className={s.scroll}>
        <table className={s.table}>
          <thead>
            <tr>
              <th scope="col">앱</th>
              <th scope="col" className={s.r}>실시간</th>
              <th scope="col">실시간 국가</th>
              <th scope="col" className={s.r}>DAU</th>
              <th scope="col" className={s.r}>증감</th>
              <th scope="col" className={s.r}>MAU</th>
              <th scope="col" className={s.r}>증감</th>
              <th scope="col">DAU 14일</th>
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
              const app = appInfo(id, nameOf(id));
              return (
                <tr key={id}>
                  <th scope="row">
                    <span className={s.app}>
                      <AppIcon app={app} size={28} />
                      <span>{app.name}</span>
                    </span>
                  </th>
                  <td className={`${s.r} ${rt?.users ? '' : s.zero}`}>
                    <span className="num">{fmt(rt?.users ?? 0)}</span>
                    {rt && <Split android={rt.android} ios={rt.ios} block />}
                  </td>
                  <td className={s.countries}>{rt?.countries.slice(0, 3).map((c) => `${countryName(c.name)} ${c.users}`).join(' · ') || '—'}</td>
                  <td className={s.r}>
                    <span className="num">{fmt(dau.value)}</span>
                    <Split android={changeAt(and, lastDay, 'dau').value} ios={changeAt(ios, lastDay, 'dau').value} block />
                  </td>
                  <td className={s.r}><Change value={dau.change} /></td>
                  <td className={s.r}>
                    <span className="num">{fmt(mau.value)}</span>
                    <Split android={changeAt(and, lastDay, 'mau').value} ios={changeAt(ios, lastDay, 'mau').value} block />
                  </td>
                  <td className={s.r}><Change value={mau.change} /></td>
                  <td><Spark values={fillDays(series, lastDay, 14).map((p) => p.dau)} label={`${app.name} DAU 14일 추이`} /></td>
                </tr>
              );
            })}
            {appIds.length === 0 && (
              <tr>
                <td colSpan={8} className={s.zero}>아직 받은 데이터가 없습니다.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Spark({ values, label }: { values: number[]; label: string }) {
  const w = 96;
  const h = 26;
  const max = Math.max(1, ...values);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 3 - (v / max) * (h - 6)).toFixed(1)}`).join('');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className={s.spark}>
      <path d={d} fill="none" stroke="var(--ad)" strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}
