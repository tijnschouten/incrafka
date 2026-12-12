import type React from 'react';
import { fmt } from '../engine/format';
import { useIncome } from '../store';
import { useS } from './common';

const META = [
  { k: 'stempel', label: 'Jij: stempelen', icon: '🔴', color: '#b3261e' },
  { k: 'post', label: 'Jij: post', icon: '📥', color: '#c08a10' },
  { k: 'medewerkers', label: 'Je organisatie', icon: '👥', color: '#1d4f7c' },
  { k: 'events', label: 'Meevallers', icon: '✨', color: '#2e7d4f' },
] as const;

/** Hoeveel levert elke bron op? Rustig en blijvend, i.p.v. voorbijflitsende getallen. */
export function IncomeBar() {
  const { s } = useS();
  const { perMin, total } = useIncome();
  const n = s.settings.notation;
  if (total <= 0) return null;
  const rows = META.filter((m) => perMin[m.k] > 0);
  return (
    <section className="income" aria-label="Inkomsten per bron">
      <div className="income-head">
        <b>✍️ Waar komen je paraafjes vandaan?</b>
        <span>laatste minuut</span>
      </div>
      <div className="income-bar" aria-hidden>
        {rows.map((m) => (
          <span key={m.k} style={{ width: `${(perMin[m.k] / total) * 100}%`, background: m.color }} />
        ))}
      </div>
      <div className="income-rows">
        {rows.map((m) => (
          <div key={m.k} className="income-row">
            <span className="dot" style={{ background: m.color }} />
            <span className="lbl">{m.label}</span>
            <span className="val">+{fmt(perMin[m.k], n)}/min</span>
            <span className="pct">{Math.round((perMin[m.k] / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Eén regel: wat levert deze bron per minuut op en welk deel is dat. */
export function IncomeLine({ k, label, extra }: { k: 'stempel' | 'post'; label: React.ReactNode; extra?: React.ReactNode }) {
  const { s, rates } = useS();
  const { perMin, total } = useIncome();
  const v = perMin[k];
  const n = s.settings.notation;
  if (v <= 0) {
    // Niet actief bezig: laat zien wat één handeling waard is t.o.v. je organisatie.
    const pps = rates.pps.paraaf;
    if (k !== 'stempel' || pps <= 0) return extra ? <div className="income-line">{extra}</div> : null;
    const secs = rates.clickValue / pps;
    return (
      <div className="income-line">
        {fmt(rates.clickValue, n, true)} per stempel = <b>{secs >= 1 ? `${fmt(secs, n, true)} s` : `${fmt(secs * 1000, n)} ms`}</b> werk van je organisatie{extra && <> · {extra}</>}
      </div>
    );
  }
  const pct = total > 0 ? (v / total) * 100 : 0;
  return (
    <div className="income-line" title={`+${fmt(v, n)} per minuut (gemeten over de laatste minuut)`}>
      {label} · <span className={pct >= 25 ? 'big' : pct < 3 ? 'small' : ''}><b>{pct < 1 ? '<1' : Math.round(pct)}%</b> van je inkomen</span>
      {extra && <> · {extra}</>}
    </div>
  );
}
