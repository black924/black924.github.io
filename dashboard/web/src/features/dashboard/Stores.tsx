import type { Store, StoreSummary } from '../../data/types';
import { formatKrw } from '../../lib/format';
import { ShareBar } from './ShareBar';
import s from './Cards.module.css';

/** Payments per store for the period, plus this month's refunds. */
export function Stores({ stores }: { stores: Record<Store, StoreSummary> }) {
  const { google, apple } = stores;
  const refunds = google.refundCount + apple.refundCount;
  const refunded = google.refundMicros + apple.refundMicros;
  const subscribers = google.activeSubscribers === null && apple.activeSubscribers === null ? null : (google.activeSubscribers ?? 0) + (apple.activeSubscribers ?? 0);
  return (
    <section className="card" aria-labelledby="stores-title">
      <h2 id="stores-title" className="card-title">
        스토어 결제
        <span className="card-sub num">{formatKrw(google.amount + apple.amount)}</span>
      </h2>
      <ShareBar
        parts={[
          { name: 'Google Play', color: 'var(--inapp)', value: google.amount },
          { name: 'App Store', color: 'var(--text)', value: apple.amount },
        ]}
      />
      <dl className={s.pairs}>
        {subscribers !== null && (
          <div>
            <dt>활성 구독자</dt>
            <dd className="num">{subscribers.toLocaleString('ko-KR')}명</dd>
          </div>
        )}
        <div>
          <dt>이번 달 환불</dt>
          <dd className="num">{refunds === 0 ? '없음' : `${refunds}건, ${formatKrw(refunded)}`}</dd>
        </div>
      </dl>
    </section>
  );
}
