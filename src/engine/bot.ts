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
import { canAfford, computeMods, computeRates, genCost, genVisible, hireRoom, kabinetGain, promotionCost, promotionPps, reorgGain, upgradeCost } from './formulas';
import { tick } from './tick';
import { bestOption } from './advice';

const ADVISED = new Set(['innovatie', 'klik', 'post', 'tool', 'autonomie']);
import type { GameState } from './types';

export interface BotOptions {
  clicks?: number; // stempels per seconde
  mail?: number; // poststukken per seconde
  finale?: boolean; // mag de bot de finale indienen?
  rand?: () => number;
  log?: (msg: string, s: GameState) => void;
  /** Speelstijl: 'smart' (standaard), 'none' (koopt nooit innovaties), 'random' (klikt willekeurig wat betaalbaar is). */
  style?: 'smart' | 'none' | 'random' | 'impulsive';
  reorg?: boolean; // mag de bot reorganiseren? (standaard ja)
  maxRank?: number; // niet verder doorgroeien dan deze functie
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
  const counts = { gen: 0, upg: 0, by: {} as Record<string, number> };

  function step(s: GameState, DT: number) {
    s.settings.autobuyGens = true;
    s.settings.autobuyUpgrades = true;
    const m = computeMods(s);
    let rates = computeRates(s, m);

    const human = t - runStart < 600 ? 1 : 0.5;
    for (let i = 0; i < CLICKS * DT * human; i++) stamp(s, rates);
    if (s.event && rand() < 0.75 * DT) clickEvent(s);

    for (const g of GENERATORS) if (g.tender > 0 && !s.tenderDone[g.id] && genVisible(s, g)) startTender(s, g.id, m);

    const style = opts.style ?? 'smart';
    if (style === 'random' || style === 'impulsive') {
      randomStep(s, m, DT, style === 'impulsive');
      tick(s, DT, { rand });
      t += DT;
      if (s.phase > lastPhase) {
        log(`Fase ${s.phase}`, s);
        lastPhase = s.phase;
      }
      return;
    }
    for (const u of UPGRADES) {
      if (style === 'none') break;
      if (u.id === FINALE_ID) continue;
      // Innovaties die paraafjes kosten weegt het advies af tegen aannemen; de rest (tools, archief) meteen.
      const uc = upgradeCost(u, m);
      if (uc.paraaf && ADVISED.has(u.kind)) continue;
      if (upgradeAvailable(s, u) && !upgradeBlocked(s, u) && canAfford(s, uc) && buyUpgrade(s, u.id, m)) counts.upg++;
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

    // Doorgroeien zodra je aan de functie-eisen voldoet; voldoe je aan de productie-eis, dan spaar je ervoor.
    let saving = false;
    for (let k = 0; k < 5; k++) {
      const pc = promotionCost(s, m);
      const need = promotionPps(s, m);
      if (pc === null || need === null || s.rank >= (opts.maxRank ?? 99)) break;
      if (computeRates(s, m).pps.paraaf < need) break;
      if (!promote(s, m)) {
        saving = (pc - s.res.paraaf) / Math.max(1, rates.pps.paraaf) < 120;
        break;
      }
    }

    // Archief-medewerkers betaal je met archief: geen afweging met paraafjes.
    for (const g of GENERATORS) {
      if (g.costRes !== 'archief' || !canBuyGen(s, g.id)) continue;
      for (let k = 0; k < 20 && genCost(g, s.gens[g.id] ?? 0, 1, m) <= s.res.archief; k++) buyGen(s, g.id, m, 1);
    }
    // De rest: steeds de beste keuze volgens het advies (zoals de ⭐ voor de speler); spaar als die nog niet kan.
    for (let k = 0; k < 8; k++) {
      rates = computeRates(s, m);
      const best = bestOption(s, rates, CLICKS, style === 'none');
      if (!best || best.wait > 0) break;
      if (saving && best.cost > s.res.paraaf * 0.05) break;
      if (best.kind === 'gen') {
        if (!buyGen(s, best.id, m, 1)) break;
        counts.gen++;
        counts.by[best.id] = (counts.by[best.id] ?? 0) + 1;
      } else {
        if (!buyUpgrade(s, best.id, m)) break;
        counts.upg++;
      }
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
    const shouldReorg = opts.reorg !== false && g > 0 && s.phase < 5 && (g >= Math.max(3, s.svTotal * 1.5) || (g >= Math.max(1, s.svTotal * 0.5) && rate < bestRateGain * 0.6));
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

  /** Een speler die elke paar seconden iets willekeurigs koopt dat betaalbaar is. */
  let nextRandom = 0;
  function randomStep(s: GameState, m: ReturnType<typeof computeMods>, DT: number, cheapest = false) {
    const rates = computeRates(s, m);
    for (let i = 0; i < CLICKS * DT; i++) stamp(s, rates);
    for (let i = 0; i < MAIL * DT && s.inbox.items.length; i++) handleMail(s, s.inbox.items[0].action, rates);
    if (s.event && rand() < 0.5 * DT) clickEvent(s);
    for (const g of GENERATORS) if (g.tender > 0 && !s.tenderDone[g.id] && genVisible(s, g)) startTender(s, g.id, m);
    if (t < nextRandom) return;
    nextRandom = t + (cheapest ? 1 : 2);
    const opts2: { c: number; f: () => unknown }[] = [];
    for (const g of GENERATORS) {
      if (!canBuyGen(s, g.id) || hireRoom(s, g, m) < 1) continue;
      const c = genCost(g, s.gens[g.id] ?? 0, 1, m);
      if (c <= s.res[g.costRes ?? 'paraaf']) opts2.push({ c, f: () => buyGen(s, g.id, m, 1) });
    }
    for (const u of UPGRADES) {
      if (u.id === FINALE_ID) continue;
      const uc = upgradeCost(u, m);
      if (upgradeAvailable(s, u) && !upgradeBlocked(s, u) && canAfford(s, uc)) opts2.push({ c: uc.paraaf ?? 0, f: () => buyUpgrade(s, u.id, m) });
    }
    const pc = promotionCost(s, m);
    if (pc !== null && pc <= s.res.paraaf && s.rank < (opts.maxRank ?? 99)) opts2.push({ c: pc, f: () => promote(s, m) });
    if (!opts2.length) return;
    // impulsief: steeds het goedkoopste wat je kunt betalen, een paar per seconde; anders willekeurig
    if (cheapest) {
      for (let k = 0; k < 3 && opts2.length; k++) {
        opts2.sort((a, b) => a.c - b.c);
        opts2.shift()!.f();
      }
    } else opts2[Math.floor(rand() * opts2.length)].f();
  }

  return {
    step,
    counts,
    get t() {
      return t;
    },
    get runStart() {
      return runStart;
    },
  };
}
