import { useState, type ReactNode } from 'react';
import { fmt, fmtArea } from '../engine/format';
import type { Cost, GameState, ResId } from '../engine/types';
import { useGame } from '../store';

export const RES_META: Record<ResId, { name: string; icon: string; unit?: string }> = {
  paraaf: { name: 'Paraafjes', icon: '✍️' },
  overleg: { name: 'Overleggen', icon: '💬' },
  notulen: { name: 'Notulen', icon: '📝' },
  kamerbrief: { name: 'Kamerbrieven', icon: '✉️' },
  archief: { name: 'Archief', icon: '🗄️', unit: 'km²' },
};

/** Abonneert op de tick-teller en geeft de (muteerbare) state + laatste rates. */
export function useS() {
  useGame((x) => x.rev);
  const { s, rates } = useGame.getState();
  return { s, rates };
}

export function useNotation() {
  return useGame.getState().s.settings.notation;
}

export function Amount({ res, value, s }: { res: ResId; value: number; s: GameState }) {
  const n = s.settings.notation;
  return <>{res === 'archief' ? fmtArea(value, n) : fmt(value, n)}</>;
}

export function CostView({ cost, s }: { cost: Cost; s: GameState }) {
  return (
    <span className="cost">
      {(Object.keys(cost) as ResId[]).map((r) => (
        <span key={r} className={s.res[r] >= cost[r]! ? 'ok' : 'short'} title={RES_META[r].name}>
          {RES_META[r].icon} <Amount res={r} value={cost[r]!} s={s} />
        </span>
      ))}
    </span>
  );
}

export function Panel({ title, sub, children, className }: { title: string; sub?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className ?? ''}`}>
      <header className="panel-head">
        <h2>{title}</h2>
        {sub && <div className="panel-sub">{sub}</div>}
      </header>
      {children}
    </section>
  );
}

export function Bar({ value, max, label, kind }: { value: number; max: number; label?: ReactNode; kind?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={`bar ${kind ?? ''}`}>
      {/* schuiven i.p.v. breedte animeren: geen layout per frame, de GPU doet het werk */}
      <div className="bar-fill" style={{ transform: `translateX(${pct - 100}%)` }} />
      {label && <span className="bar-label">{label}</span>}
    </div>
  );
}

/** Knop die een tweede klik vraagt i.p.v. een browser-dialoog. */
export function ConfirmButton({ onConfirm, children, confirmText = 'Zeker weten?', className, disabled }: {
  onConfirm: () => void; children: ReactNode; confirmText?: string; className?: string; disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      className={`${className ?? ''} ${armed ? 'armed' : ''}`}
      disabled={disabled}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
          setTimeout(() => setArmed(false), 3000);
        }
      }}
    >
      {armed ? confirmText : children}
    </button>
  );
}
