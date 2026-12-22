import { useEffect, useMemo, useState } from 'react';
import { useAuth, type SessionUser } from '../../app/auth';
import { relativeTime } from '../../lib/format';
import { kstDateKey } from '../../lib/kst';
import appsJson from '../../data/apps.json';
import type { AppInfo } from '../../data/types';
import { byAppOrder } from '../../data/appOrder';
import { useAnalytics, type RealtimeApp } from '../../data/analytics';
import { AppIcon } from '../dashboard/AppIcon';
import { Header } from '../dashboard/Header';
import { timeLabel } from '../dashboard/SyncStatus';
import page from '../dashboard/DashboardPage.module.css';
import { sceneFor } from './scenes';
import { MAX_AVATARS } from './sim';
import { World } from './World';
import s from './Fun.module.css';

const APPS = appsJson as AppInfo[];
const fmt = (n: number) => n.toLocaleString('ko-KR');

interface Place {
  app: AppInfo;
  live: RealtimeApp | null;
  connected: boolean; // the app has a GA4 stream
}

export function FunPage({ user }: { user: SessionUser }) {
  const { signOut } = useAuth();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  const state = useAnalytics(kstDateKey(now));

  const places = useMemo<Place[]>(() => {
    const live = new Map((state.realtime?.apps ?? []).map((a) => [a.appId, a]));
    const known = new Set([...live.keys(), ...Object.keys(state.daily?.apps ?? {})]);
    const extra = [...live.values()]
      .filter((a) => !APPS.some((x) => x.id === a.appId))
      .map((a): AppInfo => ({ id: a.appId, name: a.name, platform: [], iconColor: '#4A5468' }));
    return [...APPS, ...extra]
      .map((app) => ({ app, live: live.get(app.id) ?? null, connected: known.has(app.id) }))
      .sort((a, b) => byAppOrder(a.app.id, b.app.id));
  }, [state.realtime, state.daily]);

  const total = state.realtime?.activeUsers ?? 0;
  const updatedAt = state.realtime?.updatedAt ?? null;

  return (
    <>
      <Header screen="fun" now={now} user={user} onLogout={signOut} />
      <div className={page.page}>
        {state.realtime?.error && (
          <p className={page.error} role="alert">
            {state.realtime.error}
          </p>
        )}
        {state.loading ? (
          <p className={page.loading} role="status">데이터 불러오는 중…</p>
        ) : (
          <>
            <div className={s.top}>
              <p className={s.intro}>
                지난 30분 동안 앱을 쓴 사람 수만큼 아바타가 돌아다닙니다. 머리 위는 접속 국가와 플랫폼이에요. 지금 모두{' '}
                <b className="num">{fmt(total)}</b>명.
              </p>
              <p className={`num ${s.updated}`}>
                {updatedAt ? (
                  <>
                    최근 업데이트 <b>{timeLabel(updatedAt, now)}</b> ({relativeTime(updatedAt, now)})
                  </>
                ) : (
                  '아직 받은 데이터가 없습니다'
                )}
              </p>
            </div>
            <div className={s.grid}>
              {places.map((pl, i) => (
                <PlaceCard key={pl.app.id} place={pl} seed={i + 1} />
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}

function PlaceCard({ place, seed }: { place: Place; seed: number }) {
  const { app, live, connected } = place;
  const scene = sceneFor(app.id);
  const users = live?.users ?? 0;
  const crowd = live?.crowd ?? [];
  const capped = users > MAX_AVATARS;
  const label = `${app.name} ${scene.name}: 실시간 사용자 ${fmt(users)}명`;
  return (
    <section className={`card ${s.place}`}>
      <header className={s.head}>
        <AppIcon app={app} size={30} />
        <div className={s.titles}>
          <h2 className={s.name}>{app.name}</h2>
          <span className={s.scene}>{scene.name}</span>
        </div>
        <div className={s.count}>
          {connected ? (
            <>
              <span>
                <b className="num">{fmt(users)}</b>명
              </span>
              {live && (live.android > 0 || live.ios > 0) && (
                <span className={s.split}>
                  {live.android > 0 && <span className={s.and}>Android {fmt(live.android)}</span>}
                  {live.android > 0 && live.ios > 0 && ' · '}
                  {live.ios > 0 && <span className={s.ios}>iOS {fmt(live.ios)}</span>}
                </span>
              )}
            </>
          ) : (
            <span className={s.muted}>Analytics 미연결</span>
          )}
        </div>
      </header>
      <div className={s.stage}>
        <World scene={scene} crowd={crowd} seed={seed} label={label} />
        {connected && users === 0 && <span className={s.quiet}>지금은 조용해요</span>}
        {!connected && <span className={s.quiet}>GA4 속성이 연결되면 사용자가 나타나요</span>}
      </div>
      {capped && <p className={s.note}>아바타는 {MAX_AVATARS}명까지만 그려요 (국가·플랫폼 비율 유지)</p>}
    </section>
  );
}
