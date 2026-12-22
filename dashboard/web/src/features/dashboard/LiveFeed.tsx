import type { AppInfo, Transaction } from '../../data/types';
import { formatKrw, relativeTime } from '../../lib/format';
import { AppIcon } from './AppIcon';
import s from './Cards.module.css';

const TYPE_LABEL: Record<Transaction['type'], string> = { subscription: '구독', inapp: '인앱', paid: '유료앱', refund: '환불' };
const STORE_LABEL = { google: 'Google Play', apple: 'App Store' } as const;

function originalAmount(t: Transaction) {
  if (t.currency === 'KRW') return null;
  const v = Math.abs(t.amountMicros) / 1_000_000;
  return `${t.amountMicros < 0 ? '-' : ''}${new Intl.NumberFormat('en-US', { style: 'currency', currency: t.currency }).format(v)}`;
}

export function LiveFeed({ items, appsById, now }: { items: Transaction[]; appsById: Record<string, AppInfo>; now: Date }) {
  return (
    <section className="card" aria-labelledby="feed-title">
      <h2 id="feed-title" className="card-title">최근 결제</h2>
      {items.length === 0 && <p className={s.none}>아직 들어온 결제가 없습니다.</p>}
      <ul className={s.feed} aria-live="polite">
        {items.map((t) => {
          const app: AppInfo = appsById[t.appId] ?? { id: t.appId, name: t.appId, platform: [], iconColor: '#8a8a90' };
          const orig = originalAmount(t);
          const refund = t.type === 'refund';
          return (
            <li key={t.id} className={t.test ? s.test : undefined}>
              <AppIcon app={app} size={36} />
              <span className={s.unitText}>
                <span className={s.unitName}>{t.productName || app.name}</span>
                <span className={s.faint}>
                  {t.test && <span title="테스트 결제는 수익에 포함되지 않습니다">테스트 </span>}
                  {TYPE_LABEL[t.type]}, {STORE_LABEL[t.store]}
                </span>
              </span>
              <span className={`num ${s.unitAmount} ${refund && !t.test ? s.refund : ''}`}>
                {t.test && t.amountKrwMicros === 0 ? '–' : formatKrw(t.amountKrwMicros)}
                <span className={s.faint}>
                  {orig && `${orig}, `}
                  {relativeTime(t.occurredAt, now)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
