import type { AdUnitRow, AppInfo, AppRow, DashboardData } from '../../data/types';
import { formatKrw } from '../../lib/format';
import { ecpm, formatLabel, matchRate, NO_UNITS, PLATFORM_LABEL, rateText, showRate, sumUnits, toTotals, type UnitTotals } from './adMetrics';
import { AppIcon } from './AppIcon';
import { Delta } from './Delta';
import { ShareBar } from './ShareBar';
import s from './Cards.module.css';

const int = new Intl.NumberFormat('ko-KR');
const TOP = 6;

/** Ad performance over all apps: price, volume, rates, the networks behind it and the units that earn most. */
export function AdSources({ rows, sources }: { rows: AppRow[]; sources: DashboardData['adSources'] }) {
  const cur = sumUnits(rows.flatMap((r) => r.adUnits));
  const comparable = rows.some((r) => r.prev);
  const prev = comparable ? sumUnits(rows.flatMap((r) => r.prev?.adUnits ?? [])) : null;
  const money = (v: number | null) => (v === null ? '–' : formatKrw(v));
  const count = (v: number | null) => (v === null ? '–' : int.format(v));
  const stats = [
    { label: 'eCPM', hint: '노출 1,000회당 수익', of: ecpm, text: money },
    { label: '노출', hint: '광고가 화면에 보인 횟수', of: (t: UnitTotals) => t.impressions, text: count },
    { label: '노출률', hint: '노출 ÷ 일치 요청', of: showRate, text: rateText, points: true },
    { label: '일치율', hint: '일치 요청 ÷ 요청', of: matchRate, text: rateText, points: true },
  ];

  const units = rows
    .flatMap((r) => r.adUnits.map((u) => ({ app: r.app, unit: u, prev: comparable ? r.prev?.adUnits.find((p) => p.key === u.key) ?? null : undefined })))
    .sort((a, b) => b.unit.earningsMicros - a.unit.earningsMicros)
    .slice(0, TOP);

  return (
    <section className="card" aria-labelledby="ads-title">
      <h2 id="ads-title" className="card-title">광고 성과</h2>
      <dl className={s.stats}>
        {stats.map((x) => {
          const before = prev ? x.of(prev) : null;
          return (
            <div key={x.label}>
              <dt title={x.hint}>{x.label}</dt>
              <dd>{x.text(x.of(cur))}</dd>
              <Delta cur={x.of(cur)} prev={before} prevText={x.text(before)} points={x.points} />
            </div>
          );
        })}
      </dl>

      <div className={s.split}>
        <div>
          <h3 className={s.h3}>어느 네트워크에서</h3>
          <ShareBar
            parts={[
              { name: 'AdMob 네트워크', color: 'var(--ad)', value: sources.admob },
              { name: 'Unity Ads', color: 'var(--ad-light)', value: sources.unity },
              { name: '기타', color: 'var(--other)', value: sources.other },
            ]}
          />

        </div>
        <div>
          <h3 className={s.h3}>많이 번 광고 단위</h3>
          {units.length === 0 ? (
            <p className={s.none}>이 기간에 광고 단위 데이터가 없습니다.</p>
          ) : (
            <ul className={s.units}>
              {units.map((x) => (
                <UnitItem key={`${x.app.id}-${x.unit.key}`} {...x} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

/** `prev`: null = new since the comparison window, undefined = nothing to compare with. */
function UnitItem({ app, unit, prev }: { app: AppInfo; unit: AdUnitRow; prev: AdUnitRow | null | undefined }) {
  const cur = toTotals(unit);
  const before = prev === undefined ? null : prev ? toTotals(prev) : NO_UNITS;
  const e = ecpm(cur);
  return (
    <li>
      <AppIcon app={app} size={32} />
      <span className={s.unitText}>
        <span className={s.unitName}>{unit.name}</span>
        <span className={s.faint}>
          {app.name}, {formatLabel(unit.format)}
          {unit.platform && `, ${PLATFORM_LABEL[unit.platform]}`}
        </span>
      </span>
      <span className={`num ${s.unitEcpm}`}>
        <span className={s.faint}>eCPM</span> {e === null ? '–' : formatKrw(e)}
        <Delta cur={e} prev={before && ecpm(before)} />
      </span>
      <span className={`num ${s.unitAmount}`}>
        {formatKrw(unit.earningsMicros)}
        <Delta cur={cur.earnings} prev={before?.earnings ?? null} />
      </span>
    </li>
  );
}
