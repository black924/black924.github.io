import { useEffect, useRef, useState } from 'react';
import { hhmm, kstLongDate } from '../../lib/kst';
import { requestSync } from '../../data/requestSync';
import { navigate } from '../../app/router';
import type { Period } from '../../data/types';
import { ChevronIcon, LogoMark, LogoutIcon, RefreshIcon } from './Icons';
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

interface Props {
  screen: Screen;
  now: Date;
  /** Revenue screen only: LIVE sync pill and period toggle. */
  syncedAt?: Date | null;
  period?: Period;
  onPeriod?: (p: Period) => void;
  email: string;
  photoURL: string | null;
  onLogout: () => void;
}

export function Header({ screen, now, syncedAt, period, onPeriod, email, photoURL, onLogout }: Props) {
  const current = SCREENS.find((x) => x.id === screen)!;
  return (
    <header className={s.header}>
      <div className={s.brand}>
        <LogoMark size={36} />
        <div>
          <h1 className={s.title}>{current.title}</h1>
          <p className={s.date}>{kstLongDate(now)}</p>
        </div>
      </div>

      <nav className={`${s.toggle} ${s.nav}`} aria-label="화면 이동">
        {SCREENS.map((x) => (
          <a
            key={x.id}
            href={x.path}
            className={s.toggleBtn}
            aria-current={x.id === screen ? 'page' : undefined}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              if (x.id !== screen) navigate(x.path);
            }}
          >
            {x.label}
          </a>
        ))}
      </nav>

      <div className={s.controls}>
        {onPeriod && <LiveSync syncedAt={syncedAt ?? null} />}

        {onPeriod && (
        <div className={`${s.toggle} ${s.periods}`} role="group" aria-label="기간 선택">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={s.toggleBtn}
              aria-pressed={period === p.id}
              onClick={() => onPeriod(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
        )}

        <div className={s.account}>
          {photoURL ? (
            <img className={s.avatar} src={photoURL} alt="" referrerPolicy="no-referrer" />
          ) : (
            <span className={s.avatar} aria-hidden>
              {email[0]?.toUpperCase()}
            </span>
          )}
          <span className={s.email}>{email}</span>
        </div>
        <button type="button" className={s.iconBtn} aria-label="로그아웃" title="로그아웃" onClick={onLogout}>
          <LogoutIcon />
        </button>
      </div>
    </header>
  );
}

/**
 * LIVE dot + last sync time + manual refresh. On phones it floats under the fixed header, on the
 * right, and can be collapsed to just the expand and refresh buttons.
 */
function LiveSync({ syncedAt }: { syncedAt: Date | null }) {
  const sync = useManualSync();
  const [collapsed, setCollapsed] = useCollapsed();
  return (
    <span className={`${s.live} ${collapsed ? s.collapsed : ''}`}>
      <button
        type="button"
        className={s.collapseBtn}
        aria-label={collapsed ? '동기화 정보 펼치기' : '동기화 정보 접기'}
        aria-expanded={!collapsed}
        onClick={() => setCollapsed(!collapsed)}
      >
        <ChevronIcon />
      </button>
      <span className={s.liveDot} aria-hidden />
      <span className={s.liveLabel}>LIVE</span>
      <span aria-live="polite" className={`${s.syncText} ${sync.tone === 'error' ? s.syncError : ''}`}>
        {sync.text ??
          (syncedAt ? (
            <>
              <span className="num">{hhmm(syncedAt)}</span> 동기화
            </>
          ) : (
            '동기화 전'
          ))}
      </span>
      <button
        type="button"
        className={`${s.refreshBtn} ${sync.running ? s.spinning : ''}`}
        aria-label="지금 동기화"
        title="지금 동기화"
        onClick={sync.run}
        disabled={sync.running}
      >
        <RefreshIcon />
      </button>
    </span>
  );
}

const COLLAPSE_KEY = 'hnh.liveSync.collapsed';

/** Collapsed state of the floating sync pill, remembered per browser when storage is available. */
function useCollapsed(): [boolean, (v: boolean) => void] {
  const [collapsed, setState] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const set = (v: boolean) => {
    setState(v);
    try {
      localStorage.setItem(COLLAPSE_KEY, v ? '1' : '0');
    } catch {
      // Storage blocked: keep the in-memory state only.
    }
  };
  return [collapsed, set];
}

/** Runs requestSync and shows a short status in place of "HH:MM 동기화" for a few seconds. */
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
