import { Fragment, useState } from 'react';
import type { AnalyticsDaily } from '../../data/analytics';
import { appChange, splitSum } from '../../data/insight';
import type { AppRow, HistoryDay } from '../../data/types';
import { formatKrw } from '../../lib/format';
import { PLATFORM_LABEL } from './adMetrics';
import { AppDetail } from './AppDetail';
import { AppIcon } from './AppIcon';
import { signedKrw } from './ChartTip';
import { Delta } from './Delta';
import { ChevronIcon } from './Icons';
import { SERIES } from './series';
import s from './AppTable.module.css';

const COLS = 9;

/** Every app in its fixed order (apps.json): how much, how it changed, from which type, and the last two weeks. */
export function AppTable({ rows, compareLabel, analytics }: { rows: AppRow[]; compareLabel: string; analytics: AnalyticsDaily | null }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (id: string) =>
    setOpen((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const max = Math.max(1, ...rows.map(splitSum));
  const comparable = rows.some((r) => r.prev);

  return (
    <section className={`card ${s.card}`} aria-labelledby="apps-title">
      <h2 id="apps-title" className="card-title">
        앱별 수익
        <span className="card-sub">증감은 {compareLabel}. 앱을 누르면 상세가 열립니다</span>
      </h2>
      {rows.length === 0 ? (
        <p className={s.none}>등록된 앱이 없습니다. Firestore의 apps 컬렉션에 앱을 추가하세요.</p>
      ) : (
        <table className={s.table}>
          <thead>
            <tr>
              <th scope="col">앱</th>
              <th scope="col" className={s.r}>수익</th>
              <th scope="col" className={`${s.r} ${s.wide}`}>증감</th>
              <th scope="col" className={s.barCol}><span className="sr-only">구성</span></th>
              {SERIES.map((x) => (
                <th key={x.key} scope="col" className={`${s.r} ${s.wide}`}>
                  <span className={s.typeHead}>
                    <i style={{ background: x.color }} aria-hidden />
                    {x.label}
                  </span>
                </th>
              ))}
              <th scope="col" className={s.sparkCol}>최근 14일</th>
              <th scope="col"><span className="sr-only">상세</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const total = splitSum(r);
              const isOpen = open.has(r.app.id);
              const id = `app-detail-${r.app.id}`;
              const prev = r.prev ? splitSum(r.prev) : comparable ? 0 : null;
              return (
                <Fragment key={r.app.id}>
                  <tr className={`${s.row} ${isOpen ? s.open : ''}`} onClick={() => toggle(r.app.id)}>
                    <th scope="row">
                      <span className={s.app}>
                        <AppIcon app={r.app} size={36} />
                        <span className={s.appText}>
                          <span className={s.name}>{r.app.name}</span>
                          <span className={s.platform}>{r.app.platform.map((p) => PLATFORM_LABEL[p]).join(', ')}</span>
                        </span>
                      </span>
                    </th>
                    <td className={`num ${s.r} ${total ? s.total : s.zero}`}>
                      {formatKrw(total)}
                      <span className={s.narrow}>
                        <Delta cur={total} prev={prev} />
                      </span>
                    </td>
                    <td className={`num ${s.r} ${s.wide}`}>
                      {prev !== null && (total !== 0 || prev !== 0) ? (
                        <span className={s.change}>
                          <Delta cur={total} prev={prev} prevText={formatKrw(prev)} />
                          <span>{signedKrw(appChange(r))}</span>
                        </span>
                      ) : (
                        <span className={s.zero}>–</span>
                      )}
                    </td>
                    <td className={s.barCol} aria-hidden>
                      <span className={s.bar} style={{ width: `${(Math.max(0, total) / max) * 100}%` }}>
                        {SERIES.map((x) => (r[x.key] > 0 ? <i key={x.key} style={{ flexGrow: r[x.key], background: x.color }} /> : null))}
                      </span>
                    </td>
                    {SERIES.map((x) => (
                      <td key={x.key} className={`num ${s.r} ${s.wide} ${r[x.key] ? '' : s.zero}`}>
                        {r[x.key] ? formatKrw(r[x.key]) : '–'}
                      </td>
                    ))}
                    <td className={s.sparkCol}><Spark days={r.history} name={r.app.name} /></td>
                    <td className={s.toggleCol}>
                      <button
                        type="button"
                        className={s.toggle}
                        aria-expanded={isOpen}
                        aria-controls={id}
                        aria-label={`${r.app.name} 상세`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggle(r.app.id);
                        }}
                      >
                        <ChevronIcon />
                      </button>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr id={id} className={s.detailRow}>
                      <td colSpan={COLS}>
                        <AppDetail row={r} compareLabel={compareLabel} analytics={analytics} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Two weeks of daily totals. Each app has its own scale: this shows the shape, the columns show the size. */
function Spark({ days, name }: { days: HistoryDay[]; name: string }) {
  const values = days.map((d) => Math.max(0, splitSum(d)));
  const max = Math.max(...values);
  if (max === 0) return null;
  const h = 30;
  return (
    <svg width={14 * 7 - 2} height={h} role="img" aria-label={`${name} 최근 14일 일별 수익`} className={s.spark}>
      {values.map((v, i) => {
        const bh = Math.max(1.5, (v / max) * h);
        return <rect key={days[i].date} x={i * 7} y={h - bh} width={5} height={bh} rx={1.5} className={days[i].partial ? s.sparkNow : undefined} />;
      })}
    </svg>
  );
}
