import { formatKrw, share } from '../../lib/format';
import s from './Cards.module.css';

/** One whole split into parts, with the name, amount and share of each part listed below. */
export function ShareBar({ parts }: { parts: { name: string; color: string; value: number }[] }) {
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0);
  return (
    <>
      <div className={s.shareBar} aria-hidden>
        {parts.map((p) => (p.value > 0 ? <i key={p.name} style={{ flexGrow: p.value, background: p.color }} /> : null))}
      </div>
      <ul className={s.shareList}>
        {parts.map((p) => (
          <li key={p.name}>
            <i style={{ background: p.color }} aria-hidden />
            <span>{p.name}</span>
            <b className="num">{formatKrw(p.value)}</b>
            <span className={`num ${s.pct}`}>{Math.round(share(Math.max(0, p.value), total))}%</span>
          </li>
        ))}
      </ul>
    </>
  );
}
