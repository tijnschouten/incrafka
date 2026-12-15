import { AREAS } from '../data/phases';
import { COSMOS, COSMOS_X, cosmosDone, finaleDone } from '../data/prestige';
import { TOOL_LINES, UPGRADES } from '../data/upgrades';
import { upgradeAvailable, upgradeBlocked } from '../engine/actions';
import { canAfford, complianceTime, upgradeCost } from '../engine/formulas';
import { fmt, fmtTime } from '../engine/format';
import { actions } from '../store';
import { Bar, CostView, Panel, useS } from './common';
import { bestChoice } from './best';

const STEPS = ['DPIA opstellen', 'BIO-toets', 'Toets door de CIO-office', 'Archiefwet-check', 'Toegankelijkheidsaudit', 'Go/no-go-overleg', 'Go/no-go-overleg over het go/no-go-overleg'];

/** Het (automatische) compliance-traject van een nieuwe tool. */
export function Compliance({ id }: { id: string }) {
  const { s, rates } = useS();
  const total = complianceTime(rates.mods);
  const left = s.compliance[id] ?? 0;
  const done = Math.min(1, Math.max(0, 1 - left / total));
  const step = STEPS[Math.min(STEPS.length - 1, Math.floor(done * STEPS.length))];
  return (
    <div className="compliance">
      <div className="compliance-label">🛡️ Compliance-traject: {step}…</div>
      <Bar value={done} max={1} label={`nog ${fmtTime(left)} · gaat vanzelf`} />
    </div>
  );
}

function Line({ line }: { line: string }) {
  const { s, rates } = useS();
  const tiers = UPGRADES.filter((u) => u.line === line);
  const bc = bestChoice(s, rates);
  const best = bc?.kind === 'career' ? bc.upg.id : bc?.kind === 'pick' && bc.pick.kind === 'upg' ? bc.pick.id : null;
  return (
    <ol className="tiers">
      {tiers.map((u, i) => {
        const owned = !!s.upgrades[u.id];
        const avail = upgradeAvailable(s, u);
        const prevOwned = i === 0 || !!s.upgrades[tiers[i - 1].id];
        if (!owned && !prevOwned) {
          return (
            <li key={u.id} className="tier hidden">
              <span className="tier-n">{i + 1}</span> <i>Nog in de backlog…</i>
            </li>
          );
        }
        const cost = upgradeCost(u, rates.mods);
        const blocked = upgradeBlocked(s, u);
        const afford = avail && canAfford(s, cost) && !blocked;
        return (
          <li key={u.id} data-upg={u.id} className={`tier ${owned ? 'owned' : avail ? 'avail' : 'locked'} ${best === u.id ? 'best' : ''}`}>
            {best === u.id && <div className="best-badge">⭐ Beste keuze</div>}
            <span className="tier-n">{owned ? '✓' : i + 1}</span>
            <div className="tier-main">
              <b>{u.name}</b>
              <div className="tier-desc">{u.desc}</div>
              {u.flavor && <div className="upg-flavor">{u.flavor}</div>}
            </div>
            {owned && s.compliance[u.id] > 0 && <Compliance id={u.id} />}
            {!owned && (
              <button className="btn buy" disabled={!afford} onClick={() => actions.buyUpgrade(u.id)} title={blocked ?? undefined}>
                {avail ? (i === 0 ? 'In gebruik nemen' : 'Uitrollen') : 'Nog niet beschikbaar'}
                <CostView cost={cost} s={s} />
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function Tools() {
  const { s } = useS();
  return (
    <Panel title="Informatievoorziening" sub="Onze eigen tools. Zelf gebouwd, zelf beheerd, zelf geprezen.">
      <div className="tools">
        {TOOL_LINES.map((t) => {
          const unlocked = s.phase >= t.phase;
          const level = UPGRADES.filter((u) => u.line === t.id && s.upgrades[u.id]).length;
          return (
            <div key={t.id} className={`tool ${unlocked ? '' : 'locked'}`}>
              <div className="tool-head">
                <span className="tool-icon">{t.icon}</span>
                <div>
                  <div className="tool-name">{t.name}</div>
                  <div className="tool-tag">{t.tagline}</div>
                </div>
                <span className="tool-level">{level}/5</span>
              </div>
              {unlocked ? <Line line={t.id} /> : <p className="empty">Beschikbaar vanaf fase {t.phase}. Het projectplan is in de maak.</p>}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export function Autonomie() {
  const { rates } = useS();
  return (
    <Panel title="Digitale Autonomie" sub="Stap voor stap minder afhankelijk van MegaSoft Kantoor 365™ (de Cloud van Elders).">
      <div className="autonomy-intro">
        <div className="dep-big">
          <div className="dep-big-val">{rates.dep}%</div>
          <div>afhankelijk</div>
        </div>
        <div>
          <p>
            MegaSoft houdt <b>{Math.round(rates.cut * 100)}%</b> van al je productie in als licentieafdracht
            {rates.mods.noCut && ' (niet meer: je host alles zelf!)'}.{rates.dep > 40 && !rates.mods.noOutage && ' Ook kunnen er storingen optreden in verre datacenters.'}
          </p>
          <p className="upg-flavor">Iedere stap richting soevereiniteit maakt het ministerie sterker. En een stuk Hollandser.</p>
          <Bar value={100 - rates.dep} max={100} label={`${100 - rates.dep}% autonoom`} kind="good" />
        </div>
      </div>
      <Line line="autonomie" />
    </Panel>
  );
}

export function ArchiveProgress() {
  const { s } = useS();
  const n = s.settings.notation;
  if (s.phase < 4) return null;
  const next = AREAS.find((a) => s.resRun.archief < a.km2);
  const done = AREAS.filter((a) => s.resRun.archief >= a.km2);
  const pct = next ? Math.min(100, (s.resRun.archief / next.km2) * 100) : 100;
  return (
    <div className="archive-progress">
      <h3>🌊 Archiefdelta</h3>
      {next ? (
        <>
          {done.length > 0 && <div className="area-done">Volledig gearchiveerd: {done.map((a) => a.name).join(', ')}</div>}
          <div className="area">
            <span>{next.name}</span>
            <Bar value={s.resRun.archief} max={next.km2} label={`${pct < 0.01 ? '<0,01' : fmt(pct, n, true)}% bedekt met dossiers`} kind="water" />
          </div>
        </>
      ) : (
        // Het hele zonnestelsel is vol: geen balk die op 100% blijft staan, maar gewoon het resultaat.
        <div className="area-done">
          ✓ Het hele zonnestelsel is gearchiveerd, van Nederland tot de laatste maan van Neptunus.
          {!finaleDone(s) && <span className="area-next"> Verder de ruimte in kan na Het Ultieme Formulier.</span>}
        </div>
      )}
      <CosmosProgress />
    </div>
  );
}

/** Na het Ultieme Formulier: verder archiveren, opgeteld over alle rondes. */
function CosmosProgress() {
  const { s } = useS();
  const n = s.settings.notation;
  if (!finaleDone(s)) return null;
  const k = cosmosDone(s);
  if (k >= COSMOS.length)
    return (
      <div className="area cosmos-done">
        🌌 Alles is gearchiveerd. Ook deze balk.
        <small className="hint">
          Het archief groeit gewoon door: {fmt(s.resLife.archief, n)} km² in totaal (archief ×{fmt(Math.pow(COSMOS_X, k), n, true)}). Waar het staat, wordt nog uitgezocht.
        </small>
      </div>
    );
  const next = COSMOS[k];
  const pct = Math.min(100, (s.resLife.archief / next.km2) * 100);
  return (
    <div className="area cosmos">
      <span>
        {next.name} <small>· alle rondes samen</small>
      </span>
      <Bar value={s.resLife.archief} max={next.km2} label={`${pct < 0.01 ? '<0,01' : fmt(pct, n, true)}% gearchiveerd`} kind="water" />
      <small className="hint">
        Vol = nieuw archiefdepot: archief ×{COSMOS_X}
        {k > 0 && <> (nu ×{fmt(Math.pow(COSMOS_X, k), n, true)})</>}
      </small>
    </div>
  );
}
