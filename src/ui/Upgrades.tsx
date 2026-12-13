import { useState } from 'react';
import { FINALE_ID, INNOVATION_BRANCHES, TOOL_LINES, UPGRADES, UPGRADE_BY_ID } from '../data/upgrades';
import { RANKS } from '../data/hierarchy';
import { cachedOptions } from '../engine/advice';
import { bestChoice } from './best';
import { Compliance } from './Tools';
import { upgradeAvailable, upgradeBlocked, upgradeState, type UpgradeState } from '../engine/actions';
import { canAfford, upgradeCost } from '../engine/formulas';
import type { GameState, UpgradeDef } from '../engine/types';
import type { Mods } from '../engine/formulas';
import { actions } from '../store';
import { CostView, Panel, useS } from './common';

const KIND_LABEL: Record<string, string> = { innovatie: 'Innovatie', klik: 'Loket', generator: 'Beleidsdocument', post: 'Postkamer' };

/** Welke soorten in de Innovaties-winkel staan. */
export const SHOP_KINDS = ['innovatie', 'klik', 'generator', 'post'];

export function UpgradeCard({ u }: { u: UpgradeDef }) {
  const { s, rates } = useS();
  const cost = upgradeCost(u, rates.mods);
  const blocked = upgradeBlocked(s, u);
  const afford = canAfford(s, cost) && !blocked;
  return (
    <button className={`upg kind-${u.kind} ${afford ? 'afford' : ''}`} disabled={!afford} onClick={() => actions.buyUpgrade(u.id)} title={blocked ?? u.flavor}>
      <div className="upg-kind">{KIND_LABEL[u.kind] ?? u.kind}</div>
      <div className="upg-name">{u.name}</div>
      <div className="upg-desc">{u.desc}</div>
      {u.flavor && <div className="upg-flavor">{u.flavor}</div>}
      <CostView cost={cost} s={s} />
    </button>
  );
}

/** Naam van een (eventueel tool-)innovatie, met icoon als het een tool is. */
function reqName(id: string): string {
  const u = UPGRADE_BY_ID[id];
  if (!u) return id;
  const line = TOOL_LINES.find((t) => t.id === u.line);
  return line ? `${line.icon} ${u.name}` : u.name;
}

/** Diepte binnen de eigen tak: zo staan stappen netjes van links naar rechts. */
const DEPTH: Record<string, number> = {};
function depth(u: UpgradeDef): number {
  if (DEPTH[u.id] !== undefined) return DEPTH[u.id];
  const inBranch = (u.requires ?? []).map((r) => UPGRADE_BY_ID[r]).filter((p) => p && p.branch === u.branch);
  return (DEPTH[u.id] = inBranch.length ? 1 + Math.max(...inBranch.map(depth)) : 0);
}

/** Hoeveel nog onbekende innovaties deze stap (mede) opent. */
function opens(s: GameState, u: UpgradeDef): number {
  return UPGRADES.filter((c) => c.requires?.includes(u.id) && upgradeState(s, c) === 'hidden').length;
}

function TreeNode({ u, st }: { u: UpgradeDef; st: UpgradeState }) {
  const { s, rates } = useS();
  if (st === 'owned')
    return (
      <div className="tn owned" title={`${u.desc}${u.flavor ? `\n\n${u.flavor}` : ''}`}>
        ✓ {u.name}
      </div>
    );
  if (st === 'teaser') {
    const missing = (u.requires ?? []).filter((r) => !s.upgrades[r]);
    const known = missing.filter((r) => upgradeState(s, UPGRADE_BY_ID[r]) !== 'hidden' || UPGRADE_BY_ID[r]?.kind === 'tool');
    return (
      <div className="tn teaser">
        <div className="tn-name">❓ Nog onbekende innovatie</div>
        <div className="tn-req">
          Vereist ook: {known.length ? known.map(reqName).join(' + ') : 'iets wat je nog niet hebt ontdekt'}
          {known.length < missing.length && known.length > 0 && ' + nog iets onbekends'}
        </div>
      </div>
    );
  }
  const cost = upgradeCost(u, rates.mods);
  const blocked = upgradeBlocked(s, u);
  const afford = st === 'available' && canAfford(s, cost) && !blocked;
  const cross = (u.requires ?? []).filter((r) => UPGRADE_BY_ID[r]?.branch !== u.branch);
  const n = opens(s, u);
  const opt = st === 'available' ? cachedOptions(s, rates).find((o) => o.kind === 'upg' && o.id === u.id) : undefined;
  const bc = bestChoice(s, rates);
  const isBest = !!opt && bc?.kind === 'pick' && bc.pick.kind === 'upg' && bc.pick.id === u.id;
  const pct = opt ? (opt.gainPct >= 10 ? Math.round(opt.gainPct) : opt.gainPct.toFixed(1)) : null;
  return (
    <button data-upg={u.id} className={`tn card ${st} ${afford ? 'afford' : ''} ${isBest ? 'best' : ''}`} disabled={!afford} onClick={() => actions.buyUpgrade(u.id)} title={blocked ?? u.flavor}>
      {isBest && <div className="best-badge">⭐ Beste keuze</div>}
      <div className="tn-name">{u.name}</div>
      <div className="tn-desc">{u.desc}</div>
      {cross.length > 0 && <div className="tn-req">via {cross.map(reqName).join(' + ')}</div>}
      {st === 'locked' && <div className="tn-lock">🔒 {u.lockText ?? `Vereist functie: ${RANKS[u.rank ?? 0].name}`}</div>}
      {pct !== null ? (
        <div className="tn-gain" title="Zoveel stijgt je inkomen (incl. wat het opent of de collega's die in nieuwe ruimte passen)">📈 +{String(pct).replace('.', ',')}% inkomen</div>
      ) : (
        st === 'available' && <div className="tn-gain placeholder" aria-hidden>&nbsp;</div>
      )}
      {n > 0 && <div className="tn-opens">🔍 opent {n === 1 ? 'een nieuwe innovatie' : `${n} nieuwe innovaties`}</div>}
      <CostView cost={cost} s={s} />
    </button>
  );
}

/** Doorgevoerde stappen klappen samen tot één regel, zodat de keuzes van nu vooraan staan. */
function BranchNodes({ id, nodes }: { id: string; nodes: { u: UpgradeDef; st: UpgradeState }[] }) {
  const [open, setOpen] = useState(false);
  const owned = nodes.filter((x) => x.st === 'owned');
  const rest = nodes.filter((x) => x.st !== 'owned');
  const fold = owned.length > 2 && !open;
  return (
    <div className="tb-nodes" data-branch={id}>
      {fold ? (
        <button className="tn owned fold" onClick={() => setOpen(true)} title={owned.map((x) => x.u.name).join('\n')}>
          ✓ {owned.length} doorgevoerd ▸
        </button>
      ) : (
        owned.map(({ u, st }) => <TreeNode key={u.id} u={u} st={st} />)
      )}
      {open && owned.length > 2 && (
        <button className="link" onClick={() => setOpen(false)}>
          inklappen
        </button>
      )}
      {rest.map(({ u, st }) => (
        <TreeNode key={u.id} u={u} st={st} />
      ))}
    </div>
  );
}

export function Upgrades() {
  const { s } = useS();
  const finale = UPGRADES.find((u) => u.id === FINALE_ID)!;
  const finaleAvail = upgradeAvailable(s, finale);
  const branches = INNOVATION_BRANCHES.map((b) => {
    const nodes = UPGRADES.filter((u) => u.branch === b.id)
      .map((u) => ({ u, st: upgradeState(s, u) }))
      .filter((x) => x.st !== 'hidden')
      .sort((a, c) => depth(a.u) - depth(c.u) || (a.u.cost.paraaf ?? 0) - (c.u.cost.paraaf ?? 0));
    return { b, nodes, total: UPGRADES.filter((u) => u.branch === b.id).length };
  });
  const ownedTotal = branches.reduce((a, x) => a + x.nodes.filter((y) => y.st === 'owned').length, 0);
  const shown = branches.filter((x) => x.nodes.length);
  const hiddenBranches = branches.length - shown.length;

  return (
    <Panel title="Innovatieboom" sub={<span>{ownedTotal} doorgevoerd</span>}>
      {finaleAvail && (
        <div className="finale-card">
          <div className="finale-title">📜 {finale.name}</div>
          <p>{finale.desc}</p>
          <p className="upg-flavor">{finale.flavor}</p>
          <UpgradeCard u={finale} />
        </div>
      )}
      <p className="hint">
        Elke innovatie bouwt voort op eerdere innovaties, soms uit een andere tak. Wat erna komt zie je pas als je de stap ervoor hebt
        doorgevoerd. Kies dus met beleid.
      </p>
      {shown.map(({ b, nodes, total }) => (
        <section key={b.id} className="tree-branch">
          <h3 className="tb-head">
            {b.icon} {b.name} <small>· {b.desc} · {nodes.filter((x) => x.st === 'owned').length}/{total}</small>
          </h3>
          <BranchNodes id={b.id} nodes={nodes} />
        </section>
      ))}
      {hiddenBranches > 0 && <p className="empty">🌫️ Nog {hiddenBranches} {hiddenBranches === 1 ? 'tak' : 'takken'} buiten beeld. Groei door om ze te ontdekken.</p>}
    </Panel>
  );
}

/** Rustige hint bovenaan Medewerkers: er is iets te doen in de Innovatieboom (geen koopknoppen hier). */
export function UpgradeHint({ onOpen, onTools }: { onOpen: () => void; onTools: () => void }) {
  const { s, rates } = useS();
  const count = affordableCount(s, rates.mods, SHOP_KINDS);
  const newTools = UPGRADES.filter((u) => u.kind === 'tool' && !u.requires?.length && upgradeAvailable(s, u));
  const inCompliance = Object.keys(s.compliance);
  if (!count && !newTools.length && !inCompliance.length) return null;
  return (
    <div className="upg-hint">
      {newTools.length > 0 && (
        <button className="link" onClick={onTools}>
          🆕 Nieuwe tool beschikbaar: {newTools.map((u) => reqName(u.id)).join(', ')} →
        </button>
      )}
      {count > 0 && (
        <button className="link" onClick={onOpen}>
          💡 {count === 1 ? 'Eén innovatie' : `${count} innovaties`} klaar om door te voeren in de Innovatieboom →
        </button>
      )}
      {inCompliance.map((id) => (
        <div key={id} className="qu-compliance">
          <b>{UPGRADE_BY_ID[id]?.name}</b>
          <Compliance id={id} />
        </div>
      ))}
    </div>
  );
}

/** Aantal betaalbare innovaties (voor het tellertje op het tabblad). */
export function affordableCount(s: GameState, m: Mods, kinds: string[]): number {
  let n = 0;
  for (const u of UPGRADES) if (kinds.includes(u.kind) && upgradeAvailable(s, u) && !upgradeBlocked(s, u) && canAfford(s, upgradeCost(u, m))) n++;
  return n;
}
