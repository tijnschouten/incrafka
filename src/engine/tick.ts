import { ACHIEVEMENTS } from '../data/achievements';
import { GENERATORS } from '../data/generators';
import { PHASES, phaseFor } from '../data/phases';
import { CHALLENGE_BY_ID } from '../data/prestige';
import { TOOL_LINES, UPGRADE_BY_ID } from '../data/upgrades';
import {
  applyStartBoost, canBuyGen, delegateHires, setIncomePps, tickInbox, expireEvent, gain, reorganize, spawnEvent, startTender,
} from './actions';
import { computeMods, costRes, floorsNeeded, computeRates, genCost, genVisible, hireRoom, maxAffordable, reorgAdvice, reorgGain, type Mods, type Rates } from './formulas';
import { notify } from './state';
import type { GameState } from './types';
import { RES_IDS } from './types';

export interface TickOptions {
  offline?: boolean;
  rand?: () => number;
}

let slowAcc = 0;
/** Budget van het Tandwiel, als deel van je productie (extra, gaat niet van jouw paraafjes af). */
export const VLIEGWIEL_SHARE = 0.25;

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
    const elapsed = slowAcc;
    slowAcc = 0;
    slowChecks(s, rates, elapsed);
  }
  return rates;
}

function slowChecks(s: GameState, rates: Rates, elapsed = 0.5) {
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

  // Leidinggevenden nemen zelf aan zodra jij drie lagen hoger zit
  delegateHires(s, m, 0.5, rates.pps.paraaf);

  // Tandwiel werft zelf medewerkers, van een eigen budget (extra, gratis): jouw paraafjes blijven van jou.
  // Innovaties en promoties gaan nooit automatisch: dat zijn jouw keuzes.
  if (m.autobuyGens && s.settings.autobuyGens && s.formatie <= 0) vliegwielHires(s, m, rates, elapsed);
  else s.autoBudget = 0;

  // Automatisch reorganiseren
  // Alleen als het ook echt de moeite waard is (niet als het advies "nog even doorspelen" zegt).
  if (m.autoReorg && s.settings.autoReorg && !s.activeChallenge && reorgGain(s, m) >= s.settings.autoReorgAt && reorgAdvice(s, rates).verdict !== 'wait') {
    reorganize(s, true);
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

/** Tandwiel neemt zelf aan in de lagen die jij beheert (gratis, uit het eigen Tandwiel-budget). */
function vliegwielHires(s: GameState, m: Mods, rates: Rates, elapsed: number) {
  const pps = Math.max(0, rates.pps.paraaf);
  const todo = GENERATORS.filter(
    (g) => costRes(g) === 'paraaf' && canBuyGen(s, g.id) && hireRoom(s, g, m) >= 1 && (g.tender === 0 || s.tenderDone[g.id]),
  );
  if (!todo.length) {
    s.autoBudget = 0;
    return;
  }
  s.autoBudget = Math.min(s.autoBudget + VLIEGWIEL_SHARE * pps * elapsed, pps * 120);
  const share = s.autoBudget / todo.length;
  for (const g of todo) {
    const owned = s.gens[g.id] ?? 0;
    const room = hireRoom(s, g, m);
    const n = Math.min(room === Infinity ? 1000 : room, maxAffordable(g, owned, share, m));
    if (n <= 0) continue;
    s.autoBudget -= genCost(g, owned, n, m);
    s.gens[g.id] = owned + n;
  }
}
