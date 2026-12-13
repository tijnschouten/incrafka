import { ACHIEVEMENTS } from '../data/achievements';
import { GENERATORS } from '../data/generators';
import { fmt, fmtTime } from '../engine/format';
import { RES_IDS } from '../engine/types';
import { useGame } from '../store';
import { Amount, Panel, RES_META, useS } from './common';

function Sparkline({ points }: { points: { t: number; pps: number }[] }) {
  if (points.length < 2) return <div className="spark-empty">Nog onvoldoende data. Er wordt data verzameld over het verzamelen van data.</div>;
  const ys = points.map((p) => Math.log10(1 + p.pps));
  const min = Math.min(...ys);
  const max = Math.max(...ys, min + 1);
  const w = 600;
  const h = 120;
  const d = ys.map((y, i) => `${i === 0 ? 'M' : 'L'}${(i / (ys.length - 1)) * w},${h - ((y - min) / (max - min)) * (h - 10) - 5}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="spark" preserveAspectRatio="none" role="img" aria-label="Paraafjes per seconde over tijd (logaritmisch)">
      <path d={`${d} L${w},${h} L0,${h} Z`} className="spark-area" />
      <path d={d} className="spark-line" />
    </svg>
  );
}

function Kpi({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

export function Luma() {
  const { s, rates } = useS();
  const history = useGame((x) => x.history);
  const n = s.settings.notation;
  const upg = Object.keys(s.upgrades).length;
  // Doelmatigheidsscore: een volstrekt objectieve, datagedreven maat voor ambtelijke excellentie.
  const score = Math.round(
    Math.log10(1 + s.resLife.paraaf) * 100 + s.stats.forms * 0.5 + upg * 10 + Object.keys(s.achievements).length * 25 + s.reorgs * 50 + (100 - rates.dep) * 5,
  );
  const top = GENERATORS.filter((g) => (s.gens[g.id] ?? 0) > 0 && g.produces === 'paraaf')
    .map((g) => ({ g, p: rates.genProd[g.id] ?? 0 }))
    .sort((a, b) => b.p - a.p)
    .slice(0, 5);
  const totalTop = top.reduce((a, x) => a + x.p, 0) || 1;

  return (
    <Panel title="LAMA-dashboard" sub="Datagedreven inzicht in onze maatschappelijke meerwaarde. Ververst live.">
      <div className="kpis">
        <Kpi label="Doelmatigheidsscore" value={fmt(score, n)} sub="Ruim boven de norm (de norm is in ontwikkeling)" />
        <Kpi label="Paraafjes/s" value={fmt(rates.pps.paraaf, n, true)} sub={`${rates.lumaMult > 1 ? `Dashboard-bonus ×${rates.lumaMult.toFixed(2)}` : 'Dashboard-bonus nog niet actief'}`} />
        <Kpi label="Dashboards" value={fmt(upg * Math.max(1, rates.mods.luma), n)} sub="1 per upgrade × LAMA-niveau" />
        <Kpi label="Tijd ingeklokt" value={fmtTime(s.stats.playTime)} sub={`Deze run: ${fmtTime(s.stats.runTime)}`} />
      </div>
      <h3>Paraafjes per seconde (logaritmisch, want anders past het niet)</h3>
      <Sparkline points={history} />
      <div className="luma-cols">
        <div>
          <h3>Bijdrage per functie</h3>
          {top.map(({ g, p }) => (
            <div key={g.id} className="hbar">
              <span className="hbar-label">{g.icon} {g.plural}</span>
              <span className="hbar-track">
                <span className="hbar-fill" style={{ width: `${(p / totalTop) * 100}%` }} />
              </span>
              <span className="hbar-val">{Math.round((p / totalTop) * 100)}%</span>
            </div>
          ))}
          {top.length === 0 && <p className="empty">Geen data.</p>}
        </div>
        <div>
          <h3>Vermenigvuldigers</h3>
          <table className="mults">
            <tbody>
              <tr><td>Algemeen</td><td>×{fmt(rates.mods.all, n, true)}</td></tr>
              <tr><td>LAMA-dashboards</td><td>×{rates.lumaMult.toFixed(2)}</td></tr>
              <tr><td>Overleg-bonus (op paraafjes)</td><td>×{fmt(rates.resMults.overleg, n, true)}</td></tr>
              <tr><td>Kamerbrief-bonus</td><td>×{fmt(rates.resMults.kamerbrief, n, true)}</td></tr>
              <tr><td>Archief-bonus</td><td>×{fmt(rates.resMults.archief, n, true)}</td></tr>
              <tr><td>Notulen-bonus (op overleg)</td><td>×{fmt(rates.resMults.notulen, n, true)}</td></tr>
              <tr><td>Licentieafdracht MegaSoft</td><td>−{Math.round(rates.cut * 100)}%</td></tr>
              <tr><td>Tijdelijke bonussen</td><td>×{fmt(rates.buffAll, n, true)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <h3>Totalen (sinds indiensttreding)</h3>
      <table className="mults">
        <tbody>
          {RES_IDS.filter((r) => s.resLife[r] > 0).map((r) => (
            <tr key={r}><td>{RES_META[r].icon} {RES_META[r].name}</td><td><Amount res={r} value={s.resLife[r]} s={s} /></td></tr>
          ))}
          <tr><td>Stempels gezet</td><td>{fmt(s.stats.clicks, n)}</td></tr>
          <tr><td>Stempels door Kanttekening-AI</td><td>{fmt(s.stats.kantlijnStamps, n)}</td></tr>
          <tr><td>Formulieren afgehandeld</td><td>{fmt(s.stats.forms, n)}</td></tr>
          <tr><td>Vacatures vervuld + aanbestedingen gegund</td><td>{fmt(s.stats.tendersDone, n)}</td></tr>
          <tr><td>Gebeurtenissen opgepakt</td><td>{fmt(s.stats.eventsClicked, n)}</td></tr>
          <tr><td>MegaSoft-storingen doorstaan</td><td>{fmt(s.stats.outagesSurvived, n)}</td></tr>
          <tr><td>Tickets bij MegaSoft (beantwoord: 0)</td><td>{fmt(s.stats.ticketsFiled, n)}</td></tr>
          <tr><td>Ambtsjubilea</td><td>{Object.keys(s.achievements).length} / {ACHIEVEMENTS.length}</td></tr>
        </tbody>
      </table>
    </Panel>
  );
}
