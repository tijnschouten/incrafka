/**
 * Advies: wat levert per paraafje het meest op? Gedeeld door de ⭐-aanbeveling in de UI en de slimme testbot.
 *
 * Alles wordt omgerekend naar "extra paraafjes per seconde" (Δpps):
 * - medewerkers die paraafjes maken: direct, inclusief het team dat een nieuwe leidinggevende zelf werft;
 * - medewerkers die overleg/Kamerbrieven maken: die versterken paraafjes via de grondstof-bonus. We rekenen
 *   uit hoeveel hoger je paraafjes/s ligt als ze een minuut (HORIZON) hebben doorgewerkt; voor overleg
 *   tellen ook de notulen mee die NotaBeter ervan maakt;
 * - post: wat binnenkomt × wat jij (PLAYER_MAIL) en je secretariaat afhandelen × de waarde per stuk;
 * - innovaties: we voeren ze proefsgewijs door en kijken wat er met je paraafjes/s gebeurt, stempels
 *   meegerekend naar jouw stempeltempo.
 * Score = wachttijd tot je het kunt betalen + terugverdientijd. Laagste score wint, ook als je er nog voor
 * moet sparen: soms is sparen voor een sterke innovatie beter dan nu iets goedkoops kopen.
 */
import { GENERATORS, GEN_BY_ID } from '../data/generators';
import { CHILDREN, IN_LINE } from '../data/hierarchy';
import { MEDIA, mediaLevel } from '../data/inbox';
import { UPGRADES } from '../data/upgrades';
import { canBuyGen, upgradeAvailable, upgradeBlocked, upgradeState } from './actions';
import { bossSpan, computeMods, computeRates, costRes, delegatedTo, genCost, genVisible, hireBlock, hireRoom, upgradeCost, type Mods, type Rates } from './formulas';
import type { GameState, ResId } from './types';

export const HORIZON = 60;
/** Hoe zwaar een seconde overleg/notulen/Kamerbrieven telt t.o.v. een seconde paraafjes (voor tools die alleen dat kosten). */
const OTHER_WEIGHT = 0.25;
/** Opties die minder dan dit deel van je inkomen toevoegen, laten we weg. */
export const MIN_GAIN = 0.003;
/** Innovaties in de boom (en de tools/autonomie) die het advies meeweegt. */
const ADVICE_KINDS = new Set(['innovatie', 'klik', 'post', 'tool', 'autonomie']);

export interface Option {
  kind: 'gen' | 'upg';
  id: string;
  cost: number; // paraafjes
  dpps: number; // extra paraafjes/s
  gainPct: number; // t.o.v. je huidige inkomen
  wait: number; // seconden sparen
  score: number;
}

/** Hoe snel stempel je (ongeveer)? Voor de waarde van stempel-innovaties. */
export function clickRate(s: GameState): number {
  return Math.min(4, s.stats.clicks / Math.max(60, s.stats.playTime));
}

/** Hoeveel post handelt een speler zelf af (stuks/s)? Tussen het stempelen door: niet alles. */
export const PLAYER_MAIL = 0.15;

/** Wat de post oplevert (paraafjes/s): wat er binnenkomt en wat jij plus je secretariaat afhandelen. */
function mailIncome(st: GameState, r: Rates): number {
  if (st.formatie > 0 || st.inbox.seq === 0) return 0;
  const lvl = MEDIA[mediaLevel(st)];
  const arrival = r.mods.inboxRate / lvl.every;
  const handled = Math.min(arrival, PLAYER_MAIL + r.mods.inboxAuto);
  const perItem = Math.max(r.clickValue * 3, r.pps.paraaf * lvl.secs) * r.mods.inboxValue;
  return handled * perItem;
}

/** Totaal inkomen in paraafjes/s: medewerkers, stempels en post. */
function income(st: GameState, r: Rates, clicks: number): number {
  return r.pps.paraaf + r.clickValue * (clicks + r.mods.autoClick) + mailIncome(st, r);
}

/** Δpps als deze grondstoffen een minuut extra opbrengen (overleg, notulen, Kamerbrieven). */
function resourceGain(s: GameState, m: Mods, base: number, extra: Partial<Record<ResId, number>>, clicks: number): number {
  const resRun = { ...s.resRun };
  for (const k in extra) resRun[k as ResId] += extra[k as ResId]! * HORIZON;
  const st = { ...s, resRun } as GameState;
  return income(st, computeRates(st, m), clicks) - base;
}

export function evaluateOptions(s: GameState, rates: Rates, opts: { clicks?: number; includeUnaffordable?: boolean; gensOnly?: boolean } = {}): Option[] {
  const m = rates.mods;
  const clicks = opts.clicks ?? clickRate(s);
  const base = income(s, rates, clicks);
  const out: Option[] = [];
  // total: alles wat de keuze kost (incl. collega's om nieuwe ruimte te vullen); price: wat je nu betaalt
  const push = (kind: Option['kind'], id: string, total: number, dpps: number, price = total) => {
    if (!(dpps > 0) || !(total > 0)) return;
    // Verwaarloosbaar (bv. nog meer overleg als de overleg-bonus verzadigd is): niet aanraden.
    if (dpps < base * MIN_GAIN) return;
    const wait = Math.max(0, price - s.res.paraaf) / Math.max(1e-9, base);
    if (wait > 0 && !opts.includeUnaffordable) return;
    out.push({ kind, id, cost: price, dpps, gainPct: (dpps / Math.max(1e-9, base)) * 100, wait, score: wait + total / dpps });
  };

  for (const g of GENERATORS) {
    if (!canBuyGen(s, g.id) || costRes(g) !== 'paraaf' || hireBlock(s, g, m)) continue;
    if (g.tender > 0 && !s.tenderDone[g.id]) continue;
    const owned = s.gens[g.id] ?? 0;
    const simGens = { ...s.gens, [g.id]: owned + 1 };
    const kids = (CHILDREN[g.id] ?? []).filter((k) => delegatedTo(s, k) && genVisible(s, GEN_BY_ID[k]));
    if (kids.length) {
      const per = bossSpan(g.id, m) / kids.length;
      for (const k of kids) simGens[k] = (simGens[k] ?? 0) + per;
    }
    const sim = { ...s, gens: simGens } as GameState;
    const after = computeRates(sim, m);
    let dpps = income(sim, after, clicks) - base;
    if (g.produces !== 'paraaf' && g.produces !== 'archief') {
      const d = after.pps[g.produces] - rates.pps[g.produces];
      const extra: Partial<Record<ResId, number>> = { [g.produces]: d };
      if (g.produces === 'overleg' && m.notabeneOn) extra.notulen = d * m.notabene * m.res.notulen;
      dpps = resourceGain(sim, m, base, extra, clicks);
    }
    push('gen', g.id, genCost(g, owned, 1, m), dpps);
  }

  for (const u of opts.gensOnly ? [] : UPGRADES) {
    if (!ADVICE_KINDS.has(u.kind) || !upgradeAvailable(s, u) || upgradeBlocked(s, u)) continue;
    const c = upgradeCost(u, m);
    // De andere grondstoffen (overleg, notulen, Kamerbrieven) moet je al hebben.
    if (Object.keys(c).some((k) => k !== 'paraaf' && (c[k as ResId] ?? 0) > s.res[k as ResId])) continue;
    // Kost het geen paraafjes (de meeste tools)? Dan geen afweging met aannemen: reken met wat het kost
    // in tijd van die grondstof, omgerekend naar paraafjes en lager gewogen (je kunt er verder weinig mee).
    const free = !c.paraaf;
    let otherSecs = 0;
    if (free) {
      for (const k of Object.keys(c) as ResId[]) otherSecs = Math.max(otherSecs, (c[k] ?? 0) / Math.max(rates.pps[k], s.res[k] / 600, 1e-9));
    }
    const sim = { ...s, upgrades: { ...s.upgrades, [u.id]: true } } as GameState;
    const mm = computeMods(sim);
    const after = computeRates(sim, mm);
    let dpps = income(sim, after, clicks) - base;
    // Innovaties die overleg/Kamerbrieven versnellen: effect na een minuut.
    const extra: Partial<Record<ResId, number>> = {};
    for (const r of ['overleg', 'notulen', 'kamerbrief'] as const) {
      const d = after.pps[r] - rates.pps[r];
      if (d > 0) extra[r] = d;
    }
    if (Object.keys(extra).length) dpps = Math.max(dpps, resourceGain(sim, mm, base, extra, clicks));
    let cost = free ? Math.max(base, OTHER_WEIGHT * base * otherSecs) : c.paraaf!;
    // Meer begeleidingsruimte levert pas iets op als je die ruimte vult: reken met de beste collega
    // die erin past (en tel zijn salaris mee).
    if (u.effects.some((e) => e.t === 'span' || e.t === 'spanYou' || e.t === 'spanMult')) {
      let bestFill: { dpps: number; cost: number } | null = null;
      for (const g of GENERATORS) {
        if (!IN_LINE.has(g.id) || !canBuyGen(sim, g.id) || costRes(g) !== 'paraaf' || (g.tender > 0 && !s.tenderDone[g.id])) continue;
        const extraRoom = Math.min(10, hireRoom(sim, g, mm) - Math.max(0, hireRoom(s, g, m)));
        if (extraRoom < 1) continue;
        const owned = s.gens[g.id] ?? 0;
        const filled = { ...sim, gens: { ...sim.gens, [g.id]: owned + extraRoom } } as GameState;
        const d = income(filled, computeRates(filled, mm), clicks) - base;
        const fillCost = genCost(g, owned, extraRoom, mm);
        if (d > 0 && (!bestFill || fillCost / d < bestFill.cost / bestFill.dpps)) bestFill = { dpps: d, cost: fillCost };
      }
      if (bestFill && bestFill.dpps > dpps) {
        dpps = bestFill.dpps;
        cost += bestFill.cost;
      }
    }
    // Eén stap vooruitkijken: opent deze innovatie (samen met wat je al hebt) een sterke vervolgstap?
    for (const y of UPGRADES) {
      if (!y.requires?.includes(u.id) || !ADVICE_KINDS.has(y.kind) || upgradeState(sim, y) !== 'available') continue;
      const yc = upgradeCost(y, mm);
      if (!yc.paraaf || Object.keys(yc).some((k) => k !== 'paraaf')) continue;
      const both = { ...sim, upgrades: { ...sim.upgrades, [y.id]: true } } as GameState;
      const d2 = income(both, computeRates(both, computeMods(both)), clicks) - base;
      if (d2 > 0 && (cost + yc.paraaf) / d2 < cost / Math.max(1e-9, dpps)) {
        dpps = d2;
        cost += yc.paraaf;
      }
    }
    push('upg', u.id, cost, dpps, free ? 0 : c.paraaf);
  }
  return out.sort((a, b) => a.score - b.score);
}

/** De beste keuze van dit moment (mogelijk iets om voor te sparen), of null. */
export function bestOption(s: GameState, rates: Rates, clicks?: number, gensOnly = false): Option | null {
  const all = evaluateOptions(s, rates, { clicks, includeUnaffordable: true, gensOnly });
  // Niet adviseren om minutenlang te sparen: dan liever iets wat nu kan.
  const ok = all.filter((o) => o.wait < 120);
  return ok[0] ?? null;
}

/** Voor de UI: hooguit twee keer per seconde opnieuw rekenen. */
let cache: { key: string; all: Option[] } | null = null;
export function cachedOptions(s: GameState, rates: Rates): Option[] {
  let gens = 0;
  for (const id in s.gens) gens += s.gens[id];
  const key = `${Math.floor(s.stats.playTime * 2)}|${Object.keys(s.upgrades).length}|${gens}|${s.rank}`;
  if (cache?.key !== key) cache = { key, all: evaluateOptions(s, rates, { includeUnaffordable: true }) };
  return cache.all;
}
/** Beste keuze voor de UI: niet adviseren om minutenlang te sparen. */
export function uiBest(s: GameState, rates: Rates): Option | null {
  return cachedOptions(s, rates).find((o) => o.wait < 120) ?? null;
}

/** Een aankoop die je met archief betaalt (fase 4 en 5): los van je paraafjes. */
export interface ArchiveBuy {
  id: string;
  /** Seconden tot de koop zichzelf in archief heeft terugbetaald. */
  payback: number;
  /** Seconden sparen tot je hem kunt betalen (0 = nu). */
  wait: number;
  /** Wachten + terugverdienen: hoe lager, hoe beter. */
  score: number;
}

/** Alle archiefgebouwen die je nu (of binnen twee minuten) kunt kopen, beste eerst. */
export function archiveOptions(s: GameState, rates: Rates): ArchiveBuy[] {
  const out: ArchiveBuy[] = [];
  const pps = rates.pps.archief;
  for (const g of GENERATORS) {
    if (costRes(g) !== 'archief' || !canBuyGen(s, g.id) || hireBlock(s, g, rates.mods)) continue;
    const owned = s.gens[g.id] ?? 0;
    const price = genCost(g, owned, 1, rates.mods);
    const after = computeRates({ ...s, gens: { ...s.gens, [g.id]: owned + 1 } } as GameState, rates.mods);
    const d = after.pps.archief - pps;
    if (d <= 0) continue;
    const wait = Math.max(0, price - s.res.archief) / Math.max(1e-12, pps);
    if (wait > 120) continue;
    out.push({ id: g.id, payback: price / d, wait, score: wait + price / d });
  }
  return out.sort((a, b) => a.score - b.score);
}
