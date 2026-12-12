import { useState } from 'react';
import { FINALE_ID, TOOL_LINES, UPGRADES, UPGRADE_BY_ID } from '../data/upgrades';
import { Compliance } from './Tools';
import { upgradeAvailable, upgradeBlocked } from '../engine/actions';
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

export function Upgrades() {
  const { s } = useS();
  const [showOwned, setShowOwned] = useState(false);
  const shop = UPGRADES.filter((u) => SHOP_KINDS.includes(u.kind));
  const available = shop.filter((u) => upgradeAvailable(s, u));
  available.sort((a, b) => (a.cost.paraaf ?? 0) - (b.cost.paraaf ?? 0));
  const owned = shop.filter((u) => s.upgrades[u.id]);
  const finale = UPGRADES.find((u) => u.id === FINALE_ID)!;
  const finaleAvail = upgradeAvailable(s, finale);

  return (
    <Panel title="Innovaties" sub={<span>{owned.length} doorgevoerd · {available.length} beschikbaar</span>}>
      {finaleAvail && (
        <div className="finale-card">
          <div className="finale-title">📜 {finale.name}</div>
          <p>{finale.desc}</p>
          <p className="upg-flavor">{finale.flavor}</p>
          <UpgradeCard u={finale} />
        </div>
      )}
      {available.length === 0 && <p className="empty">Er liggen op dit moment geen innovatievoorstellen ter besluitvorming voor.</p>}
      <div className="upg-grid">
        {available.map((u) => (
          <UpgradeCard key={u.id} u={u} />
        ))}
      </div>
      {owned.length > 0 && (
        <div className="owned">
          <button className="link" onClick={() => setShowOwned(!showOwned)}>
            {showOwned ? '▾' : '▸'} Doorgevoerde innovaties ({owned.length})
          </button>
          {showOwned && (
            <ul className="owned-list">
              {owned.map((u) => (
                <li key={u.id} title={u.desc}>
                  ✓ {u.name} <small>— {u.desc}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}

/** Betaalbare innovaties, compact bovenaan Medewerkers: zodat je ze niet mist.
 *  Nieuwe tools (NotaBene & co.) staan altijd vooraan, ook als je ze nog niet kunt betalen. */
export function QuickUpgrades({ onMore }: { onMore: () => void }) {
  const { s, rates } = useS();
  const kinds = [...SHOP_KINDS, 'tool', 'autonomie'];
  const avail = UPGRADES.filter((u) => kinds.includes(u.kind) && upgradeAvailable(s, u) && !upgradeBlocked(s, u));
  const newTools = avail.filter((u) => u.kind === 'tool' && !u.requires?.length);
  const affordable = avail
    .filter((u) => !newTools.includes(u) && canAfford(s, upgradeCost(u, rates.mods)))
    .sort((a, b) => (a.cost.paraaf ?? 0) - (b.cost.paraaf ?? 0));
  const shown = [...newTools, ...affordable].slice(0, 3);
  const inCompliance = Object.keys(s.compliance);
  if (!shown.length && !inCompliance.length) return null;
  const total = newTools.length + affordable.length;
  return (
    <div className="quick-upg">
      <div className="quick-upg-head">
        <b>💡 Innovaties die je nu kunt doorvoeren</b>
        {total > shown.length && (
          <button className="link" onClick={onMore}>
            alle {total} bekijken →
          </button>
        )}
      </div>
      <div className="quick-upg-list">
        {shown.map((u) => {
          const cost = upgradeCost(u, rates.mods);
          const ok = canAfford(s, cost);
          const isNew = newTools.includes(u);
          const line = TOOL_LINES.find((t) => t.id === u.line);
          return (
            <button
              key={u.id}
              className={`quick-upg-item ${isNew ? 'new-tool' : ''}`}
              disabled={!ok}
              onClick={() => actions.buyUpgrade(u.id)}
              title={`${u.desc}${u.flavor ? `\n\n${u.flavor}` : ''}`}
            >
              {isNew && <span className="qu-new">🆕 Nieuwe tool</span>}
              <span className="qu-name">
                {line ? `${line.icon} ` : ''}
                {u.name}
              </span>
              <span className="qu-desc">{isNew && line ? `${line.tagline}. ` : ''}{u.desc}</span>
              <CostView cost={cost} s={s} />
            </button>
          );
        })}
      </div>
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
