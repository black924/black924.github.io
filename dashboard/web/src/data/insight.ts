// Which apps explain the change against the comparison window. Pure, unit-tested.
import type { AppRow, Split } from './types';

export const splitSum = (s: Split) => s.ad + s.inapp + s.paid;

/** Change in micros against the comparison window; an app without data there counts from zero. */
export const appChange = (r: AppRow) => splitSum(r) - (r.prev ? splitSum(r.prev) : 0);

export interface Mover {
  row: AppRow;
  change: number;
}

/**
 * The apps behind the change, biggest first. Empty when there is nothing to compare with, and
 * changes under 2% of the biggest one are left out as noise.
 */
export function movers(rows: AppRow[], limit = 3): Mover[] {
  if (!rows.some((r) => r.prev)) return [];
  const all = rows.map((row) => ({ row, change: appChange(row) })).sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  const top = Math.abs(all[0]?.change ?? 0);
  return top === 0 ? [] : all.filter((m) => Math.abs(m.change) >= top * 0.02).slice(0, limit);
}
