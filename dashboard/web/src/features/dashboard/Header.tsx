import { useEffect, useRef, useState } from 'react';
import { navigate } from '../../app/router';
import { useTheme, type Theme } from '../../app/theme';
import type { SessionUser } from '../../app/auth';
import { requestSync } from '../../data/requestSync';
import type { Period, SyncInfo } from '../../data/types';
import { hhmm, kstLongDate } from '../../lib/kst';
import { LogoMark, RefreshIcon } from './Icons';
import { Popover } from './Popover';
import { SyncStatus, syncHealth } from './SyncStatus';
import s from './Header.module.css';

const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: '오늘' },
  { id: 'yesterday', label: '어제' },
  { id: '7d', label: '7일' },
  { id: 'month', label: '이번 달' },
];

export type Screen = 'revenue' | 'analytics' | 'fun';

const SCREENS: { id: Screen; path: string; label: string; title: string }[] = [
  { id: 'revenue', path: '/', label: '수익', title: '수익 대시보드' },
  { id: 'analytics', path: '/analytics', label: '사용자', title: '사용자 분석' },
  { id: 'fun', path: '/fun', label: 'Fun', title: '실시간 놀이터' },
];

const THEMES: { id: Theme; label: string }[] = [
  { id: 'system', label: '기기 설정' },
  { id: 'light', label: '밝게' },
  { id: 'dark', label: '어둡게' },
];

interface Props {
  screen: Screen;
  now: Date;
  user: SessionUser;
  onLogout: () => void;
  /** Revenue screen only: period toggle and data-sync status. */
  revenue?: { period: Period; onPeriod: (p: Period) => void; sync: SyncInfo[]; syncedAt: Date | null };
}

/** Top bar for every screen. On phones the screen links move to a bar at the bottom. */
export function Header({ screen, now, user, onLogout, revenue }: Props) {
  const title = SCREENS.find((x) => x.id === screen)!.title;
  const scrolled = useScrolled();
  return (
    <>
      <header className={`${s.bar} ${scrolled ? s.scrolled : ''}`}>
        <div className={s.inner}>
          <LogoMark size={34} />
          <h1 className="sr-only">{title}</h1>
          <ScreenLinks screen={screen} className={s.nav} />
          <span className={s.date}>{kstLongDate(now)}</span>

          {revenue && (
            <div className={`seg ${s.periods}`} role="group" aria-label="기간 선택">
              {PERIODS.map((p) => (
                <button key={p.id} type="button" aria-pressed={revenue.period === p.id} onClick={() => revenue.onPeriod(p.id)}>
                  {p.label}
                </button>
              ))}
            </div>
          )}

          <div className={s.end}>
            {revenue && <SyncControl items={revenue.sync} syncedAt={revenue.syncedAt} now={now} userEmail={user.email} />}
            <AccountMenu user={user} onLogout={onLogout} />
          </div>
        </div>
      </header>
      <ScreenLinks screen={screen} className={s.tabbar} />
    </>
  );
}

function ScreenLinks({ screen, className }: { screen: Screen; className: string }) {
  return (
    <nav className={className} aria-label="화면 이동">
      {SCREENS.map((x) => (
        <a
          key={x.id}
          href={x.path}
          aria-current={x.id === screen ? 'page' : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            if (x.id === screen) return;
            navigate(x.path);
            window.scrollTo(0, 0);
          }}
        >
          {x.label}
        </a>
      ))}
    </nav>
  );
}

/** One quiet line while everything works; details of each source open on click. */
function SyncControl({ items, syncedAt, now, userEmail }: { items: SyncInfo[]; syncedAt: Date | null; now: Date; userEmail: string }) {
  const sync = useManualSync();
  const health = syncHealth(items, now);
  const time = syncedAt ? `${hhmm(syncedAt)} 갱신` : '갱신 전';
  return (
    <div className={s.sync}>
      <Popover
        label="데이터 연동 상태"
        className={s.syncBtn}
        button={
          <>
            <span className={`${s.dot} ${s[health]}`} aria-hidden />
            <span aria-live="polite" className={sync.tone === 'error' ? s.syncError : undefined}>
              {sync.text ?? (health === 'error' ? '연동 오류' : health === 'warn' ? '확인 필요' : time)}
            </span>
          </>
        }
      >
        <SyncStatus items={items} now={now} userEmail={userEmail} />
      </Popover>
      <button
        type="button"
        className={`${s.iconBtn} ${sync.running ? s.spinning : ''}`}
        aria-label="지금 동기화"
        title="지금 동기화"
        onClick={sync.run}
        disabled={sync.running}
      >
        <RefreshIcon />
      </button>
    </div>
  );
}

function AccountMenu({ user, onLogout }: { user: SessionUser; onLogout: () => void }) {
  const [theme, setTheme] = useTheme();
  return (
    <Popover
      label="계정과 화면 설정"
      className={s.avatarBtn}
      button={
        user.photoURL ? (
          <img className={s.avatar} src={user.photoURL} alt="" referrerPolicy="no-referrer" />
        ) : (
          <span className={s.avatar} aria-hidden>
            {user.email[0]?.toUpperCase()}
          </span>
        )
      }
    >
      <p className={s.email}>{user.email}</p>
      <div className={`seg ${s.themes}`} role="group" aria-label="화면 밝기">
        {THEMES.map((t) => (
          <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => setTheme(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <button type="button" className={s.logout} onClick={onLogout}>
        로그아웃
      </button>
    </Popover>
  );
}

/** True once content slides under the sticky bar. */
function useScrolled(threshold = 4) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);
  return scrolled;
}

/** Runs requestSync and shows a short status in place of the sync time for a few seconds. */
function useManualSync() {
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flash = (text: string, tone: 'ok' | 'error') => {
    setMsg({ text, tone });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 4000);
  };

  const run = async () => {
    if (running) return;
    setRunning(true);
    setMsg({ text: '갱신 중…', tone: 'ok' });
    try {
      const r = await requestSync();
      if (r.status === 'failed') flash(r.message ?? '갱신 실패', 'error');
      else if (r.status === 'recent') flash('방금 갱신했습니다', 'ok');
      else flash('갱신 완료', 'ok');
    } catch {
      flash('갱신 실패', 'error');
    } finally {
      setRunning(false);
    }
  };

  return { running, run, text: msg?.text ?? null, tone: msg?.tone ?? 'ok' };
}
