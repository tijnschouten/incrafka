import { useEffect, useState, type ReactNode } from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { GENERATORS } from '../data/generators';
import { RANKS } from '../data/hierarchy';
import { REORG_MIN } from '../data/prestige';
import { UPGRADE_BY_ID } from '../data/upgrades';
import { fmt, fmtAreaShort, fmtShort, fmtTime } from '../engine/format';
import { promotionCost, promotionPps, reorgAdvice } from '../engine/formulas';
import { RES_IDS, type GameState, type Notation, type ResId } from '../engine/types';
import { useGame, type HistoryPoint } from '../store';
import { Amount, Panel, RES_META, useS } from './common';

// ── Hoe ver is het dashboard? Elke LAMA-upgrade voegt een onderdeel toe. ──────────
const TIERS = ['t_luma_0', 't_luma_1', 't_luma_2', 't_luma_3', 't_luma_4'];
const TIER_ADDS = [
  '',
  'trends, markeringen in de grafiek en de bijdrage per functie',
  'prognoses en alle vermenigvuldigers',
  'live grafieken van overleg, notulen, Kamerbrieven en archief',
  'statistieken over het dashboard zelf',
];
function lumaTier(s: GameState): number {
  let t = 0;
  TIERS.forEach((id, i) => {
    if (s.upgrades[id] && !(s.compliance?.[id] > 0)) t = Math.max(t, i);
  });
  return t;
}

// ── Grafiek: logaritmische y-as met nette machten van tien, tijd op de x-as, aanwijzen voor de waarde. ──
interface Marker {
  i: number;
  icon: string;
  label: string;
}

/** As-labels zijn machten van tien: "1,00 trln" wordt "1 trln". */
const tickLabel = (s: string) => s.replace(/,0+(?=\D|$)/, '');

function markersOf(points: HistoryPoint[]): Marker[] {
  const out: Marker[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (b.kab > a.kab) out.push({ i, icon: '🏛️', label: 'Kabinetswissel' });
    else if (b.reorgs > a.reorgs) out.push({ i, icon: '🔄', label: 'Reorganisatie' });
    else if (b.phase > a.phase) out.push({ i, icon: '🚪', label: `Fase ${b.phase}` });
    else if (b.rank > a.rank) out.push({ i, icon: '📈', label: `Doorgegroeid: ${RANKS[b.rank]?.name ?? ''}` });
  }
  return out;
}

function LogChart({
  points,
  value,
  fmtVal,
  height = 160,
  markers = [],
  label,
}: {
  points: HistoryPoint[];
  value: (p: HistoryPoint) => number;
  fmtVal: (x: number) => string;
  height?: number;
  markers?: Marker[];
  label: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return <div className="spark-empty">Nog onvoldoende data. Er wordt data verzameld over het verzamelen van data.</div>;
  const n = points.length;
  const ys = points.map((p) => Math.log10(Math.max(value(p), 1e-3)));
  let lo = Math.floor(Math.min(...ys));
  let hi = Math.ceil(Math.max(...ys));
  if (hi - lo < 1) hi = lo + 1;
  // Hooguit vijf lijnen: bij grote sprongen per 2, 3, … machten van tien.
  const step = Math.max(1, Math.ceil((hi - lo) / 4));
  lo = Math.floor(lo / step) * step;
  hi = lo + Math.ceil((hi - lo) / step) * step;
  const ticks: number[] = [];
  for (let k = lo; k <= hi; k += step) ticks.push(k);
  const W = 600;
  const H = 100;
  const px = (i: number) => (i / (n - 1)) * W;
  const py = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const d = ys.map((y, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(y).toFixed(2)}`).join(' ');
  const span = points[n - 1].t - points[0].t;
  const h = hover === null ? null : Math.min(n - 1, Math.max(0, hover));
  const ago = (i: number) => points[n - 1].t - points[i].t;
  const mAt = h === null ? undefined : markers.find((m) => Math.abs(m.i - h) <= 1);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover(Math.round(((e.clientX - r.left) / r.width) * (n - 1)));
  };

  return (
    <div className="chart" style={{ height }} role="img" aria-label={`${label} (logaritmisch), nu ${fmtVal(value(points[n - 1]))}`}>
      <div className="chart-y" aria-hidden>
        <div className="chart-in">
          {ticks.map((k) => (
            <span key={k} style={{ top: `${(1 - (k - lo) / (hi - lo)) * 100}%` }}>
              {tickLabel(fmtVal(10 ** k))}
            </span>
          ))}
        </div>
      </div>
      <div className="chart-plot" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        <div className="chart-in">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            {ticks.map((k) => (
              <line key={k} x1={0} x2={W} y1={py(k)} y2={py(k)} className="chart-grid" />
            ))}
            {markers.map((m) => (
              <line key={`m${m.i}`} x1={px(m.i)} x2={px(m.i)} y1={0} y2={H} className="chart-marker" />
            ))}
            <path d={`${d} L${W},${H} L0,${H} Z`} className="spark-area" />
            <path d={d} className="spark-line" />
            {h !== null && <line x1={px(h)} x2={px(h)} y1={0} y2={H} className="chart-cross" />}
          </svg>
          {markers.map((m) => (
            <span key={`i${m.i}`} className="chart-flag" style={{ left: `${(m.i / (n - 1)) * 100}%` }} title={m.label}>
              {m.icon}
            </span>
          ))}
          {h !== null && (
            <>
              <span className="chart-dot" style={{ left: `${(h / (n - 1)) * 100}%`, top: `${(py(ys[h]) / H) * 100}%` }} />
              <span className={`chart-tip ${h > n / 2 ? 'left' : ''}`} style={{ left: `${(h / (n - 1)) * 100}%` }}>
                <b>{fmtVal(value(points[h]))}</b>
                <small>{ago(h) < 3 ? 'nu' : `${fmtTime(ago(h))} geleden`}</small>
                {mAt && (
                  <small>
                    {mAt.icon} {mAt.label}
                  </small>
                )}
              </span>
            </>
          )}
        </div>
      </div>
      <div className="chart-x" aria-hidden>
        <span>−{fmtTime(span)}</span>
        <span>nu</span>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

/** Groei per minuut uit de geschiedenis (punten liggen 5 seconden uit elkaar). */
function perMinute(history: HistoryPoint[], v: (p: HistoryPoint) => number): number | null {
  if (history.length < 3) return null;
  const last = history[history.length - 1];
  const prev = history[Math.max(0, history.length - 13)];
  const dt = last.t - prev.t;
  if (dt <= 0 || v(prev) <= 0) return null;
  return (Math.pow(v(last) / v(prev), 60 / dt) - 1) * 100;
}

function Trend({ pct }: { pct: number | null }) {
  if (pct === null || !Number.isFinite(pct)) return <>Trend: data wordt verzameld</>;
  const up = pct >= 0;
  const txt = Math.abs(pct) >= 1000 ? `×${fmt(1 + pct / 100, 'nl', true)}` : `${up ? '+' : ''}${Math.round(pct)}%`;
  return (
    <span className={`kpi-trend ${up ? 'up' : 'down'}`}>
      {up ? '▲' : '▼'} {txt} per minuut
    </span>
  );
}

const RES_CHARTS: ResId[] = ['overleg', 'notulen', 'kamerbrief', 'archief'];
const fmtRes = (r: ResId, x: number, n: Notation) => (r === 'archief' ? `${fmtAreaShort(x, n)}/s` : `${fmtShort(x, n, true)}/s`);

// Het dashboard dat zichzelf bekijkt: telt hoe lang het bekeken wordt (door jou, en door zichzelf).
let watchedSeconds = 0;

export function Luma() {
  const { s, rates } = useS();
  const history = useGame((x) => x.history);
  const n = s.settings.notation;
  const tier = lumaTier(s);
  const upg = Object.keys(s.upgrades).length;
  const [watched, setWatched] = useState(watchedSeconds);
  useEffect(() => {
    if (tier < 4) return;
    const id = setInterval(() => setWatched((watchedSeconds += 1)), 1000);
    return () => clearInterval(id);
  }, [tier]);

  // Doelmatigheidsscore: een volstrekt objectieve, datagedreven maat voor ambtelijke excellentie.
  const score = Math.round(
    Math.log10(1 + s.resLife.paraaf) * 100 + s.stats.forms * 0.5 + upg * 10 + Object.keys(s.achievements).length * 25 + s.reorgs * 50 + (100 - rates.dep) * 5,
  );
  const top = GENERATORS.filter((g) => (s.gens[g.id] ?? 0) > 0 && g.produces === 'paraaf')
    .map((g) => ({ g, p: rates.genProd[g.id] ?? 0 }))
    .sort((a, b) => b.p - a.p)
    .slice(0, 5);
  const totalTop = top.reduce((a, x) => a + x.p, 0) || 1;
  const pps = rates.pps.paraaf + rates.mods.autoClick * rates.clickValue;
  const next = TIERS[tier + 1] ? UPGRADE_BY_ID[TIERS[tier + 1]] : null;

  // Prognoses
  const nextRank = RANKS[s.rank + 1];
  const pCost = promotionCost(s, rates.mods);
  const pReq = promotionPps(s, rates.mods) ?? 0;
  const adv = reorgAdvice(s, rates);
  const toReorg = s.resRun.paraaf < REORG_MIN ? (REORG_MIN - s.resRun.paraaf) / Math.max(1e-9, pps) : adv.toNext;

  return (
    <Panel title="LAMA-dashboard" sub="Datagedreven inzicht in onze maatschappelijke meerwaarde. Ververst live.">
      <div className="kpis">
        <Kpi label="Doelmatigheidsscore" value={fmt(score, n)} sub="Ruim boven de norm (de norm is in ontwikkeling)" />
        <Kpi
          label="Paraafjes/s"
          value={fmt(rates.pps.paraaf, n, true)}
          sub={tier >= 1 ? <Trend pct={perMinute(history, (p) => p.pps)} /> : rates.lumaMult > 1 ? `Dashboard-bonus ×${rates.lumaMult.toFixed(2)}` : 'Dashboard-bonus nog niet actief'}
        />
        <Kpi label="Dashboards" value={fmt(upg * Math.max(1, rates.mods.luma), n)} sub={`1 per upgrade × LAMA-niveau · bonus ×${rates.lumaMult.toFixed(2)}`} />
        <Kpi label="Tijd ingeklokt" value={fmtTime(s.stats.playTime)} sub={`Deze ronde: ${fmtTime(s.stats.runTime)}`} />
      </div>

      <h3>Paraafjes per seconde (logaritmisch, want anders past het niet)</h3>
      <LogChart points={history} value={(p) => p.pps} fmtVal={(x) => fmtShort(x, n, true)} markers={tier >= 1 ? markersOf(history) : []} label="Paraafjes per seconde" />
      {next && (
        <p className="luma-next">
          🔒 Meer in dit dashboard met <b>{next.name}</b>: {TIER_ADDS[tier + 1]}. <span className="muted">📍 Innovaties › Informatievoorziening › LAMA</span>
        </p>
      )}

      {tier >= 3 && (
        <>
          <h3>Realtime: de rest van het ministerie</h3>
          <div className="luma-multi">
            {RES_CHARTS.filter((r) => history.some((p) => (p.res?.[r] ?? 0) > 0)).map((r) => (
              <div key={r} className="luma-mini">
                <div className="luma-mini-head">
                  <span>
                    {RES_META[r].icon} {RES_META[r].name}
                  </span>
                  <b>{fmtRes(r, rates.pps[r], n)}</b>
                </div>
                <LogChart
                  points={history}
                  value={(p) => p.res?.[r] ?? 0}
                  fmtVal={(x) => (r === 'archief' ? fmtAreaShort(x, n) : fmtShort(x, n, true))}
                  height={90}
                  label={`${RES_META[r].name} per seconde`}
                />
              </div>
            ))}
          </div>
        </>
      )}

      {tier >= 1 && (
        <div className="luma-cols">
          <div>
            <h3>Bijdrage per functie</h3>
            {top.map(({ g, p }) => (
              <div key={g.id} className="hbar">
                <span className="hbar-label">
                  {g.icon} {g.plural}
                </span>
                <span className="hbar-track">
                  <span className="hbar-fill" style={{ width: `${(p / totalTop) * 100}%` }} />
                </span>
                <span className="hbar-val">{Math.round((p / totalTop) * 100)}%</span>
              </div>
            ))}
            {top.length === 0 && <p className="empty">Geen data.</p>}
          </div>
          {tier >= 2 && (
            <div>
              <h3>Prognoses</h3>
              <table className="mults">
                <tbody>
                  <tr>
                    <td>Volgende functie{nextRank ? `: ${nextRank.name}` : ''}</td>
                    <td>
                      {!nextRank || pCost === null
                        ? 'hoger kan niet'
                        : pps < pReq
                          ? `eerst ${fmtShort(pReq, n)}/s`
                          : s.res.paraaf >= pCost
                            ? 'nu mogelijk'
                            : `over ~${fmtTime((pCost - s.res.paraaf) / Math.max(1e-9, pps))}`}
                    </td>
                  </tr>
                  <tr>
                    <td>Volgende schaalverhoging</td>
                    <td>{Number.isFinite(toReorg) ? (toReorg < 1 ? 'nu' : `over ~${fmtTime(toReorg)}`) : 'onbekend'}</td>
                  </tr>
                  <tr>
                    <td>Betrouwbaarheid prognose</td>
                    <td>hoog (bron: deze prognose)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tier >= 2 && (
        <>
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
        </>
      )}

      {tier >= 4 && (
        <>
          <h3>Dashboard-analytics (van dit dashboard, door dit dashboard)</h3>
          <div className="kpis small">
            <Kpi label="Kijktijd" value={fmtTime(watched)} sub="Waarvan door het dashboard zelf: 100%" />
            <Kpi label="Unieke bezoekers" value="1" sub="Het dashboard (jij telt als gast)" />
            <Kpi label="Bouncepercentage" value="0%" sub="Het kan nergens anders heen" />
          </div>
        </>
      )}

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
