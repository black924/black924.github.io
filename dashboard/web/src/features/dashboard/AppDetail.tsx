import { useState } from 'react';
import type { AnalyticsDaily } from '../../data/analytics';
import { splitSum } from '../../data/insight';
import type { AdUnitRow, AppRow } from '../../data/types';
import { formatKrw } from '../../lib/format';
import { shortDay } from '../../lib/kst';
import { ecpm, formatLabel, matchRate, NO_UNITS, PLATFORM_LABEL, rateText, showRate, sumUnits, toTotals, type UnitTotals } from './adMetrics';
import { Delta } from './Delta';
import { SERIES } from './series';
import { StackedBars } from './StackedBars';
import s from './AppDetail.module.css';

const int = new Intl.NumberFormat('ko-KR');
const ALL = new Set(SERIES.map((x) => x.key));

type Tab = 'all' | 'android' | 'ios';
const TAB_LABEL: Record<Tab, string> = { all: '전체', ...PLATFORM_LABEL };

export function AppDetail({ row, compareLabel, analytics }: { row: AppRow; compareLabel: string; analytics: AnalyticsDaily | null }) {
  const tabs: Tab[] = row.app.platform.length > 1 ? ['all', ...row.app.platform] : [];
  const [tab, setTab] = useState<Tab>('all');
  const inTab = (u: AdUnitRow) => tab === 'all' || u.platform === tab;
  const units = row.adUnits.filter(inTab);
  const unknownPlatform = tab !== 'all' && row.adUnits.some((u) => u.platform === '');
  const prev = row.prev;
  const prevUnits = new Map((prev?.adUnits ?? []).filter(inTab).map((u) => [u.key, toTotals(u)]));
  const total = sumUnits(units);
  const prevTotal = prev ? sumUnits(prev.adUnits.filter(inTab)) : null;

  // "전체" uses the app's ad total (all ad sources); platform tabs sum their ad units.
  const figures = [
    { label: '광고', cur: tab === 'all' ? row.ad : total.earnings, prev: prev ? (tab === 'all' ? prev.ad : prevTotal!.earnings) : null },
    ...(tab !== 'ios' && row.app.platform.includes('android') ? [{ label: 'Google Play 결제', cur: row.stores.google, prev: prev?.stores.google ?? null }] : []),
    ...(tab !== 'android' && row.app.platform.includes('ios') ? [{ label: 'App Store 결제', cur: row.stores.apple, prev: prev?.stores.apple ?? null }] : []),
  ];
  const perUser = tab === 'all' ? revenuePerUser(row, analytics) : null;
  const panelId = `app-tabpanel-${row.app.id}`;

  return (
    <div className={s.detail}>
      <div className={s.history}>
        <h3>최근 14일</h3>
        <StackedBars
          height={190}
          visible={ALL}
          label={`${row.app.name} 최근 14일 일별 수익`}
          items={row.history.map((d) => ({ ...d, key: d.date, label: shortDay(d.date), title: shortDay(d.date) }))}
        />
      </div>

      <div className={s.numbers}>
        {tabs.length > 0 && (
          <div className="seg" role="tablist" aria-label={`${row.app.name} 플랫폼`}>
            {tabs.map((t) => (
              <button key={t} type="button" role="tab" id={`${panelId}-${t}`} aria-selected={tab === t} aria-controls={panelId} onClick={() => setTab(t)}>
                {TAB_LABEL[t]}
              </button>
            ))}
          </div>
        )}
        <dl className={s.figures}>
          {figures.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>
                <span className="num">{formatKrw(f.cur)}</span>
                <Delta cur={f.cur} prev={f.prev} prevText={f.prev === null ? '' : formatKrw(f.prev)} />
              </dd>
            </div>
          ))}
          {perUser && (
            <div>
              <dt>
                사용자 1명당 수익 <span className={s.faint}>{shortDay(perUser.date)}</span>
              </dt>
              <dd>
                <span className="num">{perUser.text}</span>
                <span className={s.faint}>DAU {int.format(perUser.dau)}</span>
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div id={panelId} className={s.units} role={tabs.length ? 'tabpanel' : undefined} aria-labelledby={tabs.length ? `${panelId}-${tab}` : undefined}>
        <h3>광고 단위</h3>
        {units.length === 0 ? (
          <p className={s.none}>{unknownPlatform ? '플랫폼 정보가 아직 없습니다. 다음 동기화 후 표시됩니다.' : '이 기간에 광고 단위 데이터가 없습니다.'}</p>
        ) : (
          <div className={s.scroll} tabIndex={0} role="region" aria-label={`${row.app.name} 광고 단위 표`}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th scope="col">광고 단위</th>
                  <th scope="col">수익</th>
                  <th scope="col">eCPM</th>
                  <th scope="col">노출</th>
                  <th scope="col">노출률</th>
                  <th scope="col">일치율</th>
                  <th scope="col">요청</th>
                </tr>
              </thead>
              <tbody>
                {units.map((u) => (
                  <tr key={u.key}>
                    <th scope="row">
                      {u.name}
                      <span className={s.faint}>
                        {formatLabel(u.format)}
                        {tab === 'all' && tabs.length > 0 && u.platform ? `, ${PLATFORM_LABEL[u.platform]}` : ''}
                      </span>
                    </th>
                    {/* A unit with no rows in the comparison window counts as zero there (shown as "신규"). */}
                    <MetricCells cur={toTotals(u)} prev={prev ? prevUnits.get(u.key) ?? NO_UNITS : null} />
                  </tr>
                ))}
              </tbody>
              {units.length > 1 && (
                <tfoot>
                  <tr>
                    <th scope="row">합계</th>
                    <MetricCells cur={total} prev={prevTotal} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
        <p className={s.note}>일치율 = 일치 요청 ÷ 요청, 노출률 = 노출 ÷ 일치 요청, eCPM = 노출 1,000회당 수익. 증감은 {compareLabel}입니다.</p>
      </div>
    </div>
  );
}

function MetricCells({ cur, prev }: { cur: UnitTotals; prev: UnitTotals | null }) {
  const money = (v: number | null) => (v === null ? '–' : formatKrw(v));
  const count = (v: number | null) => (v === null ? '–' : int.format(v));
  const cells = [
    { v: (t: UnitTotals) => t.earnings, text: money },
    { v: ecpm, text: money },
    { v: (t: UnitTotals) => t.impressions, text: count },
    { v: showRate, text: rateText, points: true },
    { v: matchRate, text: rateText, points: true },
    { v: (t: UnitTotals) => t.requests, text: count },
  ];
  return (
    <>
      {cells.map((c, i) => {
        const before = prev ? c.v(prev) : null;
        return (
          <td key={i} className="num">
            {c.text(c.v(cur))}
            <Delta cur={c.v(cur)} prev={before} prevText={c.text(before)} points={c.points} />
          </td>
        );
      })}
    </>
  );
}

/** Revenue ÷ daily active users on the latest full day that has both, or null when the app has no users recorded. */
function revenuePerUser(row: AppRow, analytics: AnalyticsDaily | null) {
  const dau = new Map((analytics?.apps[row.app.id] ?? []).map((p) => [p.date, p.dau]));
  const day = [...row.history].reverse().find((h) => !h.partial && (dau.get(h.date) ?? 0) > 0);
  if (!day) return null;
  const users = dau.get(day.date)!;
  const won = splitSum(day) / users / 1_000_000;
  return { date: day.date, dau: users, text: `₩${won.toLocaleString('ko-KR', { maximumFractionDigits: won < 100 ? 1 : 0 })}` };
}
