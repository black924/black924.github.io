import { formatKrw } from '../../lib/format';
import s from './Chart.module.css';

/** "+₩1,234" or "−₩1,234". */
export const signedKrw = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${formatKrw(Math.abs(v))}`;

interface Props {
  x: number;
  width: number;
  title: string;
  rows: { label: string; value: number; color?: string }[];
  diff?: number | null;
}

/** Value box beside the hovered point; flips to the left in the right half so it never covers it. */
export function ChartTip({ x, width, title, rows, diff = null }: Props) {
  const right = x > width / 2;
  return (
    <div className={s.tip} style={right ? { right: width - x + 14 } : { left: x + 14 }} role="status">
      <span className={s.tipTitle}>{title}</span>
      {rows.map((r) => (
        <span key={r.label} className={s.tipRow}>
          <i style={{ background: r.color ?? 'transparent' }} aria-hidden />
          {r.label}
          <b className="num">{formatKrw(r.value)}</b>
        </span>
      ))}
      {diff !== null && (
        <span className={`${s.tipRow} ${s.tipDiff}`}>
          <i aria-hidden />
          차이
          <b className={`num ${diff > 0 ? s.up : diff < 0 ? s.down : ''}`}>{signedKrw(diff)}</b>
        </span>
      )}
    </div>
  );
}
