// Pixel painter on the logical W×H grid, plus the avatar sprite and the label marks.
import { AVATAR_H, AVATAR_W, flagEmoji, isWalking, type Avatar } from './sim';

export class Painter {
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly s: number, // device pixels per logical pixel
  ) {}

  /** Filled rectangle in logical pixels, snapped so neighbouring rects never leave seams. */
  r(x: number, y: number, w: number, h: number, c: string) {
    const X = Math.round(x * this.s);
    const Y = Math.round(y * this.s);
    const w2 = Math.round((x + w) * this.s) - X;
    const h2 = Math.round((y + h) * this.s) - Y;
    if (w2 <= 0 || h2 <= 0) return;
    this.ctx.fillStyle = c;
    this.ctx.fillRect(X, Y, w2, h2);
  }

  px(x: number, y: number, c: string) {
    this.r(Math.round(x), Math.round(y), 1, 1, c);
  }

  /** Filled pixel disc. `ry` squashes it into an ellipse. */
  disc(cx: number, cy: number, rx: number, c: string, ry = rx) {
    for (let dy = -ry; dy <= ry; dy++) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry || 1))));
      this.r(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1, c);
    }
  }

  ring(cx: number, cy: number, r: number, c: string) {
    const steps = Math.max(16, Math.round(r * 8));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      this.px(cx + Math.cos(a) * r, cy + Math.sin(a) * r, c);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: string) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.px(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }

  alpha(a: number, draw: () => void) {
    const prev = this.ctx.globalAlpha;
    this.ctx.globalAlpha = prev * Math.max(0, Math.min(1, a));
    draw();
    this.ctx.globalAlpha = prev;
  }

  clip(x: number, y: number, w: number, h: number, draw: () => void) {
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(Math.round(x * this.s), Math.round(y * this.s), Math.round(w * this.s), Math.round(h * this.s));
    this.ctx.clip();
    draw();
    this.ctx.restore();
  }

  /** Tiny 3–4 × 5 pixel font (a few letters, digits and ':'). */
  text(str: string, x: number, y: number, c: string, scale = 1) {
    let cx = x;
    for (const ch of str.toUpperCase()) {
      const g = FONT[ch];
      if (!g) {
        cx += 4 * scale;
        continue;
      }
      g.forEach((row, ry) => [...row].forEach((bit, rx) => bit === '1' && this.r(cx + rx * scale, y + ry * scale, scale, scale, c)));
      cx += (g[0].length + 1) * scale;
    }
  }

  /** Draws a bitmap given as rows of characters mapped to colors ('.' = transparent). */
  bitmap(rows: string[], x: number, y: number, colors: Record<string, string>, flip = false) {
    rows.forEach((row, ry) => {
      const w = row.length;
      [...row].forEach((ch, rx) => {
        const c = colors[ch];
        if (c) this.r(x + (flip ? w - 1 - rx : rx), y + ry, 1, 1, c);
      });
    });
  }
}

const FONT: Record<string, string[]> = {
  A: ['111', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  I: ['111', '010', '010', '010', '111'],
  K: ['101', '110', '100', '110', '101'],
  L: ['100', '100', '100', '100', '111'],
  N: ['1001', '1101', '1011', '1001', '1001'],
  O: ['111', '101', '101', '101', '111'],
  P: ['111', '101', '111', '100', '100'],
  V: ['101', '101', '101', '010', '010'],
  Y: ['101', '101', '010', '010', '010'],
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '001', '001'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  ':': ['0', '1', '0', '1', '0'],
};

// ---------- Avatar ----------

// h hair · s skin · e eye · c shirt · p pants · b shoes. Facing right; mirrored when walking left.
const BODY = ['.hhhh.', 'hhhhhh', '.ssse.', '.ssss.', 'cccccc', 'sccccs', '.cccc.', '.pppp.'];
const LEGS = [
  ['.p..p.', '.b..b.'],
  ['p...p.', 'b....b'],
  ['.p..p.', '.b..b.'],
  ['.p...p', 'b...b.'],
];

export function drawAvatar(p: Painter, a: Avatar) {
  const walking = isWalking(a);
  const frame = walking ? Math.floor(a.phase) % 4 : 0;
  const bob = walking && frame % 2 === 1 ? -1 : 0;
  const x = Math.round(a.x);
  const top = Math.round(a.y) - AVATAR_H + bob;
  p.alpha(0.28, () => p.r(x, Math.round(a.y), AVATAR_W, 1, '#000'));
  const colors = { h: a.look.hair, s: a.look.skin, e: '#1b1b22', c: a.look.shirt, p: a.look.pants, b: '#15151a' };
  p.bitmap([...BODY, ...LEGS[frame]], x, top, colors, a.dir < 0);
}

// ---------- Labels (device pixels, crisp over the scaled scene) ----------

const APPLE = ['....#..', '...#...', '.##.##.', '#######', '######.', '######.', '#######', '.##.##.'];
const ANDROID = ['.#....#.', '..####..', '.######.', '##.##.##', '########', '########'];

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

function mark(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number, b: number, c: string) {
  ctx.fillStyle = c;
  rows.forEach((row, ry) => [...row].forEach((ch, rx) => ch === '#' && ctx.fillRect(x + rx * b, y + ry * b, b, b)));
}

/** Pill above the avatar's head: country flag + Apple / Android mark. */
export function drawLabel(p: Painter, a: Avatar, dpr: number, alpha = 1) {
  const { ctx, s } = p;
  const b = Math.max(1, Math.round(1.25 * dpr)); // mark pixel size
  const flag = flagEmoji(a.country);
  const fontPx = Math.round(11 * dpr);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = flag ? `${fontPx}px ${EMOJI_FONT}` : `600 ${Math.round(9 * dpr)}px system-ui,sans-serif`;
  const text = flag ?? '?';
  const tw = ctx.measureText(text).width;
  const icon = a.platform === 'ios' ? APPLE : a.platform === 'android' ? ANDROID : null;
  const iw = icon ? icon[0].length * b : 0;
  const gap = Math.round(3 * dpr);
  const padX = Math.round(3 * dpr);
  const h = Math.round(14 * dpr);
  const w = padX * 2 + tw + (icon ? gap + iw : 0);
  const cx = (Math.round(a.x) + 3) * s;
  const bottom = (Math.round(a.y) - AVATAR_H - 1) * s;
  const x = Math.round(cx - w / 2);
  const y = Math.round(bottom - h);
  ctx.fillStyle = 'rgba(10, 12, 17, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.round(4 * dpr));
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c9cfda';
  ctx.fillText(text, x + padX, y + h / 2 + (flag ? Math.round(0.5 * dpr) : 0));
  if (icon) {
    const ih = icon.length * b;
    mark(ctx, icon, Math.round(x + padX + tw + gap), Math.round(y + (h - ih) / 2), b, a.platform === 'ios' ? '#e8eaef' : '#5ccb8f');
  }
  ctx.restore();
}
