import { useEffect, useRef, useState } from 'react';
import { PHASES } from '../data/phases';
import { useGame } from '../store';
import { on } from './bus';

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  w: number;
  h: number;
  color: string;
  life: number;
  paper: boolean;
}

const COLORS = ['#b3261e', '#1d4f7c', '#f0cf6a', '#2e7d4f', '#ffffff', '#c07a12'];

/** Confetti (en papiersnippers) over het hele scherm, plus de grote fase-banner. */
export function Celebrate() {
  const ref = useRef<HTMLCanvasElement>(null);
  const pieces = useRef<Piece[]>([]);
  const [banner, setBanner] = useState<{ title: string; sub: string; key: number; stamp?: string } | null>(null);

  useEffect(() => {
    const burst = (n: number, x: number, y: number, spread = 1, paper = false) => {
      if (useGame.getState().s.settings.reducedMotion) return;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = (3 + Math.random() * 7) * spread;
        pieces.current.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6 * spread, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
          w: paper ? 10 + Math.random() * 6 : 6 + Math.random() * 5, h: paper ? 13 + Math.random() * 6 : 3 + Math.random() * 4,
          color: paper ? '#fffdf5' : COLORS[Math.floor(Math.random() * COLORS.length)], life: 1, paper,
        });
      }
      if (pieces.current.length > 600) pieces.current.splice(0, pieces.current.length - 600);
    };
    const off = on((e) => {
      const W = window.innerWidth;
      const H = window.innerHeight;
      switch (e.type) {
        case 'landmark':
          burst(60, W - 200, H - 120, 0.9);
          break;
        case 'phase':
          for (let i = 0; i < 5; i++) burst(70, (W * (i + 1)) / 6, H * 0.35, 1.3, i % 2 === 0);
          setBanner({ title: `Fase ${e.phase}: ${PHASES[e.phase - 1].name}`, sub: PHASES[e.phase - 1].sub, key: Date.now() });
          break;
        case 'promotion':
          for (let i = 0; i < 3; i++) burst(60, (W * (i + 1)) / 4, H * 0.35, 1.1);
          setBanner({ title: e.name, sub: 'Gefeliciteerd met uw benoeming. Uw nieuwe visitekaartjes zijn besteld.', key: Date.now(), stamp: 'BENOEMD' });
          break;
        case 'prestige':
          for (let i = 0; i < 4; i++) burst(80, (W * (i + 1)) / 5, H * 0.3, 1.2, true);
          setBanner({
            title: e.kind === 'reorg' ? 'Reorganisatie geslaagd!' : 'Het kabinet is gevallen!',
            sub: e.kind === 'reorg' ? 'Nieuwe naam, nieuwe kansen, zelfde bureau.' : 'Er wordt geformeerd. Alles kan anders.',
            key: Date.now(),
          });
          break;
      }
    });
    let raf = 0;
    const loop = () => {
      const c = ref.current;
      if (c) {
        const dpr = window.devicePixelRatio || 1;
        // Op telefoons verandert vooral de hoogte (adresbalk): altijd beide maten volgen,
        // anders wist clearRect maar een deel en blijven snippers onderin "plakken".
        const W = c.clientWidth || window.innerWidth;
        const H = c.clientHeight || window.innerHeight;
        if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
          c.width = Math.round(W * dpr);
          c.height = Math.round(H * dpr);
        }
        const g = c.getContext('2d')!;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, c.width, c.height);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const ps = pieces.current;
        for (const p of ps) {
          p.vy += 0.25;
          p.vx *= 0.99;
          p.x += p.vx;
          p.y += p.vy;
          p.r += p.vr;
          if (p.y > H + 30 || p.x < -60 || p.x > W + 60) p.life = 0;
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.r);
          g.scale(1, Math.cos(p.r * 2));
          g.fillStyle = p.color;
          g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          if (p.paper) {
            g.strokeStyle = '#c8bc9f';
            g.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
            g.fillStyle = '#9aa7b8';
            for (let i = 0; i < 3; i++) g.fillRect(-p.w / 2 + 2, -p.h / 2 + 3 + i * 3.5, p.w - 4, 1);
          }
          g.restore();
        }
        pieces.current = ps.filter((p) => p.life > 0);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 3800);
    return () => clearTimeout(t);
  }, [banner?.key]);

  return (
    <>
      <canvas ref={ref} className="confetti" aria-hidden />
      {banner && (
        <div className="phase-banner" key={banner.key} onClick={() => setBanner(null)}>
          <div className="phase-banner-stamp">{banner.stamp ?? 'GOEDGEKEURD'}</div>
          <div className="phase-banner-title">{banner.title}</div>
          <div className="phase-banner-sub">{banner.sub}</div>
        </div>
      )}
    </>
  );
}
