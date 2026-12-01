import { useEffect, useMemo, useRef } from 'react';
import type { CrowdCount } from '../../data/analytics';
import { drawAvatar, drawLabel, Painter } from './paint';
import type { Scene } from './scenes';
import { avatarCounts, H, reconcile, seeded, step, W, type Avatar } from './sim';
import s from './Fun.module.css';

interface Props {
  scene: Scene;
  crowd: CrowdCount[];
  seed: number;
  label: string;
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * One app's pixel world. The scene and avatars animate on a canvas while it is on screen; with reduced
 * motion the frame is drawn once per data change and nobody walks.
 */
export function World({ scene, crowd, seed, label }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const avatars = useRef<Avatar[]>([]);
  const rng = useMemo(() => seeded(seed), [seed]);
  const first = useRef(true);
  const counts = useMemo(() => avatarCounts(crowd), [crowd]);
  const redraw = useRef<() => void>(() => {});

  useEffect(() => {
    avatars.current = reconcile(avatars.current, counts, scene.area, rng, first.current || reducedMotion());
    first.current = false;
    redraw.current();
  }, [counts, scene, rng]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!wrap || !canvas || !ctx) return;
    const still = reducedMotion();
    const start = performance.now();
    let dpr = 1;
    let painter = new Painter(ctx, 1);
    let raf = 0;
    let last = start;
    let onScreen = true;

    const render = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      scene.draw(painter, t, new Date());
      const list = [...avatars.current].sort((a, b) => a.y - b.y);
      for (const a of list) drawAvatar(painter, a);
      for (const a of list) drawLabel(painter, a, dpr, a.leaving ? 0.5 : 1);
    };

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = wrap.clientWidth;
      const cssH = Math.round((cssW * H) / W);
      canvas.style.height = `${cssH}px`;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      painter = new Painter(ctx, canvas.width / W);
      ctx.imageSmoothingEnabled = false;
      if (still) render(0);
    };

    const frame = (now: number) => {
      raf = 0;
      if (!onScreen) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      avatars.current = step(avatars.current, dt, scene.area, rng);
      render((now - start) / 1000);
      raf = requestAnimationFrame(frame);
    };
    const play = () => {
      if (still || raf || !onScreen) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    redraw.current = () => (still ? render(0) : play());
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      play();
    });
    io.observe(wrap);
    play();
    return () => {
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(raf);
      redraw.current = () => {};
    };
  }, [scene, rng]);

  return (
    <div ref={wrapRef} className={s.world}>
      <canvas ref={canvasRef} className={s.canvas} role="img" aria-label={label} />
    </div>
  );
}
