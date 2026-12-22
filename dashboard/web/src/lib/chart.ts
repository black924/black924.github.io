// Shared bits of the hand-drawn SVG charts.
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';

const STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** Axis max as `ticks` × a readable step (e.g. 1.5만 → 6만). */
export function niceMax(value: number, ticks = 4): number {
  if (value <= 0) return ticks;
  const raw = value / ticks;
  const exp = 10 ** Math.floor(Math.log10(raw));
  return STEPS.find((c) => c * exp >= raw * 0.999999)! * exp * ticks;
}

/** Width of a container, tracked with ResizeObserver. */
export function useWidth(initial: number): [RefObject<HTMLDivElement>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = (w: number) => w > 0 && setWidth(Math.round(w));
    apply(el.clientWidth);
    const ro = new ResizeObserver(([e]) => apply(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** Arrow keys walk through the points of a focused chart, Escape clears it. */
export function stepKey(e: KeyboardEvent, current: number | null, count: number, start: number): number | null | undefined {
  if (e.key === 'Escape') return null;
  const from = current ?? start;
  const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: count - 1 }[e.key];
  if (next === undefined) return undefined;
  e.preventDefault();
  return Math.max(0, Math.min(count - 1, current === null && e.key.startsWith('Arrow') ? start : next));
}

/** Bar with a rounded top and a square foot. */
export function barPath(x: number, y: number, w: number, h: number, r = 4): string {
  const k = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + k}Q${x},${y} ${x + k},${y}H${x + w - k}Q${x + w},${y} ${x + w},${y + k}V${y + h}Z`;
}
