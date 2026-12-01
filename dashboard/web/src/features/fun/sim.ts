// Avatar crowd for the Fun screen: one avatar per realtime user (up to a cap), keyed by country × platform.
// Pure functions so the bookkeeping is testable; World.tsx owns the canvas and the animation loop.
import type { CrowdCount } from '../../data/analytics';

/** Logical pixel grid every scene is drawn on (scaled up to the card width). */
export const W = 192;
export const H = 108;
export const AVATAR_W = 6;
export const AVATAR_H = 10;
export const MAX_AVATARS = 40;

export interface Area {
  x0: number;
  x1: number;
  y0: number; // feet line range
  y1: number;
}

export interface Look {
  hair: string;
  skin: string;
  shirt: string;
  pants: string;
}

export interface Avatar {
  id: number;
  key: string; // `${platform}|${country}`
  country: string;
  platform: CrowdCount['platform'];
  x: number; // left edge
  y: number; // feet
  tx: number;
  ty: number;
  speed: number; // logical px per second
  wait: number; // seconds left standing still
  dir: 1 | -1;
  phase: number; // walk cycle
  leaving: boolean;
  look: Look;
}

export type Rng = () => number;

const HAIR = ['#2b1d16', '#4a2f1f', '#1a1a1a', '#7a4b2a', '#c8a15a', '#d9d4cc', '#8c3b2f'];
const SKIN = ['#f2cba8', '#e0ac85', '#c68863', '#9a6646', '#f6d9bf'];
const SHIRT = ['#ff6b6b', '#4f7dff', '#ffb547', '#3dd6c4', '#b28dff', '#ff8fc7', '#7bd36b', '#f4f4f4', '#ff9f4a'];
const PANTS = ['#2c3e66', '#3a3a44', '#5b4636', '#1f2937', '#556b2f'];

const pick = <T,>(xs: T[], rng: Rng) => xs[Math.floor(rng() * xs.length) % xs.length];

/** Seeded PRNG (mulberry32) so tests and first paints are repeatable. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * How many avatars each country × platform gets. Up to `cap` it is one per user; above that the counts
 * are scaled down with largest remainders, keeping at least one avatar per group while there is room.
 */
export function avatarCounts(crowd: CrowdCount[], cap = MAX_AVATARS): Map<string, number> {
  const groups = crowd.filter((c) => c.users > 0).map((c) => ({ key: `${c.platform}|${c.country}`, users: Math.floor(c.users) }));
  const total = groups.reduce((x, g) => x + g.users, 0);
  const out = new Map<string, number>();
  if (total <= cap) {
    for (const g of groups) out.set(g.key, (out.get(g.key) ?? 0) + g.users);
    return out;
  }
  const scaled = groups.map((g) => ({ ...g, exact: (g.users * cap) / total }));
  for (const g of scaled) out.set(g.key, Math.floor(g.exact));
  let left = cap - [...out.values()].reduce((x, n) => x + n, 0);
  // Groups that would vanish come first, then the largest remainders.
  const hasOne = (k: string) => (out.get(k)! > 0 ? 1 : 0);
  const order = [...scaled].sort((a, b) => hasOne(a.key) - hasOne(b.key) || (b.exact % 1) - (a.exact % 1));
  for (const g of order) {
    if (left <= 0) break;
    out.set(g.key, out.get(g.key)! + 1);
    left--;
  }
  return out;
}

const randomIn = (area: Area, rng: Rng) => ({
  x: area.x0 + rng() * (area.x1 - area.x0 - AVATAR_W),
  y: area.y0 + rng() * (area.y1 - area.y0),
});

let nextId = 1;

function spawn(key: string, area: Area, rng: Rng, inside: boolean): Avatar {
  const [platform, ...rest] = key.split('|');
  const fromLeft = rng() < 0.5;
  const target = randomIn(area, rng);
  const start = inside ? randomIn(area, rng) : { x: fromLeft ? -AVATAR_W - 2 : W + 2, y: target.y };
  return {
    id: nextId++,
    key,
    country: rest.join('|'),
    platform: platform as Avatar['platform'],
    x: start.x,
    y: start.y,
    tx: target.x,
    ty: target.y,
    speed: 9 + rng() * 9,
    wait: inside ? rng() * 3 : 0,
    dir: target.x >= start.x ? 1 : -1,
    phase: rng() * 4,
    leaving: false,
    look: { hair: pick(HAIR, rng), skin: pick(SKIN, rng), shirt: pick(SHIRT, rng), pants: pick(PANTS, rng) },
  };
}

/**
 * Matches the avatars to new counts without reshuffling everyone: existing avatars stay, new ones walk in
 * from an edge (or appear in place on the first paint), extra ones walk off and are removed by `step`.
 */
export function reconcile(avatars: Avatar[], counts: Map<string, number>, area: Area, rng: Rng, initial = false): Avatar[] {
  const out: Avatar[] = [];
  const have = new Map<string, number>();
  for (const a of avatars) {
    if (a.leaving) {
      out.push(a);
      continue;
    }
    const n = have.get(a.key) ?? 0;
    if (n < (counts.get(a.key) ?? 0)) {
      have.set(a.key, n + 1);
      out.push(a);
    } else {
      const exitLeft = a.x < W / 2;
      out.push({ ...a, leaving: true, wait: 0, tx: exitLeft ? -AVATAR_W - 4 : W + 4, ty: a.y });
    }
  }
  for (const [key, want] of counts) {
    for (let i = have.get(key) ?? 0; i < want; i++) out.push(spawn(key, area, rng, initial));
  }
  return out;
}

/** Advances walking and idling by `dt` seconds. Avatars that have left the scene are dropped. */
export function step(avatars: Avatar[], dt: number, area: Area, rng: Rng): Avatar[] {
  const out: Avatar[] = [];
  for (const a of avatars) {
    if (a.wait > 0) {
      a.wait = Math.max(0, a.wait - dt);
      out.push(a);
      continue;
    }
    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const dist = Math.hypot(dx, dy);
    const move = a.speed * dt;
    if (dist <= move) {
      a.x = a.tx;
      a.y = a.ty;
      if (a.leaving) continue;
      const t = randomIn(area, rng);
      a.tx = t.x;
      a.ty = t.y;
      a.wait = 0.6 + rng() * 3.5;
    } else {
      a.x += (dx / dist) * move;
      a.y += (dy / dist) * move;
      a.phase += dt * a.speed * 0.45;
      if (Math.abs(dx) > 0.5) a.dir = dx > 0 ? 1 : -1;
    }
    out.push(a);
  }
  return out;
}

export function isWalking(a: Avatar): boolean {
  return a.wait === 0 && (a.x !== a.tx || a.y !== a.ty);
}

/** "KR" → regional indicator pair (rendered as a flag where the system font has one). */
export function flagEmoji(code: string): string | null {
  if (!/^[A-Z]{2}$/.test(code)) return null;
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
