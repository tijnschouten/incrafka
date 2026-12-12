import { ACHIEVEMENTS } from '../data/achievements';
import { GENERATORS } from '../data/generators';
import { PHASES, phaseFor } from '../data/phases';
import { phaseOpenedBy } from '../data/hierarchy';
import { CHALLENGE_BY_ID } from '../data/prestige';
import { FINALE_ID, TOOL_LINES, UPGRADES, UPGRADE_BY_ID } from '../data/upgrades';
import {
  applyStartBoost, buyGen, delegateHires, promote, setIncomePps, tickInbox, buyUpgrade, expireEvent, gain, reorganize, spawnEvent, startTender, upgradeAvailable, upgradeBlocked,
} from './actions';
import { canAfford, computeMods, costRes, floorsNeeded, promotionCost, computeRates, genCost, genVisible, reorgGain, upgradeCost, type Rates } from './formulas';
import { notify } from './state';
import type { GameState } from './types';
import { RES_IDS } from './types';

export interface TickOptions {
  offline?: boolean;
  rand?: () => number;
}

let slowAcc = 0;

/** Eén simulatiestap van dt seconden. Muteert de state. */
export function tick(s: GameState, dt: number, opts: TickOptions = {}): Rates {
  const rand = opts.rand ?? Math.random;
  s.stats.playTime += dt;
  // Het gebouw groeit vanzelf mee met het aantal mensen (alleen omhoog; leegstand mag).
  const fl = floorsNeeded(s);
  if (fl > s.floors) s.floors = fl;

  if (s.formatie > 0) {
    s.formatie = Math.max(0, s.formatie - dt);
    if (s.formatie === 0) {
      notify(s, 'Het nieuwe kabinet is beëdigd. Op naar een nieuwe periode vol paraafjes!', 'info');
      if (computeMods(s).startBoost) applyStartBoost(s);
    }
    return computeRates(s);
  }

  s.stats.runTime += dt;
  const mods = computeMods(s);
  const rates = computeRates(s, mods);

  setIncomePps(rates.pps);
  for (const r of RES_IDS) gain(s, r, rates.pps[r] * dt);
  if (mods.autoClick > 0) {
    gain(s, 'paraaf', mods.autoClick * rates.clickValue * dt);
    s.stats.kantlijnStamps += mods.autoClick * dt;
  }

  if (!opts.offline) tickInbox(s, dt, rates, rand);

  // Buffs
  if (s.buffs.length) {
    for (const b of s.buffs) b.left -= dt;
    s.buffs = s.buffs.filter((b) => b.left > 0);
  }

  // Aanbestedingen
  for (const id in s.tenderLeft) {
    s.tenderLeft[id] -= dt;
    if (s.tenderLeft[id] <= 0) {
      delete s.tenderLeft[id];
      s.tenderDone[id] = true;
      s.stats.tendersDone += 1;
      const g = GENERATORS.find((x) => x.id === id);
      if (!opts.offline && g)
        notify(s, g.fte > 0 ? `Vacature vervuld: je mag nu ${g.plural.toLowerCase()} aannemen. Ze beginnen maandag, na de introductiedag.` : `Aanbesteding gegund: ${g.plural}. Bezwaartermijn verstreken, niemand bezwaar.`, 'info');
    }
  }

  // Compliance-trajecten voor nieuwe tools
  for (const id in s.compliance) {
    s.compliance[id] -= dt;
    if (s.compliance[id] <= 0) {
      delete s.compliance[id];
      if (!opts.offline) notify(s, `${UPGRADE_BY_ID[id]?.name ?? 'Tool'} is door de compliance heen en staat aan. Er zijn 0 bevindingen (en 14 aandachtspunten).`, 'achievement');
    }
  }

  // Events
  if (!opts.offline) {
    if (s.event) {
      s.event.left -= dt;
      if (s.event.left <= 0) expireEvent(s, rates);
    } else {
      s.nextEventIn -= dt;
      if (s.nextEventIn <= 0) {
        spawnEvent(s, rates, rand);
        s.nextEventIn = (50 + rand() * 90) / mods.eventFreq;
      }
    }
  }

  // Fase
  const p = phaseFor(s);
  if (p > s.phase) {
    s.phase = p;
    if (p > s.maxPhase) s.maxPhase = p;
    const tools = TOOL_LINES.filter((t) => t.phase === p).map((t) => t.name);
    if (tools.length) notify(s, `Nieuwe tools beschikbaar: ${tools.join(' en ')}. Je vindt ze bovenaan bij Medewerkers (💡).`, 'info');
    notify(s, p < 5 ? `Mandaat verkregen! Nieuwe fase: ${PHASES[p - 1].name}. ${PHASES[p - 1].sub}` : `Nieuwe fase: ${PHASES[p - 1].name}. ${PHASES[p - 1].sub}`, 'info');
  }

  // Langzamere checks (~2× per seconde)
  slowAcc += dt;
  if (slowAcc >= 0.5 || opts.offline) {
    slowAcc = 0;
    slowChecks(s, rates);
  }
  return rates;
}

function slowChecks(s: GameState, rates: Rates) {
  const m = rates.mods;

  // Uitdaging voltooid?
  if (s.activeChallenge) {
    const c = CHALLENGE_BY_ID[s.activeChallenge];
    if (c && s.resRun.paraaf >= c.goal) {
      s.challengeDone[c.id] = true;
      s.activeChallenge = null;
      notify(s, `Bezuinigingsronde "${c.name}" geslaagd! Beloning: ${c.rewardDesc}`, 'achievement');
    }
  }

  // Automatische aanbestedingen
  if (m.tenderAuto) {
    for (const g of GENERATORS) if (g.tender > 0 && !s.tenderDone[g.id] && genVisible(s, g)) startTender(s, g.id, m);
  }

  // Automatisch innovaties kopen (goedkoopste eerst; finale nooit automatisch)
  if (m.autobuyUpgrades && s.settings.autobuyUpgrades) {
    for (const u of UPGRADES) {
      if (u.id === FINALE_ID) continue;
      if (!upgradeAvailable(s, u) || upgradeBlocked(s, u)) continue;
      if (canAfford(s, upgradeCost(u, m))) buyUpgrade(s, u.id, m);
    }
  }

  // Leidinggevenden nemen zelf aan zodra jij drie lagen hoger zit
  delegateHires(s, m, 0.5, rates.pps.paraaf);

  // Automatisch medewerkers: duurste eerst, max 10% van het budget per type
  if (m.autobuyGens && s.settings.autobuyGens) {
    for (let i = GENERATORS.length - 1; i >= 0; i--) {
      const g = GENERATORS[i];
      if (!genVisible(s, g) || (g.tender > 0 && !s.tenderDone[g.id])) continue;
      const owned = s.gens[g.id] ?? 0;
      let n = 0;
      const budget = s.res[costRes(g)] * 0.5;
      while (genCost(g, owned, n + 1, m) <= budget && n < 1000) n++;
      if (n > 0) buyGen(s, g.id, m, n);
    }
  }

  // Automatisch verdiepingen bijbouwen als de bureaus (bijna) vol zitten
  // Automatisch doorgroeien (hoort bij de automatische personeelsplanning)
  if (m.autobuyGens && s.settings.autobuyGens) {
    let guard = 0;
    // Nooit automatisch door een fase-poort: het mandaat voor een nieuwe fase kies je zelf.
    while (!phaseOpenedBy(s.rank + 1) && (promotionCost(s, m) ?? Infinity) <= s.res.paraaf * 0.5 && guard++ < 20) promote(s, m);
  }

  // Automatisch reorganiseren
  if (m.autoReorg && s.settings.autoReorg && !s.activeChallenge && reorgGain(s, m) >= s.settings.autoReorgAt) {
    reorganize(s);
  }

  // Ambtsjubilea
  for (const a of ACHIEVEMENTS) {
    if (!s.achievements[a.id] && a.check(s)) {
      // Geen melding: de teller op het Jubilea-tabblad is genoeg (anders wordt het een spamfestijn)
      s.achievements[a.id] = Date.now();
    }
  }
}

/** Offline-voortgang na het herladen. Retourneert de gesimuleerde seconden. */
export function applyOffline(s: GameState, seconds: number): number {
  const m = computeMods(s);
  const capped = Math.min(seconds, m.offlineHours * 3600);
  if (capped < 10) return 0;
  const steps = Math.min(600, Math.ceil(capped / 5));
  const dt = capped / steps;
  for (let i = 0; i < steps; i++) tick(s, dt, { offline: true });
  return capped;
}
