import { useState } from 'react';
import { barPath, niceMax, stepKey, useWidth } from '../../lib/chart';
import { formatKrwCompact } from '../../lib/format';
import type { Split } from '../../data/types';
import { ChartTip } from './ChartTip';
import { pick, SERIES, type SeriesKey } from './series';
import s from './Chart.module.css';

const GAP = 2;

export interface BarItem extends Split {
  key: string;
  label: string; // axis
  title: string; // tooltip
  partial?: boolean;
  future?: boolean;
  prevSplit?: Split | null;
  prevTitle?: string;
}

interface Props {
  items: BarItem[];
  visible: ReadonlySet<SeriesKey>;
  label: string; // accessible name
  height?: number;
}

/** One bar per hour or day, stacked by revenue type, in front of a wide pale bar for the comparison period. */
export function StackedBars({ items, visible, label, height = 300 }: Props) {
  const [box, w] = useWidth(800);
  const [hover, setHover] = useState<number | null>(null);
  const n = items.length;
  const narrow = w < 520;
  const pad = { top: 26, right: 10, bottom: 28, left: narrow ? 48 : 56 };
  const iw = w - pad.left - pad.right;
  const ih = height - pad.top - pad.bottom;
  const slot = iw / n;
  const hasPrev = items.some((b) => b.prevSplit);
  const ghostW = Math.min(44, slot - Math.max(2, slot * 0.18));
  const barW = hasPrev ? Math.min(24, Math.max(3, ghostW * 0.6)) : Math.min(24, ghostW);

  const totals = items.map((b) => pick(b, visible));
  const prevs = items.map((b) => (b.prevSplit ? pick(b.prevSplit, visible) : null));
  const max = niceMax(Math.max(0, ...totals, ...prevs.map((v) => v ?? 0)));
  const X = (i: number) => pad.left + slot * (i + 0.5);
  const size = (v: number) => (Math.max(0, v) / max) * ih;
  const base = pad.top + ih;
  const empty = visible.size === 0 || (totals.every((t) => t === 0) && prevs.every((v) => !v));
  const ticks = (height < 220 ? [1, 0.5, 0] : [1, 0.75, 0.5, 0.25, 0]).map((t) => t * max);
  const every = Math.ceil(n / Math.max(1, Math.floor(iw / (narrow ? 44 : 52))));
  const lastReal = items.reduce((a, b, i) => (b.future ? a : i), 0);
  const at = hover === null ? null : items[hover];

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - pad.left) / slot))));
  };

  return (
    <div ref={box} className={s.chart}>
      <svg
        width={w}
        height={height}
        role="img"
        tabIndex={0}
        aria-label={`${label}. 화살표 키로 막대별 값을 볼 수 있습니다.`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          const next = stepKey(e, hover, n, lastReal);
          if (next !== undefined) setHover(next);
        }}
      >
        {hover !== null && !empty && <rect x={pad.left + slot * hover} y={pad.top} width={slot} height={ih} className={s.band} />}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={w - pad.right} y1={base - size(t)} y2={base - size(t)} className={t === 0 ? s.axis : s.grid} />
            {!empty && (
              <text x={pad.left - 8} y={base - size(t)} className={s.tick} textAnchor="end" dominantBaseline="middle">
                {formatKrwCompact(t)}
              </text>
            )}
          </g>
        ))}
        {!empty &&
          items.map((b, i) => {
            const ghost = prevs[i] ? size(prevs[i]!) : 0;
            // Segments from the baseline up; only the top one is rounded, with a surface gap between them.
            const segs = b.future ? [] : SERIES.filter((x) => visible.has(x.key) && size(b[x.key]) > 0.5);
            let y = base;
            return (
              <g key={b.key}>
                {ghost > 0 && <path d={barPath(X(i) - ghostW / 2, base - ghost, ghostW, ghost)} className={s.ghost} />}
                {segs.map((x, k) => {
                  const full = size(b[x.key]);
                  y -= full;
                  const top = k === segs.length - 1;
                  const h = Math.max(1, full - (top ? 0 : GAP));
                  return <path key={x.key} d={barPath(X(i) - barW / 2, y + full - h, barW, h, top ? 4 : 0)} style={{ fill: x.color }} />;
                })}
              </g>
            );
          })}
        {items.map((b, i) =>
          (lastReal - i) % every === 0 ? (
            <text key={b.key} x={X(i)} y={height - 6} className={`${s.tick} ${b.partial ? s.tickNow : ''}`} textAnchor="middle">
              {b.label}
            </text>
          ) : null,
        )}
      </svg>
      {empty && <p className={s.empty}>{visible.size === 0 ? '위에서 볼 항목을 선택하세요.' : '이 기간에 집계된 수익이 없습니다.'}</p>}
      {at && hover !== null && !empty && (
        <ChartTip
          x={X(hover)}
          width={w}
          title={`${at.title}${at.partial ? ' (집계 중)' : ''}`}
          rows={[
            ...(at.future ? [] : SERIES.filter((x) => visible.has(x.key) && at[x.key] !== 0).map((x) => ({ label: x.label, value: at[x.key] as number, color: x.color as string }))),
            ...(at.future ? [] : [{ label: '합계', value: totals[hover] }]),
            ...(prevs[hover] !== null ? [{ label: at.prevTitle ?? '비교', value: prevs[hover]!, color: 'var(--prev)' }] : []),
          ]}
          diff={!at.future && !at.partial && prevs[hover] !== null ? totals[hover] - prevs[hover]! : null}
        />
      )}
    </div>
  );
}
