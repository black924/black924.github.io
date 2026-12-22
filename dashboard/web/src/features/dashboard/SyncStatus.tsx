import { addDays, hhmm, kstDateKey, shortDay } from '../../lib/kst';
import { relativeTime } from '../../lib/format';
import type { SyncInfo, SyncSource } from '../../data/types';
import s from './SyncStatus.module.css';

const META: Record<SyncSource, { name: string; method: string }> = {
  admob: { name: 'AdMob', method: '30분마다 · Unity Ads 포함' },
  google_play: { name: 'Google Play', method: '결제 즉시 + 재무 리포트' },
  app_store: { name: 'App Store', method: '결제 즉시 + Sales 리포트' },
  reconcile: { name: '일일 보정', method: '매일 04:00 공식 리포트로 확정' },
};

const CONNECT_URL = import.meta.env.VITE_ADMOB_CONNECT_URL;
const STATE_LABEL = { ok: '정상', error: '오류', scheduled: '예약됨', pending: '연결 전' } as const;

/** AdMob runs every 30 minutes; three missed runs mean something is stuck even without an error. */
const LATE_MS = 90 * 60_000;
export const isLate = (it: SyncInfo, now: Date) =>
  it.source === 'admob' && it.state === 'ok' && it.lastRunAt !== undefined && now.getTime() - it.lastRunAt.getTime() > LATE_MS;

/** The worst state over all sources, for the dot in the top bar. */
export function syncHealth(items: SyncInfo[], now: Date): 'ok' | 'warn' | 'error' | 'idle' {
  if (items.some((i) => i.state === 'error')) return 'error';
  if (items.some((i) => i.warning || isLate(i, now))) return 'warn';
  return items.some((i) => i.state === 'ok') ? 'ok' : 'idle';
}

export function admobConnectUrl(userEmail?: string) {
  return CONNECT_URL && userEmail ? `${CONNECT_URL}?login_hint=${encodeURIComponent(userEmail)}` : CONNECT_URL;
}

export function sourceName(source: SyncSource) {
  return META[source].name;
}

export function SyncStatus({ items, now, userEmail }: { items: SyncInfo[]; now: Date; userEmail?: string }) {
  const connectUrl = admobConnectUrl(userEmail);
  return (
    <ul className={s.list}>
      {items.map((it) => {
        const late = isLate(it, now);
        return (
          <li key={it.source}>
            <span className={s.text}>
              <span className={s.name}>
                {META[it.source].name}
                <span className={`${s.tag} ${it.state === 'error' ? s.error : late || it.warning ? s.warn : ''}`}>{late ? '지연' : STATE_LABEL[it.state]}</span>
              </span>
              <span className={s.method}>{META[it.source].method}</span>
              {it.lastError && <span className={s.error}>{it.lastError}</span>}
              {it.warning && <span className={s.warn}>{it.warning}</span>}
              {it.source === 'admob' && it.state !== 'ok' && connectUrl && (
                <a className={s.connect} href={connectUrl} target="_blank" rel="noopener">
                  {it.state === 'pending' ? 'AdMob 연결' : 'AdMob 다시 연결'}
                </a>
              )}
            </span>
            <span className={`num ${s.time}`}>
              {it.lastRunAt ? (
                <>
                  {timeLabel(it.lastRunAt, now)}
                  <span>{relativeTime(it.lastRunAt, now)}</span>
                </>
              ) : (
                '–'
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** "14:21" today, "어제 14:21" or with the date before that. */
export function timeLabel(at: Date, now: Date) {
  const day = kstDateKey(at);
  const today = kstDateKey(now);
  if (day === today) return hhmm(at);
  if (day === addDays(today, -1)) return `어제 ${hhmm(at)}`;
  return `${shortDay(day)} ${hhmm(at)}`;
}
