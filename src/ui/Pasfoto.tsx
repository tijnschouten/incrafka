import { useEffect, useRef } from 'react';
import { HAIR, SKIN, desk, person } from '../scene/draw';
import type { Avatar, HairStyle } from '../engine/types';
import { actions } from '../store';
import { useS } from './common';

const STYLES: { id: HairStyle; label: string }[] = [
  { id: 'kort', label: 'Kort' },
  { id: 'kuif', label: 'Kuif' },
  { id: 'lang', label: 'Lang' },
  { id: 'knot', label: 'Knot' },
  { id: 'krul', label: 'Krullen' },
  { id: 'kaal', label: 'Kaal' },
];

export function randomAvatar(): Avatar {
  const r = (n: number) => Math.floor(Math.random() * n);
  return { skin: r(SKIN.length), hair: r(HAIR.length), style: STYLES[r(STYLES.length)].id, glasses: Math.random() < 0.5 };
}

function Preview({ a }: { a: Avatar }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    c.width = 96 * dpr;
    c.height = 96 * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#e9eef3';
    g.fillRect(0, 0, 96, 96);
    person(g, 48, 52, { shirt: '#1d4f7c', seed: 4242, scale: 2.2, tie: true, ...a });
    desk(g, 48, 88, 1.6, 2);
  }, [a.skin, a.hair, a.style, a.glasses]);
  return <canvas ref={ref} className="pasfoto-canvas" style={{ width: 96, height: 96 }} aria-label="Voorbeeld van je poppetje" />;
}

/** Kies je poppetje: kapsel, haarkleur, huidskleur, bril. */
export function Pasfoto() {
  const { s } = useS();
  const a = s.settings.avatar;
  const set = (p: Partial<Avatar>) => actions.setting('avatar', { ...a, ...p });
  return (
    <div className="pasfoto">
      <Preview a={a} />
      <div className="pasfoto-opts">
        <div className="pf-row">
          {STYLES.map((st) => (
            <button key={st.id} className={`pf-chip ${a.style === st.id ? 'on' : ''}`} onClick={() => set({ style: st.id })}>
              {st.label}
            </button>
          ))}
        </div>
        <div className="pf-row" aria-label="Haarkleur">
          <span className="pf-lbl">Haar</span>
          {HAIR.map((c, i) => (
            <button key={c} className={`pf-swatch ${a.hair === i ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ hair: i })} aria-label={`Haarkleur ${i + 1}`} />
          ))}
        </div>
        <div className="pf-row" aria-label="Huidskleur">
          <span className="pf-lbl">Huid</span>
          {SKIN.map((c, i) => (
            <button key={c} className={`pf-swatch ${a.skin === i ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ skin: i })} aria-label={`Huidskleur ${i + 1}`} />
          ))}
        </div>
        <div className="pf-row">
          <button className={`pf-chip ${a.glasses ? 'on' : ''}`} onClick={() => set({ glasses: !a.glasses })}>
            👓 Bril
          </button>
          <button className="pf-chip" onClick={() => actions.setting('avatar', randomAvatar())}>
            🎲 Verras me
          </button>
        </div>
      </div>
    </div>
  );
}
