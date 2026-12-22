import { percentChange } from '../../lib/format';
import s from './Delta.module.css';

interface Props {
  cur: number | null;
  prev: number | null;
  /** The previous value as text, shown on hover. */
  prevText?: string;
  /** The values are rates: show the difference in %p instead of a percentage. */
  points?: boolean;
}

/** "▲ 12.3%". Nothing without a comparison, "신규" when the previous value was 0. */
export function Delta({ cur, prev, prevText, points = false }: Props) {
  if (cur === null || prev === null) return null;
  const title = prevText ? `비교 기간 ${prevText}` : undefined;
  if (!points && prev <= 0) return cur > 0 ? <span className={`${s.delta} ${s.up}`} title={title}>신규</span> : null;
  const change = points ? cur - prev : percentChange(cur, prev)!;
  const shown = Math.abs(change) >= 1000 ? '999+' : Math.abs(change).toFixed(1);
  const unit = points ? '%p' : '%';
  if (shown === '0.0') return <span className={s.delta} title={title}>변동 없음</span>;
  const up = change > 0;
  return (
    <span className={`num ${s.delta} ${up ? s.up : s.down}`} title={title}>
      <span aria-hidden>{up ? '▲' : '▼'}</span>
      {shown}
      {unit}
      <span className="sr-only">{up ? ' 증가' : ' 감소'}</span>
    </span>
  );
}
