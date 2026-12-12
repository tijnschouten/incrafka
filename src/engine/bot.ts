/**
 * Een redelijk slimme speler die klikt, post sorteert, koopt, reorganiseert en formeert.
 * Gebruikt door scripts/simulate.ts (balans) en het ontwikkelpaneel (vooruitspoelen).
 */
import { GENERATORS } from '../data/generators';
import { METAS } from '../data/prestige';
import { SKILLS } from '../data/skilltree';
import { FINALE_ID, UPGRADES } from '../data/upgrades';
import {
  buyGen, buyMeta, buySkill, buyUpgrade, canBuyGen, clickEvent, handleMail, kabinetswissel, promote, reorganize, skillState, stamp, startTender,
  upgradeAvailable, upgradeBlocked,
} from './actions';
import { canAfford, computeMods, computeRates, genCost, genVisible, hireRoom, kabinetGain, promotionCost, reorgGain, upgradeCost } from './formulas';
import { tick } from './tick';
import type { GameState, GeneratorDef } from './types';

export interface BotOptions {
  clicks?: number; // stempels per seconde
  mail?: number; // poststukken per seconde
  finale?: boolean; // mag de bot de finale indienen?
  rand?: () => number;
  log?: (msg: string, s: GameState) => void;
}

const PREF = new Set(['b3a', 'u3a', 'i3b', 'd3b']);

export function createBot(opts: BotOptions = {}) {
  const CLICKS = opts.clicks ?? 4;
  const MAIL = opts.mail ?? 0.6;
  const rand = opts.rand ?? Math.random;
  const log = opts.log ?? (() => {});
  let t = 0;
  let runStart = 0;
  let bestRateGain = 0;
  let lastPhase = 1;

  function step(s: GameState, DT: number) {
    s.settings.autobuyGens = true;
    s.settings.autobuyUpgrades = true;
    const m = computeMods(s);
    let rates = computeRates(s, m);

    const human = t - runStart < 600 ? 1 : 0.5;
    for (let i = 0; i < CLICKS * DT * human; i++) stamp(s, rates);
    if (s.event && rand() < 0.75 * DT) clickEvent(s);

    for (const g of GENERATORS) if (g.tender > 0 && !s.tenderDone[g.id] && genVisible(s, g)) startTender(s, g.id, m);

    for (const u of UPGRADES) {
      if (u.id === FINALE_ID) continue;
      if (upgradeAvailable(s, u) && !upgradeBlocked(s, u) && canAfford(s, upgradeCost(u, m))) buyUpgrade(s, u.id, m);
    }
    const fin = UPGRADES.find((u) => u.id === FINALE_ID)!;
    if (opts.finale !== false && upgradeAvailable(s, fin) && canAfford(s, upgradeCost(fin, m))) {
      buyUpgrade(s, FINALE_ID, m);
      log('🏁 FINALE', s);
      return;
    }

    for (let i = 0; i < MAIL * DT * human && s.inbox.items.length; i++) {
      const it = s.inbox.items[0];
      handleMail(s, rand() < 0.9 ? it.action : (((it.action + 1) % 3) as 0 | 1 | 2), rates);
    }

    // Doorgroeien zodra het betaalbaar is (het is relatief goedkoop en opent nieuwe functies)
    for (let k = 0; k < 5; k++) {
      const pc = promotionCost(s, m);
      if (pc === null || pc > s.res.paraaf * 0.6 || !promote(s, m)) break;
    }

    // Medewerkers: beste terugverdientijd eerst; past iemand niet in de hiërarchie, dan de volgende
    rates = computeRates(s, m);
    for (let k = 0; k < 80; k++) {
      const options: { g: GeneratorDef; score: number }[] = [];
      for (const g of GENERATORS) {
        if (!canBuyGen(s, g.id)) continue;
        const c = genCost(g, s.gens[g.id] ?? 0, 1, m);
        if (g.costRes === 'archief') {
          if (c <= s.res.archief) buyGen(s, g.id, m, 1);
          continue;
        }
        if (c > s.res.paraaf || hireRoom(s, g, m) < 1) continue;
        const prod = g.baseProd * (rates.genMult[g.id] || 1);
        const score = g.produces === 'paraaf' ? c / prod : c <= s.res.paraaf * 0.25 ? 0 : Infinity;
        if (score < Infinity) options.push({ g, score });
      }
      if (!options.length) break;
      options.sort((a, b) => a.score - b.score);
      if (!buyGen(s, options[0].g.id, m, 1)) break;
    }

    tick(s, DT, { rand });
    t += DT;

    if (s.phase > lastPhase) {
      log(`Fase ${s.phase}`, s);
      lastPhase = s.phase;
    }

    // Prestige: reorganiseer als de opbrengst flink is t.o.v. wat je hebt
    const g = reorgGain(s, m);
    const rate = g / Math.max(1, t - runStart);
    if (rate > bestRateGain) bestRateGain = rate;
    const shouldReorg = g > 0 && s.phase < 5 && (g >= Math.max(3, s.svTotal * 1.5) || (g >= Math.max(1, s.svTotal * 0.5) && rate < bestRateGain * 0.6));
    if (shouldReorg) {
      log(`Reorganisatie #${s.reorgs + 1}: +${g} SV`, s);
      reorganize(s);
      runStart = t;
      lastPhase = 1;
      bestRateGain = 0;
    }
    for (let k = 0; k < 30; k++) {
      const mm = computeMods(s);
      const avail = SKILLS.filter((n) => skillState(s, n.id, mm) === 'available' && n.cost <= s.sv && (!n.excludes || PREF.has(n.id))).sort((a, b) => a.cost - b.cost);
      if (!avail.length || !buySkill(s, avail[0].id)) break;
    }
    if (s.phase >= 5 && s.kabinetten === 0 && kabinetGain(s) > 0 && s.resRun.archief > 1e6) {
      const n = kabinetswissel(s);
      log(`Kabinetswissel: +${n} CA`, s);
      runStart = t;
      lastPhase = 1;
      bestRateGain = 0;
    }
    for (const md of [...METAS].sort((a, b) => a.cost - b.cost)) buyMeta(s, md.id);
  }

  return {
    step,
    get t() {
      return t;
    },
    get runStart() {
      return runStart;
    },
  };
}
