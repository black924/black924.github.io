import { useState, type CSSProperties } from 'react';
import { movers, splitSum } from '../../data/insight';
import type { DashboardData, Period } from '../../data/types';
import { formatKrw } from '../../lib/format';
import { kstParts, kstStartOfDay } from '../../lib/kst';
import { AppIcon } from './AppIcon';
import { signedKrw } from './ChartTip';
import { Delta } from './Delta';
import { PaceChart } from './PaceChart';
import { SERIES, type SeriesKey } from './series';
import { StackedBars } from './StackedBars';
import s from './HeroCard.module.css';

const TITLE: Record<Period, string> = { today: '오늘 수익', yesterday: '어제 수익', '7d': '최근 7일 수익', month: '이번 달 수익' };
const CURRENT: Record<Period, string> = { today: '오늘', yesterday: '어제', '7d': '최근 7일', month: '이번 달' };
/** "…보다 ₩1,234 많습니다" */
const THAN: Record<Period, string> = { today: '어제 같은 시간', yesterday: '그제', '7d': '직전 7일', month: '지난달 같은 기간' };

type View = 'pace' | 'bars';
const DEFAULT_VIEW: Record<Period, View> = { today: 'pace', yesterday: 'pace', '7d': 'bars', month: 'pace' };

/** The first thing to read: how much, better or worse, because of which apps, and where it is heading. */
export function HeroCard({ data }: { data: DashboardData }) {
  const { totals, previous, previousTotal, period, buckets, remaining, now } = data;
  const total = splitSum(totals);
  const diff = total - previousTotal;
  const hourly = period === 'today' || period === 'yesterday';

  // Which revenue types the chart draws. The figures around it never change.
  const [visible, setVisible] = useState<ReadonlySet<SeriesKey>>(() => new Set(SERIES.map((x) => x.key)));
  const toggle = (key: SeriesKey) =>
    setVisible((old) => {
      const next = new Set(old);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const [chosen, setChosen] = useState<Partial<Record<Period, View>>>({});
  const view = chosen[period] ?? DEFAULT_VIEW[period];
  const fraction = period === 'today' ? kstParts(now).minute / 60 : (now.getTime() - kstStartOfDay(now).getTime()) / 86_400_000;
  const top = movers(data.appRows);

  return (
    <section className={`card ${s.hero}`} aria-labelledby="hero-title">
      <div className={s.answer}>
        <div className={s.headline}>
          <h2 id="hero-title" className={s.label}>
            {TITLE[period]}
            {data.hasEstimated && <span title="공식 리포트로 확정되기 전 금액이 들어 있습니다">추정</span>}
          </h2>
          <p className={s.total} style={{ '--chars': formatKrw(total).length } as CSSProperties}>
            {formatKrw(total)}
          </p>
          <p className={s.compare}>
            {previousTotal > 0 ? (
              diff === 0 ? (
                `비교 기간(${THAN[period]})과 금액이 같습니다`
              ) : (
                <>
                  <Delta cur={total} prev={previousTotal} prevText={formatKrw(previousTotal)} />
                  <span>
                    {THAN[period]}보다 <b>{formatKrw(Math.abs(diff))}</b> {diff > 0 ? '많습니다' : '적습니다'}
                  </span>
                </>
              )
            ) : (
              '비교할 이전 기록이 없습니다'
            )}
          </p>
        </div>

        <div className={s.context}>
          {top.length > 0 && (
            <div className={s.block}>
              <h3>변화가 큰 앱</h3>
              <ul className={s.movers}>
                {top.map(({ row, change }) => (
                  <li key={row.app.id}>
                    <AppIcon app={row.app} size={28} />
                    <span className={s.moverName}>{row.app.name}</span>
                    <b className={`num ${change > 0 ? s.up : s.down}`}>{signedKrw(change)}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <dl className={s.facts}>
            {facts(data).map((f) => (
              <div key={f.label}>
                <dt title={f.hint}>{f.label}</dt>
                <dd className="num">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className={s.graph}>
        <div className={s.controls}>
          <ul className={s.types} aria-label="그래프에 표시할 항목">
            {SERIES.map((x) => {
              const on = visible.has(x.key);
              return (
                <li key={x.key}>
                  <button type="button" role="checkbox" aria-checked={on} className={s.type} onClick={() => toggle(x.key)}>
                    <span className={s.check} style={on ? { background: x.color, borderColor: x.color } : undefined} aria-hidden>
                      {on && (
                        <svg viewBox="0 0 12 12" width="12" height="12">
                          <path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    <span className={s.typeText}>
                      <span className={s.typeName}>{x.label}</span>
                      <span className={`num ${s.typeValue}`}>{formatKrw(totals[x.key])}</span>
                      {previousTotal > 0 && <Delta cur={totals[x.key]} prev={previous[x.key]} prevText={formatKrw(previous[x.key])} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="seg" role="group" aria-label="그래프 보기 방식">
            {([['pace', '누적'], ['bars', hourly ? '시간별' : '일별']] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setChosen((c) => ({ ...c, [period]: id }))}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {view === 'pace' ? (
          <PaceChart buckets={buckets} visible={visible} curLabel={CURRENT[period]} prevLabel={data.prevLabel} fraction={fraction} remaining={remaining} hourly={hourly} />
        ) : (
          <>
            <StackedBars items={buckets} visible={visible} label={`${TITLE[period]} ${hourly ? '시간별' : '일별'} 막대`} />
            <p className={s.key}>
              <i aria-hidden /> 뒤의 넓은 막대는 {data.prevLabel}
              {!buckets.some((b) => b.prevSplit) && ' (기록 없음)'}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

interface Fact {
  label: string;
  value: string;
  hint?: string;
}

/** Two figures that put the headline in context, chosen per period. */
function facts(data: DashboardData): Fact[] {
  const { period, buckets, totals, remaining } = data;
  const total = splitSum(totals);
  const out: Fact[] = [];
  if (remaining && period === 'today') {
    out.push({ label: '오늘 마감 예상', value: formatKrw(total + splitSum(remaining)), hint: '남은 시간에 어제만큼 번다고 보고 더한 금액입니다' });
  }
  if (remaining && period === 'month') {
    out.push({ label: '월말 예상', value: formatKrw(total + splitSum(remaining)), hint: '남은 날을 최근 7일 평균으로 채운 금액입니다' });
  }
  if (period === '7d' || period === 'month') {
    const full = buckets.filter((b) => !b.future && !b.partial);
    if (full.length) {
      out.push({ label: '하루 평균', value: formatKrw(Math.round(full.reduce((a, b) => a + splitSum(b), 0) / full.length)), hint: '오늘을 뺀 평균입니다' });
    }
  }
  if (period !== 'month') {
    const best = buckets.reduce((a, b) => (!b.future && splitSum(b) > splitSum(a) ? b : a), buckets[0]);
    if (best && splitSum(best) > 0) out.push({ label: period === '7d' ? '가장 많이 번 날' : '가장 많이 번 시간', value: period === '7d' ? best.label : best.title });
  }
  return out;
}
