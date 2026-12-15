import { GENERATORS, GEN_BY_ID } from '../data/generators';
import { CHALLENGE_BY_ID, COSMOS_X, META_BY_ID, NOTA_X, REORG_MIN, REORG_SCALE, cosmosDone } from '../data/prestige';
import { SKILL_BY_ID } from '../data/skilltree';
import { UPGRADE_BY_ID } from '../data/upgrades';
import { backlogPenalty } from '../data/inbox';
import type { ChallengeDef, Cost, Effect, GameState, GeneratorDef, ResId, UpgradeDef } from './types';
import { RES_IDS } from './types';
import { BOSS, CHILDREN, GEN_RANK, IN_LINE, RANKS, SPAN, YOUR_SPAN } from '../data/hierarchy';

export interface Mods {
  gen: Record<string, number>;
  phaseGen: Record<number, number>;
  res: Record<ResId, number>;
  all: number;
  click: number;
  clickPps: number;
  cost: number;
  toolCost: number;
  autonomieCost: number;
  innovCost: number;
  syn: { id: string; per: string; pct: number }[];
  tender: number;
  tenderAuto: boolean;
  depAdd: number;
  noCut: boolean;
  noOutage: boolean;
  autoClick: number;
  eventFreq: number;
  eventPower: number;
  eventAuto: boolean;
  notabene: number;
  notabeneOn: boolean;
  luma: number;
  resBoost: number;
  milestone: number;
  prestige: number;
  autobuyGens: boolean;
  autobuyUpgrades: boolean;
  offlineHours: number;
  formBonus: number;
  autonomyBonus: boolean;
  caBonus: boolean;
  noCompliance: boolean;
  notulenRecursion: boolean;
  startBoost: boolean;
  startGens: Record<string, number>;
  keepUpgrades: string[];
  perUpgrade: number;
  perRank: number;
  perReorg: number;
  skipFormatie: boolean;
  branches: Set<string>;
  tabLuma: boolean;
  spanAdd: number;
  spanMult: number;
  spanYou: number;
  rankCost: number;
  inboxRate: number;
  inboxValue: number;
  inboxAuto: number;
}

function baseMods(): Mods {
  return {
    gen: {}, phaseGen: {}, res: { paraaf: 1, overleg: 1, notulen: 1, kamerbrief: 1, archief: 1 }, all: 1,
    click: 1, clickPps: 0, cost: 1, toolCost: 1, autonomieCost: 1, innovCost: 1, syn: [], tender: 1, tenderAuto: false,
    depAdd: 0, noCut: false, noOutage: false, autoClick: 0, eventFreq: 1, eventPower: 1, eventAuto: false,
    notabene: 0.1, notabeneOn: false, luma: 0, resBoost: 1, milestone: 1.5, prestige: 1, autobuyGens: false,
    autobuyUpgrades: false, offlineHours: 1, formBonus: 1, autonomyBonus: false, caBonus: false, noCompliance: false,
    notulenRecursion: false, startBoost: false, startGens: {}, keepUpgrades: [], perUpgrade: 0, perRank: 1, perReorg: 0, skipFormatie: false, branches: new Set(['root', 'beleid', 'uitvoering', 'iv', 'autonomie']), tabLuma: false,
    spanAdd: 0, spanMult: 1, spanYou: 0, rankCost: 1, inboxRate: 1, inboxValue: 1, inboxAuto: 0,
  };
}

function apply(m: Mods, e: Effect) {
  switch (e.t) {
    case 'gen': m.gen[e.id] = (m.gen[e.id] ?? 1) * e.x; break;
    case 'phaseGen': m.phaseGen[e.phase] = (m.phaseGen[e.phase] ?? 1) * e.x; break;
    case 'res': m.res[e.res] *= e.x; break;
    case 'all': m.all *= e.x; break;
    case 'click': m.click *= e.x; break;
    case 'clickPps': m.clickPps += e.pct; break;
    case 'cost': m.cost *= e.x; break;
    case 'upgradeCost': if (e.kind === 'tool') m.toolCost *= e.x; else if (e.kind === 'innovatie') m.innovCost *= e.x; else m.autonomieCost *= e.x; break;
    case 'syn': m.syn.push({ id: e.id, per: e.per, pct: e.pct }); break;
    case 'tender': m.tender *= e.x; break;
    case 'tenderAuto': m.tenderAuto = true; break;
    case 'dep': m.depAdd += e.add; break;
    case 'noCut': m.noCut = true; break;
    case 'noOutage': m.noOutage = true; break;
    case 'autoClick': m.autoClick += e.perSec; break;
    case 'eventFreq': m.eventFreq *= e.x; break;
    case 'eventPower': m.eventPower *= e.x; break;
    case 'eventAuto': m.eventAuto = true; break;
    case 'notabene': m.notabene *= e.x; m.notabeneOn = true; break;
    case 'luma': m.luma += e.add; break;
    case 'resBoost': m.resBoost *= e.x; break;
    case 'milestone': m.milestone += e.add; break;
    case 'prestige': m.prestige *= e.x; break;
    case 'autobuy':
      if (e.what === 'gens') m.autobuyGens = true;
      else m.autobuyUpgrades = true;
      break;
    case 'offline': m.offlineHours = Math.max(m.offlineHours, e.hours); break;
    case 'formBonus': m.formBonus *= e.x; break;
    case 'autonomyBonus': m.autonomyBonus = true; break;
    case 'caBonus': m.caBonus = true; break;
    case 'notulenRecursion': m.notulenRecursion = true; break;
    case 'startBoost': m.startBoost = true; break;
    case 'startGens': for (const id in e.gens) m.startGens[id] = Math.max(m.startGens[id] ?? 0, e.gens[id]); break;
    case 'keepUpgrades': m.keepUpgrades.push(...e.ids); break;
    case 'perUpgrade': m.perUpgrade += e.pct; break;
    case 'perRank': m.perRank *= e.x; break;
    case 'perReorg': m.perReorg += e.pct; break;
    case 'skipFormatie': m.skipFormatie = true; break;
    case 'noCompliance': m.noCompliance = true; break;
    case 'unlockBranch': m.branches.add(e.branch); break;
    case 'tabLuma': m.tabLuma = true; break;
    case 'span': m.spanAdd += e.add; break;
    case 'spanMult': m.spanMult *= e.x; break;
    case 'spanYou': m.spanYou += e.add; break;
    case 'rankCost': m.rankCost *= e.x; break;
    case 'inboxRate': m.inboxRate *= e.x; break;
    case 'inboxValue': m.inboxValue *= e.x; break;
    case 'inboxAuto': m.inboxAuto += e.perSec; break;
  }
}

/** Verzamelt alle permanente effecten (zonder buffs). */
export function computeMods(s: GameState): Mods {
  const m = baseMods();
  // Versnellers (zoals de Formulierfabriek) werken als ingebouwde synergie.
  for (const g of GENERATORS) if (g.boosts) for (const id of g.boosts.ids) m.syn.push({ id, per: g.id, pct: g.boosts.pct });
  for (const id in s.upgrades) {
    const u = UPGRADE_BY_ID[id];
    if (u && !(s.compliance?.[id] > 0)) for (const e of u.effects) apply(m, e);
  }
  // NotaBeter-basis: zonder de tool geen notulen; de "notabene"-effecten van skills/uitdagingen
  // versterken de tool alleen als hij er is.
  const notabeneTool = !!s.upgrades.t_notabene_0 && !(s.compliance?.t_notabene_0 > 0);
  for (const id in s.skills) {
    const n = SKILL_BY_ID[id];
    if (n) for (const e of n.effects) apply(m, e);
  }
  for (const id in s.meta) {
    const d = META_BY_ID[id];
    if (d) for (const e of d.effects) apply(m, e);
  }
  for (const id in s.challengeDone) {
    const c = CHALLENGE_BY_ID[id];
    if (c) for (const e of c.reward) apply(m, e);
  }
  m.notabeneOn = notabeneTool;
  // Permanente bonussen
  const ach = Object.keys(s.achievements).length;
  m.all *= 1 + 0.02 * ach;
  m.all *= 1 + 0.05 * s.svTotal;
  // Versterkers uit het Functiehuis die meegroeien met hoe je speelt
  if (m.perUpgrade) m.all *= 1 + m.perUpgrade * Object.keys(s.upgrades).length;
  if (m.perRank !== 1) m.all *= Math.pow(m.perRank, s.rank);
  if (m.perReorg) m.all *= 1 + m.perReorg * s.reorgs;
  m.all *= Math.pow(5, s.bezwaren);
  if (m.caBonus) m.all *= 1 + s.caTotal;
  m.all *= Math.pow(NOTA_X, s.nota);
  // Elk gebied voorbij het Zonnestelsel dat vol is, wordt zelf archiefdepot: archief ×10.
  m.res.archief *= Math.pow(COSMOS_X, cosmosDone(s));
  // Uitdaging-modificaties
  if (s.activeChallenge === 'c_kaasschaaf') m.all *= 0.25;
  if (s.activeChallenge === 'c_papierloos') { m.click = 0; m.clickPps = 0; m.autoClick = 0; }
  return m;
}

export function dependency(s: GameState, m: Mods): number {
  if (s.activeChallenge === 'c_vendorlock') return 100;
  return Math.max(0, Math.min(100, 100 + m.depAdd));
}

export function licenseCut(s: GameState, m: Mods, dep: number): number {
  const locked = s.activeChallenge === 'c_vendorlock';
  // Vendor lock-in: dan helpt ook Zelf Hosten niet (dat is het hele punt van lock-in).
  if (m.noCut && !locked) return 0;
  let cut = 0.3 * (dep / 100);
  if (locked) cut *= 2;
  for (const b of s.buffs) if (b.cut) cut += b.cut;
  return Math.min(0.9, cut);
}

const MILESTONES = [5, 10, 25, 50, 100, 200, 400, 800];
export function milestoneCount(n: number): number {
  let c = 0;
  for (const t of MILESTONES) if (n >= t) c++;
  return c;
}
export function nextMilestone(n: number): number | null {
  return MILESTONES.find((t) => t > n) ?? null;
}

export const ARCHIEF_TRICKLE = 0.0006;
const L = (x: number) => Math.log10(1 + Math.max(0, x));

export function resourceMultipliers(s: GameState, m: Mods) {
  const rb = m.resBoost;
  return {
    overleg: 1 + 0.25 * L(s.resRun.overleg) ** 2 * rb,
    notulen: 1 + 0.3 * L(s.resRun.notulen) ** 2 * rb,
    kamerbrief: 1 + 0.3 * L(s.resRun.kamerbrief) ** 2 * rb,
    archief: 1 + 0.5 * L(s.resRun.archief * 100) ** 2 * rb,
  };
}

/** Waar komt je productie vandaan? Medewerkers × de bonussen van wat je deze ronde aan grondstoffen verzamelde. */
export interface ProdFactor {
  res: 'overleg' | 'kamerbrief' | 'archief' | 'notulen';
  x: number; // huidige vermenigvuldiger
  total: number; // deze ronde verzameld
  next: number; // vermenigvuldiger als je 10× zoveel hebt verzameld
  on: 'paraaf' | 'overleg';
}
export function productionBreakdown(s: GameState, r: Rates): { staff: number; factors: ProdFactor[] } {
  const m = r.mods;
  const rm = r.resMults;
  const factors: ProdFactor[] = [];
  const add = (res: ProdFactor['res'], on: ProdFactor['on'], show: boolean) => {
    if (!show) return;
    const next = resourceMultipliers({ ...s, resRun: { ...s.resRun, [res]: s.resRun[res] * 10 } } as GameState, m)[res];
    factors.push({ res, x: rm[res], total: s.resRun[res], next, on });
  };
  add('overleg', 'paraaf', s.phase >= 2 || rm.overleg > 1);
  add('kamerbrief', 'paraaf', s.phase >= 3 || rm.kamerbrief > 1);
  add('archief', 'paraaf', s.phase >= 4 || rm.archief > 1);
  add('notulen', 'overleg', m.notabeneOn);
  const onParaaf = rm.overleg * rm.kamerbrief * rm.archief;
  return { staff: r.pps.paraaf / onParaaf, factors };
}

export interface Rates {
  mods: Mods;
  dep: number;
  cut: number;
  pps: Record<ResId, number>;
  genProd: Record<string, number>;
  genMult: Record<string, number>;
  clickValue: number;
  resMults: ReturnType<typeof resourceMultipliers>;
  lumaMult: number;
  buffAll: number;
  /** Vaste productie (paraafjes/s) zonder tijdelijke boosts: daar toetst de functie-eis aan. */
  basePps: number;
}

export function computeRates(s: GameState, mods?: Mods): Rates {
  const m = mods ?? computeMods(s);
  const dep = dependency(s, m);
  const cut = licenseCut(s, m, dep);
  const rm = resourceMultipliers(s, m);
  const upgradeCount = Object.keys(s.upgrades).length;
  const lumaMult = 1 + 0.01 * m.luma * upgradeCount;
  let buffAll = 1;
  const buffRes: Record<ResId, number> = { paraaf: 1, overleg: 1, notulen: 1, kamerbrief: 1, archief: 1 };
  for (const b of s.buffs) {
    if (b.all) buffAll *= b.all;
    if (b.res) for (const r of RES_IDS) if (b.res[r]) buffRes[r] *= b.res[r]!;
  }
  let all = m.all * lumaMult * buffAll * (1 - cut) * (1 - backlogPenalty(s.inbox.items.length));
  if (m.autonomyBonus) all *= 1 + (100 - dep) / 50;

  const pps: Record<ResId, number> = { paraaf: 0, overleg: 0, notulen: 0, kamerbrief: 0, archief: 0 };
  const genProd: Record<string, number> = {};
  const genMult: Record<string, number> = {};
  const thuiswerk = s.activeChallenge === 'c_thuiswerk';

  for (const g of GENERATORS) {
    const n = s.gens[g.id] ?? 0;
    let mult = (m.gen[g.id] ?? 1) * (m.phaseGen[g.phase] ?? 1) * Math.pow(m.milestone, milestoneCount(n));
    let syn = 1;
    for (const sy of m.syn) if (sy.id === g.id) syn += sy.pct * (s.gens[sy.per] ?? 0);
    mult *= syn;
    // Archief is een fysieke grootheid: alleen archief-specifieke bonussen tellen mee,
    // zodat het eindspel niet meelift op de algemene vermenigvuldigers.
    let resMult = m.res[g.produces] * buffRes[g.produces] * (g.produces === 'archief' ? 1 : all);
    if (g.produces === 'paraaf') resMult *= rm.overleg * rm.kamerbrief * rm.archief;
    if (g.produces === 'overleg') resMult *= m.notabeneOn ? rm.notulen : 1;
    if (thuiswerk && g.produces === 'overleg') resMult = 0;
    genMult[g.id] = mult * resMult;
    const p = g.baseProd * n * mult * resMult;
    genProd[g.id] = p;
    pps[g.produces] += p;
  }
  // Afgehandelde paraafjes worden gearchiveerd: een gestage stroom archief vanaf fase 4.
  if (s.phase >= 4) {
    const trickle = ARCHIEF_TRICKLE * L(pps.paraaf) ** 2 * m.res.archief * buffRes.archief;
    pps.archief += trickle;
  }
  if (m.notabeneOn) {
    let n = pps.overleg * m.notabene * m.res.notulen * buffRes.notulen;
    if (m.notulenRecursion) n *= 1 + L(s.resRun.notulen);
    pps.notulen = n;
  }
  const clickValue = 1 * m.click + m.clickPps * pps.paraaf;
  // Tijdelijke boosts (Kamervraag e.d.) tellen niet mee voor de functie-eis; storingen wel.
  const boosted = s.buffs.some((b) => b.all || b.res);
  const basePps = boosted ? computeRates({ ...s, buffs: s.buffs.filter((b) => !b.all && !b.res) }, m).pps.paraaf : pps.paraaf;
  return { mods: m, dep, cut, pps, genProd, genMult, clickValue, resMults: rm, lumaMult, buffAll, basePps };
}

// ── Kosten ─────────────────────────────────────────────────────────────
export function genCost(g: GeneratorDef, owned: number, n: number, m: Mods): number {
  const r = g.growth;
  return (g.baseCost * m.cost * Math.pow(r, owned) * (Math.pow(r, n) - 1)) / (r - 1);
}

export function maxAffordable(g: GeneratorDef, owned: number, money: number, m: Mods): number {
  const r = g.growth;
  const first = g.baseCost * m.cost * Math.pow(r, owned);
  if (money < first) return 0;
  return Math.floor(Math.log(1 + (money * (r - 1)) / first) / Math.log(r));
}

export function upgradeCost(u: UpgradeDef, m: Mods): Cost {
  const f = u.kind === 'tool' ? m.toolCost : u.kind === 'autonomie' ? m.autonomieCost : u.branch ? m.innovCost : 1;
  if (f === 1) return u.cost;
  const c: Cost = {};
  for (const k in u.cost) c[k as ResId] = u.cost[k as ResId]! * f;
  return c;
}

export function canAfford(s: GameState, c: Cost): boolean {
  for (const k in c) if (s.res[k as ResId] < c[k as ResId]!) return false;
  return true;
}

export const costRes = (g: GeneratorDef): ResId => g.costRes ?? 'paraaf';

export function genVisible(s: GameState, g: GeneratorDef): boolean {
  return s.phase >= g.phase && (s.resRun[costRes(g)] >= g.baseCost * 0.25 || (s.gens[g.id] ?? 0) > 0 || !!s.tenderDone[g.id] || g.baseCost <= 15);
}

/** Duur van het compliance-traject voor een nieuwe tool. */
export const COMPLIANCE_BASE = 45;
export function complianceTime(m: Mods): number {
  return m.noCompliance ? 0 : COMPLIANCE_BASE * m.tender;
}

export function tenderTime(g: GeneratorDef, m: Mods): number {
  return g.tender * m.tender;
}

// ── Prestige ───────────────────────────────────────────────────────────
export function reorgGain(s: GameState, m: Mods): number {
  const p = s.resRun.paraaf;
  if (p < REORG_MIN) return 0;
  // Logaritmisch: voorkomt een op hol slaande terugkoppeling tussen productie en prestige.
  const x = Math.log10(p / REORG_SCALE) + 1;
  return Math.floor(x * x * m.prestige);
}

/** Paraafjes (deze run) nodig voor nog één schaalverhoging. */
export function nextReorgAt(s: GameState, m: Mods): number {
  const gain = reorgGain(s, m);
  const target = Math.sqrt((gain + 1) / m.prestige) - 1;
  return Math.max(REORG_MIN, REORG_SCALE * Math.pow(10, Math.max(0, target)));
}

export interface ReorgAdvice {
  gain: number;
  /** Stijging van je permanente productiebonus, in procenten. */
  pct: number;
  /** Seconden tot de volgende schaalverhoging bij huidig tempo. */
  toNext: number;
  verdict: 'go' | 'slow' | 'wait' | 'none';
}

/** Loont reorganiseren nu? Zelfde vuistregel als de testbot. */
export function reorgAdvice(s: GameState, r: Rates): ReorgAdvice {
  const gain = reorgGain(s, r.mods);
  const now = 1 + 0.05 * s.svTotal;
  const pct = ((1 + 0.05 * (s.svTotal + gain)) / now - 1) * 100;
  const pps = r.pps.paraaf + r.mods.autoClick * r.clickValue;
  const toNext = pps > 0 ? Math.max(0, nextReorgAt(s, r.mods) - s.resRun.paraaf) / pps : Infinity;
  let verdict: ReorgAdvice['verdict'] = 'none';
  if (gain > 0) {
    // Loont: een flinke blijvende bonus (de eerste keer: genoeg punten voor het Functiehuis, of je groei staat stil).
    const first = s.svTotal === 0;
    if (first ? gain >= 3 || toNext > 300 : pct >= 50) verdict = 'go';
    // Vlakt af: de volgende schaalverhoging laat lang op zich wachten en de bonus is de moeite waard.
    else if (!first && pct >= 10 && toNext > Math.max(120, s.stats.runTime * 0.3)) verdict = 'slow';
    else verdict = 'wait';
  }
  return { gain, pct, toNext, verdict };
}

/** Doel van een bezuinigingsronde als je hem nu start: schaalt mee met je beste ronde tot nu toe. */
export function challengeGoal(s: GameState, c: ChallengeDef): number {
  const best = Math.max(s.stats.bestRun ?? 0, s.resRun.paraaf, 1e9);
  return Number(Math.max(1e9, 10 ** c.goalExp(Math.log10(best))).toPrecision(2));
}

/** Moment voor de eenmalige uitleg bij je eerste reorganisatie: het levert genoeg op, of doorspelen gaat traag. */
export function firstReorgMoment(s: GameState, r: Rates): boolean {
  if (s.reorgs > 0 || s.kabinetten > 0 || s.settings.reorgMemoSeen || !s.settings.introSeen) return false;
  const adv = reorgAdvice(s, r);
  return adv.verdict === 'go';
}

export function kabinetGain(s: GameState): number {
  if (s.phase < 5) return 0;
  return Math.max(1, Math.floor(2 + Math.log10(Math.max(1, s.resRun.paraaf / 1e17))));
}

export function genById(id: string) {
  return GEN_BY_ID[id];
}

// ── Gebouw (groeit vanzelf mee met het aantal mensen) ──────────────────
export const DESKS_PER_FLOOR = 10;

export function desksUsed(s: GameState): number {
  let u = 0;
  for (const g of GENERATORS) u += (s.gens[g.id] ?? 0) * g.fte;
  return u;
}

export function floorsNeeded(s: GameState): number {
  return Math.max(1, Math.ceil(desksUsed(s) / DESKS_PER_FLOOR));
}

export function deskCapacity(s: GameState): number {
  return s.floors * DESKS_PER_FLOOR;
}

// ── Hiërarchie ─────────────────────────────────────────────────────────
export function yourSpan(s: GameState, m: Mods): number {
  let base = YOUR_SPAN + m.spanYou;
  for (let i = 1; i <= s.rank && i < RANKS.length; i++) base += RANKS[i].span ?? 0;
  return Math.floor(base * m.spanMult);
}

export function bossSpan(id: string, m: Mods): number {
  return Math.floor((SPAN[id] + m.spanAdd) * m.spanMult);
}

/** Hoeveel mensen rapporteren direct aan jou (iedereen zonder eigen leidinggevende). */
export function directReports(s: GameState, m: Mods, extraId?: string, extra = 0): number {
  const n = (id: string) => (s.gens[id] ?? 0) + (id === extraId ? extra : 0);
  let direct = 0;
  for (const id of IN_LINE) {
    if (!BOSS[id]) direct += n(id); // top van de lijn: altijd direct onder jou
  }
  for (const [boss, kids] of Object.entries(CHILDREN)) {
    const sum = kids.reduce((a, k) => a + n(k), 0);
    direct += Math.max(0, sum - bossSpan(boss, m) * n(boss));
  }
  return direct;
}

export function rankAllows(s: GameState, g: GeneratorDef): boolean {
  return (GEN_RANK[g.id] ?? 0) <= s.rank;
}

/** Hoeveel eenheden van g passen er nog in de organisatie (Infinity buiten de lijn). */
/** Overleggen en Kamerbrief-medewerkers hebben een maximum dat meegroeit met je functie: hun bonus vlakt af,
 *  dus eindeloos bijkopen levert niets op. Archief en fase 5 blijven onbegrensd. */
export const CAP_BASE = 10;
export const CAP_PER_RANK = 5;
export function genCap(s: GameState, g: GeneratorDef): number | null {
  if (IN_LINE.has(g.id) || (g.produces !== 'overleg' && g.produces !== 'kamerbrief')) return null;
  return CAP_BASE + CAP_PER_RANK * Math.max(0, s.rank - (GEN_RANK[g.id] ?? 0));
}

/** Hoeveel plekken achter dijken (of ander beschermend gebouw) zijn er voor dit gebouw? */
export function landCap(s: GameState, g: GeneratorDef): number | null {
  return g.land ? g.land.base + g.land.per * (s.gens[g.land.by] ?? 0) : null;
}
export function landRoom(s: GameState, g: GeneratorDef): number {
  const cap = landCap(s, g);
  return cap === null ? Infinity : Math.max(0, cap - (s.gens[g.id] ?? 0));
}

export function hireRoom(s: GameState, g: GeneratorDef, m: Mods): number {
  if (!IN_LINE.has(g.id)) {
    const max = genCap(s, g);
    return Math.min(max === null ? Infinity : Math.max(0, max - (s.gens[g.id] ?? 0)), landRoom(s, g));
  }
  const cap = Math.max(yourSpan(s, m), directReports(s, m));
  const ok = (k: number) => directReports(s, m, g.id, k) <= cap;
  if (!ok(1)) return 0;
  // directReports is convex in k, dus 'past' is monotoon: zoek de grens.
  let hi = 2;
  while (hi < 1e9 && ok(hi)) hi *= 2;
  if (hi >= 1e9) return Infinity;
  let lo = hi / 2;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Je bemoeit je alleen met de lagen vlak onder je: zodra jij een functie hoger zit dan
 *  het niveau waarop de leidinggevende van X beschikbaar kwam, neemt die leidinggevende
 *  X zelf aan. (Senior → junioren nemen zelf stagiairs aan.) Geeft die leidinggevende terug. */
export function delegatedTo(s: GameState, id: string): string | null {
  const boss = BOSS[id];
  if (!boss) return null;
  return (GEN_RANK[boss] ?? 0) < s.rank ? boss : null;
}

/** Vrije plekken onder de leidinggevenden van dit type. */
export function bossRoom(s: GameState, id: string, m: Mods): number {
  const boss = BOSS[id];
  if (!boss) return 0;
  const used = CHILDREN[boss].reduce((a, k) => a + (s.gens[k] ?? 0), 0);
  return Math.max(0, Math.floor(bossSpan(boss, m) * (s.gens[boss] ?? 0) - used));
}

export type HireBlock = { kind: 'rank'; rank: number } | { kind: 'boss'; boss: string } | { kind: 'span' } | { kind: 'max'; max: number } | { kind: 'land'; by: string } | null;

/** Waarom kun je (nu) niemand van dit type aannemen? */
export function hireBlock(s: GameState, g: GeneratorDef, m: Mods): HireBlock {
  if (!rankAllows(s, g)) return { kind: 'rank', rank: GEN_RANK[g.id] };
  if (hireRoom(s, g, m) >= 1) return null;
  if (g.land && landRoom(s, g) < 1) return { kind: 'land', by: g.land.by };
  const max = genCap(s, g);
  if (max !== null) return { kind: 'max', max };
  const boss = BOSS[g.id];
  if (boss && (GEN_RANK[boss] ?? 0) <= s.rank) return { kind: 'boss', boss };
  return { kind: 'span' };
}

export function promotionCost(s: GameState, m: Mods): number | null {
  const next = RANKS[s.rank + 1];
  return next ? next.cost * m.rankCost : null;
}

/** Functie-eis: zoveel paraafjes/s moet je organisatie aantoonbaar draaien voor de volgende functie. */
export function promotionPps(s: GameState, m: Mods): number | null {
  const next = RANKS[s.rank + 1];
  return next ? (next.pps ?? 0) * m.rankCost : null;
}

/** Voldoe je aan alle functie-eisen voor de volgende functie? */
export function canPromote(s: GameState, m: Mods, pps?: number): boolean {
  const cost = promotionCost(s, m);
  const need = promotionPps(s, m);
  if (cost === null || need === null || s.res.paraaf < cost || s.formatie > 0) return false;
  return (pps ?? computeRates(s, m).basePps) >= need;
}
