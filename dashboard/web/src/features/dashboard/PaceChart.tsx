import { useState } from 'react';
import { niceMax, stepKey, useWidth } from '../../lib/chart';
import { formatKrw, formatKrwCompact } from '../../lib/format';
import type { Bucket, Split } from '../../data/types';
import { ChartTip } from './ChartTip';
import { pick, type SeriesKey } from './series';
import s from './Chart.module.css';

const H = 300;

interface Props {
  buckets: Bucket[];
  visible: ReadonlySet<SeriesKey>;
  curLabel: string; // "오늘" | "이번 달"
  prevLabel: string; // "어제" | "지난달"
  /** How far into the current bucket we are, 0..1. */
  fraction: number;
  remaining: Split | null;
  hourly: boolean;
}

/**
 * Running total against the comparison period: is this day (or month) ahead or behind, and where does it
 * end if the rest follows its reference? The block at "now" is the cursor from the HNH logo.
 */
export function PaceChart({ buckets, visible, curLabel, prevLabel, fraction, remaining, hourly }: Props) {
  const [box, w] = useWidth(800);
  const [hover, setHover] = useState<number | null>(null);
  const n = buckets.length;
  const narrow = w < 520;
  const pad = { top: 26, right: 10, bottom: 28, left: narrow ? 48 : 56 };
  const iw = w - pad.left - pad.right;
  const ih = H - pad.top - pad.bottom;

  // Points sit at the end of each bucket: x = i + 1 is "by the end of bucket i". x = 0 is the start.
  const cur: { x: number; v: number }[] = [{ x: 0, v: 0 }];
  const prev: { x: number; v: number }[] = [{ x: 0, v: 0 }];
  let c = 0;
  let p = 0;
  buckets.forEach((b, i) => {
    if (!b.future) {
      c += pick(b, visible);
      cur.push({ x: b.partial ? i + fraction : i + 1, v: c });
    }
    if (b.prevSplit) {
      p += pick(b.prevSplit, visible);
      prev.push({ x: i + 1, v: p });
    }
  });
  const hasPrev = prev.length > 1;
  const last = cur[cur.length - 1];
  const live = buckets.some((b) => b.partial);
  const outlook = live && remaining ? { x: n, v: last.v + Math.max(0, pick(remaining, visible)) } : null;

  /** Comparison value at any x, on the straight line between two buckets. */
  const prevAt = (x: number) => {
    const i = prev.findIndex((q) => q.x >= x);
    if (i <= 0) return i === 0 ? prev[0].v : prev[prev.length - 1].v;
    const a = prev[i - 1];
    const b = prev[i];
    return Math.round(a.v + ((b.v - a.v) * (x - a.x)) / (b.x - a.x));
  };

  /** The rest of the day keeps yesterday's shape; the rest of the month is an even daily average. */
  const outlookAt = (x: number) => {
    if (!outlook) return 0;
    const span = prev[prev.length - 1].v - prevAt(last.x);
    const done = hourly && hasPrev && span > 0 ? (prevAt(x) - prevAt(last.x)) / span : (x - last.x) / (n - last.x || 1);
    return last.v + (outlook.v - last.v) * done;
  };
  const outlookPath = outlook ? [last, ...buckets.map((_, i) => i + 1).filter((x) => x > last.x).map((x) => ({ x, v: outlookAt(x) }))] : [];

  const max = niceMax(Math.max(0, outlook?.v ?? 0, ...cur.map((q) => q.v), ...prev.map((q) => q.v)));
  const X = (x: number) => pad.left + (x / n) * iw;
  const Y = (v: number) => pad.top + ih - (Math.max(0, v) / max) * ih;
  const path = (pts: { x: number; v: number }[]) => pts.map((q, i) => `${i ? 'L' : 'M'}${X(q.x).toFixed(1)},${Y(q.v).toFixed(1)}`).join('');
  const empty = visible.size === 0 || (last.v === 0 && prev[prev.length - 1].v === 0);

  // End labels: the higher line is labeled above its end, the lower one below.
  const prevEnd = hasPrev ? prev[prev.length - 1] : null;
  const prevAbove = !outlook || (prevEnd !== null && prevEnd.v >= outlook.v);
  /** Baseline under both lines: they rise to the right, so look at them where the label starts. */
  const LABEL_W = 140;
  const below = (endX: number) => {
    const x = Math.max(last.x, endX - (LABEL_W / iw) * n);
    const lines = [prevAt(x), ...(outlook ? [outlookAt(x)] : [])];
    return Math.min(pad.top + ih - 8, Y(Math.min(...lines)) + 20);
  };
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((t) => t * max);
  const step = hourly ? (narrow ? 6 : 3) : narrow ? 10 : 5;
  const xTicks = hourly
    ? Array.from({ length: Math.floor(n / step) + 1 }, (_, i) => ({ x: i * step, text: `${i * step}시` }))
    : buckets.flatMap((b, i) => (i === 0 || (i + 1) % step === 0 ? [{ x: i + 0.5, text: b.label }] : []));

  const at = hover === null ? null : buckets[hover];
  const hx = hover === null || !at ? 0 : at.partial ? hover + fraction : hover + 1;
  const hCur = hover !== null && at && !at.future ? cur[hover + 1]?.v ?? null : null;
  const hPrev = hover !== null && hasPrev && hx <= prev[prev.length - 1].x ? prevAt(hx) : null;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left - pad.left) / iw) * n;
    setHover(Math.max(0, Math.min(n - 1, Math.round(x) - 1)));
  };

  return (
    <div ref={box} className={s.chart}>
      <svg
        width={w}
        height={H}
        role="img"
        tabIndex={0}
        aria-label={`${curLabel} 누적 수익 ${formatKrw(last.v)}${hasPrev ? `, 같은 시점의 ${prevLabel} ${formatKrw(prevAt(last.x))}` : ''}. 화살표 키로 시점별 값을 볼 수 있습니다.`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          const next = stepKey(e, hover, n, cur.length - 2);
          if (next !== undefined) setHover(next);
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={w - pad.right} y1={Y(t)} y2={Y(t)} className={t === 0 ? s.axis : s.grid} />
            {!empty && (
              <text x={pad.left - 8} y={Y(t)} className={s.tick} textAnchor="end" dominantBaseline="middle">
                {formatKrwCompact(t)}
              </text>
            )}
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t.x} x={X(t.x)} y={H - 6} className={s.tick} textAnchor={t.x === n ? 'end' : hourly && t.x === 0 ? 'start' : 'middle'}>
            {t.text}
          </text>
        ))}

        {!empty && (
          <>
            {hasPrev && <path d={path(prev)} className={s.prevLine} />}
            {outlook && <path d={path(outlookPath)} className={s.outlook} />}
            <path d={path(cur)} className={s.curLine} />
            {prevEnd && (
              <text x={X(prevEnd.x)} y={prevAbove ? Y(prevEnd.v) - 10 : below(prevEnd.x)} className={s.endLabel} textAnchor="end">
                {prevLabel} {formatKrw(prevEnd.v)}
              </text>
            )}
            {outlook && (
              <text x={X(n)} y={prevEnd && prevAbove ? below(n) : Y(outlook.v) - 10} className={`${s.endLabel} ${s.endStrong}`} textAnchor="end">
                예상 {formatKrw(outlook.v)}
              </text>
            )}
            {at && <line x1={X(hx)} x2={X(hx)} y1={pad.top} y2={pad.top + ih} className={s.cross} />}
            {hPrev !== null && <circle cx={X(hx)} cy={Y(hPrev)} r={4.5} className={s.prevDot} />}
            {hCur !== null && !at?.partial && <circle cx={X(hx)} cy={Y(hCur)} r={5} className={s.curDot} />}
            {live && <rect x={X(last.x) - 4} y={Y(last.v) - 9} width={8} height={18} className={s.cursor} />}
          </>
        )}
      </svg>
      {empty && <p className={s.empty}>{visible.size === 0 ? '위에서 볼 항목을 선택하세요.' : '아직 집계된 수익이 없습니다.'}</p>}
      {at && !empty && (
        <ChartTip
          x={X(hx)}
          width={w}
          title={at.partial ? `지금까지` : hourly ? `${hover! + 1}시까지` : `${at.label}까지`}
          rows={[
            ...(hCur !== null ? [{ label: curLabel, value: hCur, color: 'var(--text)' }] : []),
            ...(hPrev !== null ? [{ label: prevLabel, value: hPrev, color: 'var(--prev-line)' }] : []),
          ]}
          diff={hCur !== null && hPrev !== null ? hCur - hPrev : null}
        />
      )}
    </div>
  );
}
