// One pixel scene per app, drawn on the 192×108 grid behind the avatars. `t` is seconds since start.
import type { Painter } from './paint';
import type { Area } from './sim';

export interface Scene {
  name: string; // short Korean caption
  area: Area; // where avatars walk (feet line)
  draw: (p: Painter, t: number, now: Date) => void;
}

const FLOOR: Area = { x0: 4, x1: 188, y0: 78, y1: 104 };

function planks(p: Painter, y: number, base: string, line: string, row = 6) {
  p.r(0, y, 192, 108 - y, base);
  for (let yy = y + row, i = 0; yy < 108; yy += row, i++) {
    p.r(0, yy, 192, 1, line);
    for (let x = (i % 2) * 17; x < 192; x += 34) p.r(x, yy - row + 1, 1, row - 1, line);
  }
}

function tiles(p: Painter, y: number, base: string, line: string, size = 12) {
  p.r(0, y, 192, 108 - y, base);
  for (let yy = y + size; yy < 108; yy += size) p.r(0, yy, 192, 1, line);
  for (let x = 0; x < 192; x += size) p.r(x, y, 1, 108 - y, line);
}

function windowPane(p: Painter, x: number, y: number, w: number, h: number, sky: string, frame: string) {
  p.r(x - 2, y - 2, w + 4, h + 4, frame);
  p.r(x, y, w, h, sky);
  p.r(x + Math.floor(w / 2), y, 1, h, frame);
  p.r(x, y + Math.floor(h / 2), w, 1, frame);
}

function plant(p: Painter, x: number, y: number, t: number) {
  const sway = Math.round(Math.sin(t * 1.5) * 1);
  p.r(x, y + 8, 8, 7, '#a0522d');
  p.r(x - 1, y + 7, 10, 2, '#b8653a');
  p.disc(x + 4 + sway, y + 3, 4, '#3f9b4f', 4);
  p.disc(x + 1 + sway, y + 5, 2, '#2f7d3d');
  p.disc(x + 7 + sway, y + 5, 2, '#2f7d3d');
}

function clockFace(p: Painter, cx: number, cy: number, r: number, now: Date, rim: string) {
  p.disc(cx, cy, r + 1, rim);
  p.disc(cx, cy, r, '#f2efe6');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    p.px(cx + Math.sin(a) * (r - 1.5), cy - Math.cos(a) * (r - 1.5), '#5a5a66');
  }
  const sec = now.getSeconds();
  const min = now.getMinutes() + sec / 60;
  const hr = (now.getHours() % 12) + min / 60;
  const hand = (frac: number, len: number, c: string) =>
    p.line(cx, cy, Math.round(cx + Math.sin(frac * Math.PI * 2) * len), Math.round(cy - Math.cos(frac * Math.PI * 2) * len), c);
  hand(hr / 12, r * 0.5, '#22222a');
  hand(min / 60, r * 0.8, '#22222a');
  if (r >= 8) hand(sec / 60, r * 0.85, '#e0443e');
  p.px(cx, cy, '#e0443e');
}

// ---------- Vinyl Wave: listening room with a spinning turntable ----------

const vinylwave: Scene = {
  name: 'LP 리스닝 룸',
  area: FLOOR,
  draw(p, t) {
    p.r(0, 0, 192, 72, '#2b1620');
    for (let x = 4; x < 192; x += 8) p.r(x, 0, 1, 72, '#321a25');
    // record shelves
    const sleeves = ['#e0552e', '#ffd166', '#3dd6c4', '#8eaeff', '#ff8fc7', '#f4f4f4', '#7bd36b', '#b28dff', '#ff9f4a', '#4f7dff', '#e0443e', '#c8a15a'];
    for (let row = 0; row < 2; row++) {
      const y = 8 + row * 18;
      sleeves.forEach((c, i) => {
        const x = 34 + i * 7 + row * 3;
        if (x > 112) return;
        p.r(x, y + (i % 3 === 1 ? 1 : 0), 6, 12 - (i % 3 === 1 ? 1 : 0), c);
        p.r(x, y + 5, 6, 1, 'rgba(0,0,0,0.25)');
      });
      p.r(30, y + 12, 86, 2, '#5a3420');
    }
    // neon sign
    const flicker = Math.sin(t * 13) > 0.97 ? 0.35 : 0.85 + Math.sin(t * 3) * 0.15;
    p.alpha(flicker * 0.35, () => p.r(130, 8, 50, 14, '#ff5c8a'));
    p.alpha(flicker, () => p.text('VINYL', 133, 10, '#ffd1df', 2));
    // speakers
    const beat = Math.sin(t * 8) > 0.55 ? 1 : 0;
    for (const sx of [6, 186 - 18]) {
      p.r(sx, 40, 18, 32, '#1a1a1e');
      p.disc(sx + 9, 49, 4, '#3a3a44');
      p.disc(sx + 9, 49, 1, '#111');
      p.disc(sx + 9, 62, 5 + beat, '#3a3a44');
      p.disc(sx + 9, 62, 2, '#111');
    }
    // turntable on a cabinet
    p.r(118, 52, 46, 18, '#6b3e26');
    p.r(118, 52, 46, 2, '#8a5433');
    p.r(121, 56, 18, 12, '#5a321f');
    p.r(143, 56, 18, 12, '#5a321f');
    p.r(116, 44, 50, 8, '#1d1d22');
    p.disc(136, 46, 15, '#0b0b0d', 3);
    p.disc(136, 46, 10, '#17171c', 2);
    p.disc(136, 46, 3, '#e0552e', 1);
    const a = t * 3.2;
    p.r(Math.round(136 + Math.cos(a) * 12), Math.round(46 + Math.sin(a) * 2.4), 2, 1, '#55555f');
    p.line(158, 40, 158, 45, '#c0c0c8');
    p.line(158, 40, 146, 44, '#c0c0c8');
    // music notes
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.35 + i / 3) % 1;
      const x = 136 + Math.sin(t * 1.3 + i * 2) * 8 + (i - 1) * 6;
      const y = 40 - k * 34;
      p.alpha(1 - k, () => {
        p.r(x + 2, y, 1, 4, '#ffd166');
        p.r(x, y + 3, 3, 2, '#ffd166');
        p.r(x + 3, y, 2, 1, '#ffd166');
      });
    }
    p.r(0, 70, 192, 2, '#1a0d12');
    planks(p, 72, '#3b2418', '#30190f');
    p.alpha(0.12, () => p.disc(96, 90, 70, '#ff9f4a', 14));
  },
};

// ---------- 층소일지: apartment cross-section, noisy upstairs ----------

const noiselog: Scene = {
  name: '층간소음 측정 중',
  area: FLOOR,
  draw(p, t) {
    // upstairs
    p.r(0, 0, 192, 24, '#3a4458');
    p.r(150, 4, 26, 14, '#2c3445');
    const kx = 70 + Math.sin(t * 0.7) * 40;
    const jump = Math.abs(Math.sin(t * 4.2)) * 5;
    p.bitmap(['.hh.', '.ss.', 'cccc', '.cc.', '.pp.', 'p..p'], Math.round(kx), Math.round(18 - jump), { h: '#2b1d16', s: '#f2cba8', c: '#ff6b6b', p: '#2c3e66' });
    // slab
    p.r(0, 24, 192, 6, '#7a7f8a');
    for (let x = 3; x < 192; x += 9) p.px(x, 26 + (x % 3), '#6a6f7a');
    // impact waves under the slab right after landing
    const land = 1 - Math.min(1, (t * 4.2 / Math.PI) % 1 / 0.45);
    if (land > 0) {
      for (let k = 0; k < 3; k++) {
        const w = 6 + (1 - land) * 18 + k * 7;
        p.alpha(land * (1 - k / 3), () => p.r(kx + 2 - w, 32 + k * 3, w * 2, 1, '#ffcf5a'));
      }
    }
    // our room
    p.r(0, 30, 192, 42, '#a99c86');
    p.r(0, 60, 192, 12, '#93866f');
    p.r(0, 59, 192, 1, '#7d715d');
    windowPane(p, 14, 36, 28, 18, '#1d2c4d', '#5b4a36');
    p.disc(34, 41, 3, '#f5eec2');
    p.px(19, 40, '#ffffff');
    p.px(25, 47, '#ffffff');
    // sofa
    p.r(62, 52, 56, 8, '#4f6488');
    p.r(60, 58, 60, 10, '#5a6f8f');
    p.r(58, 56, 4, 12, '#4f6488');
    p.r(118, 56, 4, 12, '#4f6488');
    // decibel meter
    const level = 0.25 + 0.7 * land + 0.05 * Math.sin(t * 9);
    p.r(140, 36, 38, 26, '#14161c');
    p.r(142, 38, 34, 8, '#0b0d10');
    p.text(String(Math.round(32 + level * 36)), 144, 39, '#7cffb2');
    p.text('DB', 162, 39, '#5ccb8f');
    for (let i = 0; i < 8; i++) {
      const on = i / 8 < level;
      const c = i < 4 ? '#3fd68f' : i < 6 ? '#ffd166' : '#ff6b6b';
      p.r(143 + i * 4, 58 - (i + 2), 3, i + 2, on ? c : '#262a33');
    }
    planks(p, 72, '#7a5a3e', '#6a4c33');
  },
};

// ---------- 셀프사전점검: empty new apartment under inspection ----------

const defectchecker: Scene = {
  name: '입주 전 사전점검',
  area: FLOOR,
  draw(p, t) {
    p.r(0, 0, 192, 70, '#cfd5dc');
    p.r(0, 66, 192, 4, '#b5bcc5');
    windowPane(p, 124, 10, 44, 34, '#8ec5ff', '#f4f6f8');
    p.alpha(0.5, () => p.line(126, 40, 140, 12, '#ffffff'));
    // crack with a red marker
    p.ring(38, 26, 9, '#e0443e');
    p.ring(38, 26, 8, '#e0443e');
    for (const [x, y] of [[34, 18], [35, 19], [35, 20], [36, 21], [37, 22], [37, 23], [38, 24], [39, 25], [39, 26], [38, 27], [39, 28], [40, 29], [41, 30], [41, 31], [42, 32]]) p.px(x, y, '#6b6f78');
    // masking tape X
    for (let i = 0; i < 10; i++) {
      p.r(64 + i, 40 + i, 2, 1, '#3d7bff');
      p.r(73 - i, 40 + i, 2, 1, '#3d7bff');
    }
    // clipboard checklist
    p.r(86, 10, 22, 30, '#8a6a45');
    p.r(88, 13, 18, 25, '#f4f4f0');
    p.r(93, 9, 8, 3, '#9aa3ad');
    const done = Math.floor(t * 0.8) % 6;
    for (let i = 0; i < 5; i++) {
      const y = 16 + i * 4;
      p.r(97, y + 1, 8, 1, '#c9c9c9');
      if (i < done) p.bitmap(['...#', '#.#.', '.#..'], 91, y, { '#': '#2fa25a' });
      else p.r(91, y, 3, 3, '#dadada');
    }
    // magnifier sweeping the wall
    const mx = 12 + ((t * 14) % 100);
    const my = 52 + Math.sin(t * 2) * 3;
    p.ring(mx, my, 4, '#3a3f48');
    p.alpha(0.35, () => p.disc(mx, my, 3, '#ffffff'));
    p.line(mx + 3, my + 3, mx + 6, my + 6, '#3a3f48');
    // ladder
    p.r(176, 28, 2, 44, '#9aa3ad');
    p.r(185, 28, 2, 44, '#9aa3ad');
    for (let y = 32; y < 70; y += 7) p.r(176, y, 11, 1, '#9aa3ad');
    tiles(p, 70, '#bfb39f', '#a99d88');
    p.r(30, 86, 22, 2, '#3d7bff');
    p.r(140, 94, 2, 8, '#3d7bff');
  },
};

// ---------- Remit: focus room with clocks and stats ----------

const remit: Scene = {
  name: '집중 타이머 룸',
  area: FLOOR,
  draw(p, t, now) {
    p.r(0, 0, 192, 72, '#24324a');
    p.r(0, 64, 192, 8, '#1e2a3f');
    // stats board
    p.r(10, 12, 48, 34, '#1a2436');
    const bars = [0.8, 0.55, 0.95, 0.4, 0.7];
    const cols = ['#4f7dff', '#ffb547', '#3dd6c4', '#ff8fc7', '#b28dff'];
    bars.forEach((v, i) => {
      const h = Math.round(24 * v * (0.85 + 0.15 * Math.sin(t * 0.9 + i)));
      p.r(15 + i * 8, 42 - h, 5, h, cols[i]);
    });
    p.r(13, 42, 42, 1, '#3a4a66');
    // wall clock (real time)
    clockFace(p, 96, 28, 17, now, '#c9a227');
    // pomodoro display
    const left = 1500 - (Math.floor(t) % 1500);
    const mm = String(Math.floor(left / 60)).padStart(2, '0');
    const ss = String(left % 60).padStart(2, '0');
    p.r(136, 14, 46, 15, '#0b0d10');
    p.text(`${mm}:${ss}`, 141, 17, '#7cffb2', 2);
    // desk, laptop, hourglass
    p.r(124, 52, 62, 4, '#6e4a2f');
    p.r(128, 56, 3, 14, '#5a3b25');
    p.r(179, 56, 3, 14, '#5a3b25');
    p.r(148, 44, 18, 8, '#c0c4cc');
    p.r(149, 45, 16, 6, '#3d7bff');
    p.r(146, 51, 22, 1, '#9aa0aa');
    const sand = (t / 8) % 1;
    p.r(132, 40, 9, 1, '#c9a227');
    p.r(132, 51, 9, 1, '#c9a227');
    p.bitmap(['#######', '.#####.', '..###..', '...#...', '..###..', '.#####.', '#######'], 133, 42, { '#': '#d8e4f0' });
    const top = Math.round(3 * (1 - sand));
    const bottom = Math.round(3 * sand);
    if (top > 0) p.r(135, 45 - top + 1, 3, top, '#ffd166');
    if (bottom > 0) p.r(134, 49 - bottom + 1, 5, bottom, '#ffd166');
    p.px(136, 46, '#ffd166');
    tiles(p, 72, '#2f3b52', '#29344a', 8);
  },
};

// ---------- 오늘도 반려: the boss's office, stamping "rejected" ----------

const bannyeo: Scene = {
  name: '결재 반려실',
  area: FLOOR,
  draw(p, t) {
    p.r(0, 0, 192, 72, '#4b5a52');
    p.r(0, 66, 192, 6, '#3f4c45');
    // blinds
    p.r(10, 8, 40, 34, '#c9d6e0');
    for (let y = 10; y < 42; y += 3) p.r(10, y, 40, 1, '#a9b8c4');
    // big REJECT poster
    p.r(146, 8, 34, 34, '#efe6d6');
    p.ring(163, 25, 12, '#d4282f');
    p.ring(163, 25, 11, '#d4282f');
    p.text('NO', 155, 20, '#d4282f', 2);
    // boss behind the desk
    p.r(84, 26, 24, 24, '#2a1d1d');
    p.disc(96, 36, 4, '#f2cba8');
    p.r(92, 31, 9, 2, '#1a1a1a');
    p.r(88, 41, 16, 9, '#222831');
    p.r(95, 41, 2, 5, '#d4282f');
    // stamp cycle
    const k = (t % 1.6) / 1.6;
    const down = k > 0.45 && k < 0.6;
    const sy = down ? 46 : k < 0.45 ? 34 + Math.sin((k / 0.45) * Math.PI) * -2 : 34 + (1 - (k - 0.6) / 0.4) * 10;
    // desk + papers
    p.r(66, 50, 60, 16, '#5b3a29');
    p.r(66, 50, 60, 2, '#7a4f38');
    p.r(88, 52, 16, 3, '#c9a227');
    for (let i = 0; i < 4; i++) p.r(70, 47 - i * 2, 12, 2, i % 2 ? '#f4f4f0' : '#e2e2dc');
    p.r(106, 48, 14, 2, '#f4f4f0');
    if (k > 0.5) p.alpha(Math.min(1, (k - 0.5) * 6), () => p.r(110, 48, 5, 2, '#d4282f'));
    p.r(110, sy - 6, 2, 5, '#7a4a2a');
    p.r(108, sy - 1, 6, 2, '#b01f2a');
    p.r(104, sy - 5, 6, 2, '#222831');
    if (down) {
      p.px(106, 44, '#ffd166');
      p.px(118, 44, '#ffd166');
      p.px(105, 47, '#ffd166');
      p.px(119, 47, '#ffd166');
    }
    plant(p, 174, 52, t);
    tiles(p, 72, '#3a3330', '#332d2a', 9);
  },
};

// ---------- Pockle: a day's timeline on the wall ----------

const pockle: Scene = {
  name: '오늘의 타임라인',
  area: FLOOR,
  draw(p, t) {
    p.r(0, 0, 192, 72, '#e9dfcf');
    p.r(0, 66, 192, 6, '#d8ccb8');
    // bookshelf
    p.r(8, 18, 32, 50, '#7a5536');
    for (const y of [20, 36, 52]) {
      const books = ['#6B7AFF', '#ff8fc7', '#3dd6c4', '#ffb547', '#e0443e', '#7bd36b'];
      books.forEach((c, i) => p.r(10 + i * 5, y + (i % 2), 4, 14 - (i % 2), c));
      p.r(8, y + 14, 32, 2, '#5f412a');
    }
    // timeline
    p.r(96, 4, 1, 62, '#6B7AFF');
    const icons: ((x: number, y: number) => void)[] = [
      (x, y) => { p.ring(x + 2, y + 3, 2, '#6B7AFF'); p.ring(x + 5, y + 3, 2, '#6B7AFF'); },
      (x, y) => { p.r(x, y + 1, 8, 6, '#8ec5ff'); p.bitmap(['...#....', '..###.#.', '.#####.#'], x, y + 4, { '#': '#3f9b4f' }); },
      (x, y) => { p.r(x + 1, y, 6, 7, '#ffffff'); p.r(x + 5, y, 2, 2, '#c9c9c9'); p.r(x + 2, y + 3, 4, 1, '#c9c9c9'); },
      (x, y) => { p.r(x, y + 1, 8, 1, '#9aa0aa'); p.r(x, y + 3, 6, 1, '#9aa0aa'); p.r(x, y + 5, 7, 1, '#9aa0aa'); },
    ];
    const shift = (t * 3) % 14;
    p.clip(0, 4, 192, 62, () => {
      for (let i = -1; i < 6; i++) {
        const y = 6 + i * 14 + shift;
        const n = Math.floor(t * 3 / 14) - i;
        const left = ((n % 2) + 2) % 2 === 0;
        const x = left ? 58 : 102;
        p.disc(96, y + 5, 2, '#6B7AFF');
        p.r(x, y, 36, 11, '#ffffff');
        p.r(x, y + 11, 36, 1, '#d8cdbd');
        icons[((n % 4) + 4) % 4](x + 3, y + 2);
        p.r(x + 14, y + 3, 18, 1, '#c9c2b6');
        p.r(x + 14, y + 6, 12, 1, '#ddd6ca');
      }
    });
    // lamp
    p.r(168, 30, 2, 38, '#3a3a44');
    p.r(160, 24, 18, 7, '#ffd166');
    p.r(164, 66, 10, 2, '#3a3a44');
    p.alpha(0.18, () => p.disc(169, 48, 22, '#ffe7a3', 18));
    planks(p, 72, '#b08a64', '#9a7654');
    p.alpha(0.55, () => p.disc(96, 92, 56, '#8f9bff', 10));
  },
};

// ---------- Breeze: open window, fresh air ----------

const breeze: Scene = {
  name: '환기 타임',
  area: FLOOR,
  draw(p, t) {
    p.r(0, 0, 192, 72, '#d7e6ee');
    p.r(0, 66, 192, 6, '#c3d4de');
    p.r(48, 4, 96, 56, '#ffffff');
    p.clip(50, 6, 92, 52, () => {
      for (let y = 6; y < 58; y += 4) p.r(50, y, 92, 4, y < 26 ? '#7cc3f5' : y < 42 ? '#94d0fa' : '#b2defc');
      p.disc(126, 18, 5, '#ffe27a');
      for (let i = 0; i < 3; i++) {
        const x = 40 + ((t * 4 + i * 45) % 130);
        const y = 14 + i * 12;
        p.r(x, y, 16, 3, '#ffffff');
        p.r(x + 4, y - 2, 8, 2, '#ffffff');
      }
      p.r(50, 50, 92, 8, '#7bc47f');
    });
    p.r(95, 6, 2, 52, '#ffffff');
    // curtains
    for (let y = 4; y < 62; y++) {
      const off = Math.round(Math.sin(t * 2.2 + y * 0.15) * 3 * (y / 60));
      p.r(40 + off, y, 12, 1, '#8EAEFF');
      p.r(140 - off, y, 12, 1, '#8EAEFF');
    }
    p.r(38, 2, 116, 2, '#6b7a8f');
    // wind streaks
    for (let k = 0; k < 6; k++) {
      const x = ((t * 36 + k * 41) % 240) - 30;
      const y = 14 + ((k * 17) % 48);
      p.alpha(0.55, () => p.r(x, y, 12, 1, '#ffffff'));
    }
    // air quality badge
    p.disc(172, 20, 8, '#4ade80');
    p.px(169, 18, '#14532d');
    p.px(175, 18, '#14532d');
    p.r(169, 22, 7, 1, '#14532d');
    p.px(168, 21, '#14532d');
    p.px(176, 21, '#14532d');
    plant(p, 14, 52, t);
    planks(p, 72, '#c8b89a', '#b5a586');
  },
};

// ---------- 스쿨릿: classroom with the timetable on the board ----------

const schoolit: Scene = {
  name: '오늘의 시간표',
  area: FLOOR,
  draw(p, t, now) {
    p.r(0, 0, 192, 72, '#d9cfb5');
    p.r(0, 60, 192, 12, '#b89c74');
    windowPane(p, 6, 10, 22, 34, '#9fd8ff', '#f4f6f8');
    p.r(38, 6, 116, 40, '#7a5230');
    p.r(40, 8, 112, 36, '#2f5d46');
    const cells = ['#ff8fc7', '#8eaeff', '#ffd166', '#7bd36b', '#ff9f4a', '#b28dff', '#3dd6c4', '#f4f4f4'];
    const active = Math.floor(t / 1.5) % 20;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const i = r * 5 + c;
        const x = 44 + c * 21;
        const y = 12 + r * 8;
        p.alpha(i === active ? 0.95 : 0.45, () => p.r(x, y, 19, 6, cells[(r * 3 + c * 2) % cells.length]));
      }
    }
    p.r(60, 44, 20, 2, '#e8e8e8');
    clockFace(p, 172, 18, 8, now, '#3a3a44');
    // desks at the back
    for (const x of [24, 62, 100, 138]) {
      p.r(x, 52, 24, 4, '#c79a62');
      p.r(x + 2, 56, 2, 10, '#8a6a45');
      p.r(x + 20, 56, 2, 10, '#8a6a45');
      p.r(x + 8, 48, 8, 4, '#f4f4f0');
    }
    planks(p, 72, '#a57d52', '#93704a');
  },
};

// ---------- Liquid Frame: water that sloshes, rubber ducks ----------

const surface = (x: number, t: number) => 26 + Math.sin(x * 0.12 + t * 2) * 2 + Math.sin(x * 0.05 - t * 1.3) * 1.5;

const liquidframe: Scene = {
  name: '출렁이는 물가',
  area: FLOOR,
  draw(p, t) {
    for (let y = 0; y < 32; y += 4) p.r(0, y, 192, 4, y < 12 ? '#6fc3ff' : y < 24 ? '#8fd2ff' : '#afe0ff');
    for (let x = 0; x < 192; x += 2) {
      const top = Math.round(surface(x, t));
      p.r(x, top, 2, 2, '#9fe3ff');
      p.r(x, top + 2, 2, 46 - top, '#1c8fd6');
      p.r(x, 48, 2, 22, '#16649a');
    }
    for (let i = 0; i < 6; i++) {
      const k = (t * 0.25 + i / 6) % 1;
      const x = 20 + i * 30 + Math.sin(t + i) * 3;
      p.alpha(1 - k, () => p.disc(x, 68 - k * 38, i % 2 ? 1 : 0, '#e6f7ff'));
    }
    for (let i = 0; i < 3; i++) {
      const x = ((t * 6 + i * 70) % 220) - 14;
      const y = Math.round(surface(x + 4, t)) - 5;
      p.bitmap(['..yy....', '.yyke...', '.yyyyoo.', 'yyyyyy..', '.yyyyy..'], Math.round(x), y, { y: '#ffd84d', k: '#1b1b22', e: '#ffd84d', o: '#ff8c1a' });
    }
    p.r(0, 70, 192, 2, '#ffffff');
    tiles(p, 72, '#e8f4fa', '#bcd7e6', 10);
  },
};

// ---------- 뭉실: a room filled by one huge ball of fur ----------

const mungsil: Scene = {
  name: '털뭉치 쓰다듬는 방',
  area: FLOOR,
  draw(p, t) {
    p.r(0, 0, 192, 72, '#f6d9c4');
    for (let x = 6; x < 192; x += 16) p.r(x, 0, 6, 72, '#f9e2d1');
    p.r(0, 66, 192, 6, '#e6bfa6');
    windowPane(p, 10, 12, 26, 26, '#a9dcf5', '#ffffff');
    p.r(12, 30, 10, 3, '#ffffff');
    p.r(166, 34, 18, 2, '#b98363');
    plant(p, 171, 19, t);
    // the body breathes, with tufts sticking out along its edge
    const cx = 100;
    const cy = 44;
    const ry = 32 + Math.round(Math.sin(t * 1.6));
    const rx = 52;
    for (let i = 0; i < 44; i++) {
      const a = Math.PI + (i / 43) * Math.PI;
      const sway = Math.sin(t * 2 + i * 0.6);
      const ex = cx + Math.cos(a) * rx;
      const ey = cy + Math.sin(a) * ry;
      p.line(Math.round(ex), Math.round(ey), Math.round(ex + Math.cos(a) * 4 + sway), Math.round(ey + Math.sin(a) * 4), '#f3e2cc');
    }
    p.disc(cx, cy, rx, '#fbf0df', ry);
    p.r(cx - rx, cy, rx * 2 + 1, 28, '#fbf0df');
    // a stroke travels over the fur and leaves a darker trail
    const hand = ((t * 16) % 120) - 60;
    for (let i = 0; i < 90; i++) {
      const fx = cx - 48 + ((i * 37) % 97);
      const fy = cy - 24 + ((i * 23) % 50);
      const dx = (fx - cx) / rx;
      const dy = Math.min(0, fy - cy) / ry;
      if (dx * dx + dy * dy > 0.86) continue;
      const near = Math.abs(fx - cx - hand) < 9 && fy < cy - 6;
      p.line(fx, fy, fx + (near ? 4 : 1), fy + (near ? 1 : 3), near ? '#dcbf9c' : '#eddac0');
    }
    // face: big eyes that blink, small nose, blushing cheeks
    const blink = t % 4.2 < 0.16;
    for (const ex of [cx - 22, cx + 22]) {
      if (blink) p.r(ex - 5, cy + 4, 11, 1, '#4e3324');
      else {
        p.disc(ex, cy + 3, 6, '#3a231c');
        p.disc(ex, cy + 6, 3, '#8a4f40', 2);
        p.r(ex - 4, cy - 1, 3, 3, '#ffffff');
      }
    }
    p.alpha(0.5, () => {
      p.disc(cx - 36, cy + 11, 6, '#f4a79d', 3);
      p.disc(cx + 36, cy + 11, 6, '#f4a79d', 3);
    });
    p.r(cx - 2, cy + 6, 5, 2, '#e0776f');
    p.px(cx, cy + 8, '#e0776f');
    p.bitmap(['#...#...#', '.###.###.'], cx - 4, cy + 9, { '#': '#6b3b2e' });
    // the petting hand
    const hy = Math.round(cy - 24 * Math.sqrt(Math.max(0, 1 - (hand / 60) ** 2)) - 14);
    p.bitmap(['.sss....', 'sssssss.', 'ssssssss', '.s.s.s.s'], Math.round(cx + hand - 4), hy, { s: '#f2b993' });
    // hearts
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.3 + i / 2) % 1;
      p.alpha(1 - k, () => p.bitmap(['#.#', '###', '.#.'], 158 + i * 4 + Math.round(Math.sin(t * 2 + i) * 2), Math.round(34 - k * 26), { '#': '#f0808b' }));
    }
    p.r(0, 72, 192, 36, '#e8c9a8');
    p.disc(96, 90, 78, '#f4a9a6', 13);
    p.disc(96, 90, 72, '#f9c3bd', 11);
  },
};

// ---------- Brainy Pang: number cards whose lines add up ----------

const brainypang: Scene = {
  name: '숫자 카드 퍼즐판',
  area: FLOOR,
  draw(p, t) {
    p.r(0, 0, 192, 72, '#ffd9ea');
    for (let y = 4; y < 66; y += 12) for (let x = 4 + ((y / 12) % 2) * 6; x < 192; x += 12) p.px(x, y, '#ffc2dc');
    p.r(0, 66, 192, 6, '#f7b3d1');
    // 3×3 board; each row adds up to the number at its end
    const rows = [[1, 4, 2], [3, 1, 5], [2, 6, 1]];
    const colors = ['#ff6fae', '#6b7aff', '#ffb547'];
    p.r(58, 3, 76, 60, '#ffffff');
    p.r(58, 63, 76, 2, '#eba0c2');
    const step = (Math.floor(t * 1.2) + 9) % 14; // starts full, then the cards land one by one and the board stays full for a while
    rows.forEach((row, ry) => {
      const y = 6 + ry * 19;
      row.forEach((n, rx) => {
        const x = 61 + rx * 18;
        const placed = ry * 3 + rx < step;
        p.r(x, y, 16, 16, placed ? colors[(ry + rx) % 3] : '#f3e6ee');
        if (placed) p.text(String(n), x + 5, y + 3, '#ffffff', 2);
      });
      const done = step >= ry * 3 + 3;
      p.text(String(row[0] + row[1] + row[2]), 120, y + 3, done ? '#1f9d63' : '#c9a9ba', 2);
    });
    // PANG: sparks when the last line is complete
    if (step >= 9) {
      const k = (t * 1.2) % 1;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const d = 30 + k * 14;
        p.alpha(1 - k, () => p.r(96 + Math.cos(a) * d * 1.3, 33 + Math.sin(a) * d * 0.7, 2, 2, colors[i % 3]));
      }
    }
    // mochi friends hopping on both sides
    [22, 150].forEach((x, i) => {
      const hop = Math.round(Math.abs(Math.sin(t * (step >= 9 ? 5 : 2.2) + i)) * 5);
      const y = 48 - hop;
      p.alpha(0.25, () => p.r(x + 1, 66, 18, 2, '#a34b73'));
      p.disc(x + 10, y + 10, 10, i ? '#fff3c9' : '#ffffff', 8);
      p.r(x + 6, y + 8, 2, 3, '#3a2a35');
      p.r(x + 13, y + 8, 2, 3, '#3a2a35');
      p.r(x + 9, y + 12, 3, 1, '#3a2a35');
      p.r(x + 3, y + 11, 2, 2, '#ffb0cf');
      p.r(x + 16, y + 11, 2, 2, '#ffb0cf');
    });
    tiles(p, 72, '#e3d4f7', '#d2bff0', 12);
  },
};

// ---------- Anything else: a small park ----------

const park: Scene = {
  name: '광장',
  area: FLOOR,
  draw(p, t) {
    for (let y = 0; y < 60; y += 6) p.r(0, y, 192, 6, y < 20 ? '#7cc3f5' : y < 40 ? '#9fd2f8' : '#bfe2fb');
    p.disc(30, 16, 5, '#ffe27a');
    for (let i = 0; i < 2; i++) {
      const x = ((t * 3 + i * 100) % 230) - 30;
      p.r(x, 12 + i * 10, 18, 3, '#ffffff');
    }
    for (const x of [20, 70, 150, 178]) {
      p.r(x, 44, 4, 22, '#6b4a2e');
      p.disc(x + 2, 40, 9, '#3f9b4f', 8);
      p.disc(x - 2, 44, 4, '#2f7d3d');
    }
    p.r(0, 60, 192, 48, '#5aa64f');
    for (let x = 3; x < 192; x += 7) p.px(x, 64 + ((x * 7) % 40), '#4d9443');
  },
};

const SCENES: Record<string, Scene> = { vinylwave, noiselog, defectchecker, remit, bannyeo, pockle, breeze, schoolit, liquidframe, mungsil, brainypang };

export function sceneFor(appId: string): Scene {
  return SCENES[appId] ?? park;
}
