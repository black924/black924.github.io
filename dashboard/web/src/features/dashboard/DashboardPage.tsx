import { useAuth, type SessionUser } from '../../app/auth';
import { setParam, useLocation } from '../../app/router';
import { useDailyUsers } from '../../data/analytics';
import type { DashboardData, Period } from '../../data/types';
import { useDashboardData } from '../../data/useDashboardData';
import { dataMode } from '../../lib/firebase';
import { AdSources } from './AdSources';
import { AppTable } from './AppTable';
import { Header } from './Header';
import { HeroCard } from './HeroCard';
import { LiveFeed } from './LiveFeed';
import { Stores } from './Stores';
import { admobConnectUrl, sourceName } from './SyncStatus';
import s from './DashboardPage.module.css';

const MODE_NOTE = {
  mock: '현재 예시 데이터로 표시 중입니다.',
  emulator: '로컬 에뮬레이터 데이터로 표시 중입니다.',
  live: null,
} as const;

const PERIODS: readonly string[] = ['today', 'yesterday', '7d', 'month'] satisfies Period[];

/** The period lives in the address (?p=7d), so a reload or a bookmark keeps it. */
function usePeriod(): [Period, (p: Period) => void] {
  const p = new URLSearchParams(useLocation().search).get('p');
  return [p !== null && PERIODS.includes(p) ? (p as Period) : 'today', (next) => setParam('p', next === 'today' ? null : next)];
}

export function DashboardPage({ user }: { user: SessionUser }) {
  const { signOut } = useAuth();
  const [period, onPeriod] = usePeriod();
  const { data, error } = useDashboardData(period);

  return (
    <>
      <Header
        screen="revenue"
        now={data?.now ?? new Date()}
        user={user}
        onLogout={signOut}
        revenue={{ period, onPeriod, sync: data?.sync ?? [], syncedAt: data?.lastSyncAt ?? null }}
      />
      <div className={s.page}>
        {error && (
          <p className={s.error} role="alert">
            {error}
          </p>
        )}
        {data ? <Body data={data} userEmail={user.email} /> : !error && <p className={s.loading} role="status">데이터 불러오는 중…</p>}
      </div>
    </>
  );
}

function Body({ data, userEmail }: { data: DashboardData; userEmail: string }) {
  const analytics = useDailyUsers();
  const usd = data.fx?.rates.USD;
  const note = MODE_NOTE[dataMode];
  const connectUrl = admobConnectUrl(userEmail);
  return (
    <>
      <main className={s.main}>
        {data.sync
          .filter((x) => x.state === 'error')
          .map((x) => (
            <p key={x.source} className={s.error} role="alert">
              <span>
                <b>{sourceName(x.source)} 연동 오류.</b> 이 숫자는 최신이 아닐 수 있습니다. {x.lastError}
              </span>
              {x.source === 'admob' && connectUrl && (
                <a href={connectUrl} target="_blank" rel="noopener">
                  AdMob 다시 연결
                </a>
              )}
            </p>
          ))}

        <HeroCard data={data} />

        <div className={s.columns}>
          <div className={s.main}>
            <AppTable rows={data.appRows} compareLabel={data.compareLabel} analytics={analytics} />
            <AdSources rows={data.appRows} sources={data.adSources} />
          </div>
          <div className={s.main}>
            <LiveFeed items={data.transactions.slice(0, 8)} appsById={data.appsById} now={data.now} />
            <Stores stores={data.stores} />
          </div>
        </div>
      </main>

      <footer className={s.footer}>
        <p>오늘 금액은 결제 알림과 30분마다 받는 AdMob 수치로 낸 추정치입니다. 다음 날부터 공식 리포트가 나오는 대로 확정합니다.</p>
        <p>
          스토어 수수료를 {data.revenueBasis === 'net' ? '뺀' : '빼기 전'} 금액이며, 외화 결제는 결제일 환율로 바꿉니다.
          {usd ? ` 1달러 = ₩${usd.toLocaleString('ko-KR')} (${data.fx!.date})` : ' 아직 받은 환율 정보가 없습니다.'}
        </p>
        <p>마감 예상은 남은 시간에 어제만큼, 월말 예상은 남은 날에 최근 7일 평균만큼 번다고 본 값입니다.</p>
        {note && <p>{note}</p>}
      </footer>
    </>
  );
}
