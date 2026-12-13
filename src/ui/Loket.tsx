import { useRef, useState } from 'react';
import { FLOW_MAX, FLOW_WINDOW, flowMult, formName } from '../engine/actions';
import { fmt } from '../engine/format';
import { actions } from '../store';
import { useS } from './common';
import { IncomeLine } from './Income';

interface Floater {
  id: number;
  x: number;
  y: number;
  text: string;
  big: boolean;
}

let floaterSeq = 0;

export function Loket() {
  const { s, rates } = useS();
  // Instructie als iemand na een paar seconden nog niet zelf stempelt
  const seenAt = useRef<number | null>(null);
  if (s.settings.introSeen && seenAt.current === null) seenAt.current = Date.now();
  const coach = seenAt.current !== null && Date.now() - seenAt.current > 4000 && s.stats.clicks < 10 && s.resLife.paraaf < 50;
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [stampAnim, setStampAnim] = useState(0);
  const [stamps, setStamps] = useState<{ id: number; x: number; y: number; r: number }[]>([]);
  const paperRef = useRef<HTMLDivElement>(null);
  const n = s.settings.notation;
  const disabled = s.activeChallenge === 'c_papierloos' || s.formatie > 0;

  const onStamp = (e: React.MouseEvent | React.KeyboardEvent) => {
    if (disabled) return;
    const res = actions.stamp();
    const rect = paperRef.current?.getBoundingClientRect();
    const px = 'clientX' in e && rect ? e.clientX - rect.left : (rect?.width ?? 200) / 2;
    const py = 'clientY' in e && rect ? e.clientY - rect.top : (rect?.height ?? 200) / 2;
    const id = ++floaterSeq;
    const items: Floater[] = [{ id, x: px, y: py, text: `+${fmt(res.value, n, true)}`, big: false }];
    if (res.completed) items.push({ id: ++floaterSeq, x: px, y: py - 30, text: `Afgehandeld! +${fmt(res.bonus, n, true)}`, big: true });
    setFloaters((f) => [...f.slice(-12), ...items]);
    setTimeout(() => setFloaters((f) => f.filter((x) => !items.some((i) => i.id === x.id))), 2000);
    setStampAnim((a) => a + 1);
    if (!s.settings.reducedMotion) {
      setStamps((st) => (res.completed ? [] : [...st.slice(-6), { id, x: 20 + Math.random() * 60, y: 45 + Math.random() * 35, r: -20 + Math.random() * 40 }]));
    }
  };

  const boxes = Array.from({ length: s.form.boxes }, (_, i) => i < s.form.filled);

  return (
    <div className="loket">
      <div
        ref={paperRef}
        className={`paper ${disabled ? 'disabled' : ''}`}
        role="button"
        tabIndex={0}
        aria-label="Stempel zetten"
        onClick={onStamp}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            onStamp(e);
          }
        }}
      >
        <div className="paper-title">{formName(s)}</div>
        <div className="paper-lines">
          <div className="line">Betreft: <span className="fill">zie bijlage</span> · Kenmerk: <span className="fill">AenW/{s.form.serial}-{(s.form.serial * 7919) % 10000}</span></div>
        </div>
        <div className="paraaf-boxes">
          {boxes.map((done, i) => (
            <div key={i} className={`paraaf-box ${done ? 'done' : ''}`}>
              <span>Paraaf {i + 1}</span>
              {done && <span className="paraaf-scribble">{['𝓑𝓤', '𝓑.𝓤.', '✓𝓑'][i % 3]}</span>}
            </div>
          ))}
        </div>
        {stamps.map((st) => (
          <div key={st.id} className="stamp-mark" style={{ left: `${st.x}%`, top: `${st.y}%`, transform: `translate(-50%,-50%) rotate(${st.r}deg)` }}>
            IN BEHANDELING
          </div>
        ))}
        {disabled && <div className="paper-overlay">{s.formatie > 0 ? 'Formatie: geen nieuwe stempels' : 'Papierloos werken: stempelen niet mogelijk'}</div>}
        {floaters.map((f) => (
          <div key={f.id} className={`floater ${f.big ? 'big' : ''}`} style={{ left: f.x, top: f.y }}>
            {f.text}
          </div>
        ))}
      </div>
      <div className="stamp-wrap">
        {coach && (
          <div className="stamp-coach" role="status">
            {s.stats.clicks === 0 ? (
              <>
                <b>👇 Begin hier: klik op Stempelen</b>
                Elke stempel is een paraafje. Daarmee neem je straks collega's aan.
              </>
            ) : (
              <>
                <b>Goed zo! Nog {10 - s.stats.clicks} keer 👇</b>
                Vul de parafen op het formulier, dan is het afgehandeld.
              </>
            )}
          </div>
        )}
        <button key={stampAnim} className={`stamp-btn ${coach ? 'coach' : ''}`} disabled={disabled} onClick={onStamp}>
          <span className="stamp-icon">🔴</span> Stempelen
        </button>
      </div>
      <FlowMeter />
      <div className="loket-stats">

        <IncomeLine k="stempel" label={`${fmt(rates.clickValue, n, true)} per stempel`} extra={rates.mods.autoClick > 0 && <span title="Kanttekening-AI stempelt mee">🤖 {fmt(rates.mods.autoClick, n, true)}/s</span>} />
      </div>
    </div>
  );
}

function FlowMeter() {
  const { s } = useS();
  const active = s.stats.playTime - s.flow.last <= FLOW_WINDOW;
  const k = active ? Math.min(s.flow.n, FLOW_MAX) : 0;
  return (
    <div className={`flow ${k >= FLOW_MAX ? 'max' : ''}`} title="Snel achter elkaar stempelen bouwt werkflow op (max ×2)">
      <span>Werkflow</span>
      <div className="flow-bar">
        <div className="flow-fill" style={{ width: `${(k / FLOW_MAX) * 100}%` }} />
      </div>
      <b>×{flowMult(k).toFixed(2)}</b>
    </div>
  );
}
