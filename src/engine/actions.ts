import { EVENT_BY_ID, EVENTS } from '../data/events';
import { GENERATORS, GEN_BY_ID } from '../data/generators';
import { IN_LINE, RANKS } from '../data/hierarchy';
import { CHALLENGE_BY_ID, FORMATIE_SECONDS, META_BY_ID, REORG_NAMES, notaCost } from '../data/prestige';
import { SKILL_BY_ID, SKILLS } from '../data/skilltree';
import { FINALE_ID, UPGRADE_BY_ID } from '../data/upgrades';
import {
  canAfford,
  canPromote,
  computeMods,
  costRes,
  hireRoom,
  promotionCost,
  rankAllows,
  computeRates,
  genCost,
  genVisible,
  kabinetGain,
  maxAffordable,
  reorgGain,
  tenderTime,
  upgradeCost,
  type Mods,
  type Rates,
  bossRoom,
  challengeGoal,
  complianceTime,
  delegatedTo,
} from './formulas';
import { FORM_TYPES, newForm, newInbox, notify, zeroRes } from './state';
import { INBOX_CAP, MEDIA, SUBJECTS, itemResource, mediaLevel } from '../data/inbox';
import type { Cost, GameState, ResId, UpgradeDef } from './types';

const pay = (s: GameState, c: Cost) => {
  for (const k in c) s.res[k as ResId] -= c[k as ResId]!;
};

// ── Inkomstenbronnen (alleen voor weergave: waar komen je paraafjes vandaan?) ──
export type IncomeSource = 'stempel' | 'post' | 'medewerkers' | 'events';
/** Lopende totalen in paraaf-equivalent. Andere resources tellen naar productieverhouding. */
export const income: Record<IncomeSource, number> = { stempel: 0, post: 0, medewerkers: 0, events: 0 };
let source: IncomeSource = 'medewerkers';
let ppsRef: Record<ResId, number> | null = null;
export function setIncomePps(p: Record<ResId, number>) {
  ppsRef = p;
}
export function withSource<T>(src: IncomeSource, fn: () => T): T {
  const prev = source;
  source = src;
  try {
    return fn();
  } finally {
    source = prev;
  }
}

export function gain(s: GameState, r: ResId, amount: number) {
  if (!(amount > 0)) return;
  if (r === 'paraaf') income[source] += amount;
  else if (ppsRef && ppsRef[r] > 0 && r !== 'archief') income[source] += (amount * ppsRef.paraaf) / ppsRef[r];
  s.res[r] += amount;
  s.resRun[r] += amount;
  s.resLife[r] += amount;
}

// ── Stempelen ──────────────────────────────────────────────────────────
export const FLOW_WINDOW = 0.8;
export const FLOW_MAX = 40;
export const flowMult = (n: number) => 1 + Math.min(n, FLOW_MAX) / FLOW_MAX;

export function stamp(s: GameState, rates: Rates, now = s.stats.playTime): ReturnType<typeof stampInner> {
  return withSource('stempel', () => stampInner(s, rates, now));
}

function stampInner(s: GameState, rates: Rates, now: number): { value: number; completed: boolean; bonus: number; flow: number } {
  if (s.formatie > 0 || rates.mods.click === 0) return { value: 0, completed: false, bonus: 0, flow: 0 };
  // Werkflow: snel achter elkaar stempelen bouwt een vermenigvuldiger op (max ×2).
  s.flow.n = now - s.flow.last <= FLOW_WINDOW ? s.flow.n + 1 : 0;
  s.flow.last = now;
  if (s.flow.n > s.stats.bestFlow) s.stats.bestFlow = s.flow.n;
  const v = rates.clickValue * flowMult(s.flow.n);
  gain(s, 'paraaf', v);
  s.stats.clicks += 1;
  s.form.filled += 1;
  let bonus = 0;
  let completed = false;
  if (s.form.filled >= s.form.boxes) {
    completed = true;
    bonus = v * s.form.boxes * rates.mods.formBonus;
    gain(s, 'paraaf', bonus);
    s.stats.forms += 1;
    s.form = newForm(s.form.serial + 1);
  }
  return { value: v, completed, bonus, flow: s.flow.n };
}

export function formName(s: GameState) {
  return FORM_TYPES[s.form.type]?.name ?? 'Formulier';
}

// ── Medewerkers ────────────────────────────────────────────────────────
export function buyAmountFor(s: GameState, id: string, m: Mods, amount = s.settings.buyAmount): number {
  const g = GEN_BY_ID[id];
  const owned = s.gens[id] ?? 0;
  const room = hireRoom(s, g, m);
  if (amount === -1) return Math.max(1, Math.min(room, maxAffordable(g, owned, s.res[costRes(g)], m)));
  return Math.max(1, Math.min(amount, room));
}

export function canBuyGen(s: GameState, id: string): boolean {
  const g = GEN_BY_ID[id];
  return genVisible(s, g) && rankAllows(s, g) && (g.tender === 0 || !!s.tenderDone[id]) && s.formatie <= 0 && !delegatedTo(s, id);
}

/** Aandeel van je productie dat (extra, gratis) naar het formatiebudget van je leidinggevenden gaat. */
export const TEAM_BUDGET_SHARE = 0.25;

/** Gedelegeerd aannemen: leidinggevenden vullen zelf hun team aan, van hun eigen
 *  formatiebudget. Dat groeit mee met je productie maar gaat niet van jouw paraafjes af:
 *  niet jouw probleem. Telt nooit mee in jouw span. */
export function delegateHires(s: GameState, m: Mods, dt = 0.5, pps = 0): void {
  if (s.formatie > 0) return;
  // Een vacature voor een laag die je al hebt overgedragen zet je team zelf uit (jij ziet die laag niet meer).
  for (const g of GENERATORS) if (g.tender > 0 && delegatedTo(s, g.id)) startTender(s, g.id, m);
  // Wie het meeste oplevert eerst: anders vullen de goedkoopste collega's alle plekken onder een leidinggevende.
  const todo = GENERATORS.filter((g) => delegatedTo(s, g.id) && genVisible(s, g) && (g.tender === 0 || s.tenderDone[g.id]) && bossRoom(s, g.id, m) > 0).sort((a, b) => b.baseProd - a.baseProd);
  if (!todo.length) {
    s.teamBudget = 0; // niets te doen: niet oppotten
    return;
  }
  // Ondergrens: ook als je productie nog klein is, nemen ze om de paar seconden iemand aan.
  const cheapest = Math.min(...todo.map((g) => genCost(g, s.gens[g.id] ?? 0, 1, m)));
  const accrual = Math.max(pps * TEAM_BUDGET_SHARE, Math.min(cheapest / 1.5, 25));
  s.teamBudget = Math.min(s.teamBudget + accrual * dt, Math.max(pps * 120, cheapest * 2));
  const share = s.teamBudget / todo.length;
  for (const g of todo) {
    const owned = s.gens[g.id] ?? 0;
    const n = Math.min(bossRoom(s, g.id, m), maxAffordable(g, owned, share, m));
    if (n <= 0) continue;
    s.teamBudget -= genCost(g, owned, n, m);
    s.gens[g.id] = owned + n;
  }
}

export function buyGen(s: GameState, id: string, m: Mods, amount = 1): number {
  const g = GEN_BY_ID[id];
  if (!g || !canBuyGen(s, id)) return 0;
  const owned = s.gens[id] ?? 0;
  const r = costRes(g);
  const room = hireRoom(s, g, m);
  const n = Math.min(room, amount === -1 ? maxAffordable(g, owned, s.res[r], m) : amount);
  if (n <= 0) return 0;
  const cost = genCost(g, owned, n, m);
  if (cost > s.res[r]) return 0;
  const first = isFirstRun(s) && s.inbox.seq === 0;
  s.res[r] -= cost;
  s.gens[id] = owned + n;
  if (first) {
    // Je eerste collega: samen het inwerkprogramma doornemen opent het postvak.
    s.inbox.seq += 1;
    s.inbox.items.unshift({ id: s.inbox.seq, action: 0, subject: 0, res: 'paraaf', special: 'inwerk' });
    s.inbox.nextIn = 12;
  }
  return n;
}

export function startTender(s: GameState, id: string, m: Mods): boolean {
  const g = GEN_BY_ID[id];
  if (!g || s.tenderDone[id] || s.tenderLeft[id] !== undefined || g.tender === 0) return false;
  if (!genVisible(s, g)) return false;
  s.tenderLeft[id] = tenderTime(g, m);
  return true;
}

/** Doorgroeien naar de volgende functie. */
export function promote(s: GameState, m: Mods): boolean {
  const cost = promotionCost(s, m);
  if (cost === null || !canPromote(s, m)) return false;
  s.res.paraaf -= cost;
  s.rank += 1;
  s.stats.promotions += 1;
  notify(s, `Gefeliciteerd! U bent benoemd tot ${RANKS[s.rank].name}. ${RANKS[s.rank].flavor}`, 'achievement');
  return true;
}

// ── Postvak ────────────────────────────────────────────────────────────
export function inboxValue(s: GameState, rates: Rates, res: ResId, combo: number): number {
  const lvl = MEDIA[mediaLevel(s)];
  const comboMult = 1 + Math.min(combo, 20) * 0.05; // max ×2
  const base = res === 'paraaf' ? Math.max(rates.clickValue * 3, rates.pps.paraaf * lvl.secs) : Math.max(1, rates.pps[res] * lvl.secs);
  return base * rates.mods.inboxValue * comboMult;
}

const isFirstRun = (s: GameState) => s.reorgs === 0 && s.kabinetten === 0 && !Object.values(s.gens).some((n) => n > 0);

export function spawnMail(s: GameState, rand = Math.random) {
  if (s.inbox.items.length >= INBOX_CAP) return;
  const action = Math.floor(rand() * 3) as 0 | 1 | 2;
  s.inbox.seq += 1;
  s.inbox.items.push({ id: s.inbox.seq, action, subject: Math.floor(rand() * SUBJECTS[action].length), res: itemResource(s.phase, rand) });
}

/** Handel het oudste stuk af. Retourneert de opbrengst (0 = fout). */
export function handleMail(s: GameState, action: 0 | 1 | 2, rates: Rates): { ok: boolean; value: number; res: ResId } | null {
  return withSource('post', () => handleMailInner(s, action, rates));
}

function handleMailInner(s: GameState, action: 0 | 1 | 2, rates: Rates): { ok: boolean; value: number; res: ResId } | null {
  const item = s.inbox.items[0];
  if (!item || s.formatie > 0) return null;
  s.inbox.items.shift();
  if (item.special === 'inwerk' && item.action === action) {
    s.upgrades.x_inwerk = true;
    notify(s, 'Je stagiair is ingewerkt! Stagiairs zijn 3× zo productief. De post doen jullie voortaan samen.', 'achievement');
  }
  if (item.action !== action) {
    s.inbox.combo = 0;
    s.stats.mailWrong += 1;
    s.inbox.returning.push({ item, left: 15 });
    return { ok: false, value: 0, res: item.res };
  }
  const v = inboxValue(s, rates, item.res, s.inbox.combo);
  s.inbox.combo += 1;
  s.inbox.handled += 1;
  s.stats.mailHandled += 1;
  gain(s, item.res, v);
  return { ok: true, value: v, res: item.res };
}

export function tickInbox(s: GameState, dt: number, rates: Rates, rand = Math.random) {
  const ib = s.inbox;
  const lvl = MEDIA[mediaLevel(s)];
  // Allereerste ronde: het postvak gaat pas open met je eerste collega (zie buyGen).
  if (ib.seq === 0 && isFirstRun(s)) return;
  ib.nextIn -= dt * rates.mods.inboxRate;
  while (ib.nextIn <= 0) {
    spawnMail(s, rand);
    ib.nextIn += lvl.every * (0.6 + rand() * 0.8);
  }
  if (ib.returning.length) {
    for (const r of ib.returning) r.left -= dt;
    for (const r of ib.returning.filter((x) => x.left <= 0)) if (ib.items.length < INBOX_CAP) ib.items.push(r.item);
    ib.returning = ib.returning.filter((x) => x.left > 0);
  }
  // Hoe lang ligt het bovenste stuk er al? (Het secretariaat laat het voor jou liggen.)
  const front = ib.items[0];
  if (!front) {
    ib.frontId = -1;
    ib.frontAge = 0;
  } else if (front.id === ib.frontId) {
    ib.frontAge += dt;
    if (ib.frontAge > s.stats.longestWait) s.stats.longestWait = ib.frontAge;
  } else {
    ib.frontId = front.id;
    ib.frontAge = 0;
  }
  if (rates.mods.inboxAuto > 0 && ib.items.length > 1) {
    ib.autoAcc += rates.mods.inboxAuto * dt;
    let n = Math.floor(ib.autoAcc);
    ib.autoAcc -= n;
    // Deque: jij werkt van voren (oudste eerst), de automatisering van achteren (nieuwste eerst).
    // Zo verdwijnt het stuk dat jij bovenaan ziet nooit onder je handen vandaan.
    while (n-- > 0 && ib.items.length > 1) {
      const it = ib.items.pop()!;
      gain(s, it.res, inboxValue(s, rates, it.res, 0));
      ib.handled += 1;
      s.stats.mailHandled += 1;
    }
  } else if (ib.items.length <= 1) ib.autoAcc = 0;
}

// ── Upgrades ───────────────────────────────────────────────────────────
/**
 * Waar staat een innovatie in de boom?
 * - hidden: je hebt nog geen enkele vereiste (of de startvoorwaarde klopt nog niet)
 * - teaser: je hebt een deel van de vereisten: je weet dát er iets is, niet wat
 * - locked: alle vereisten binnen, maar je mist de functie (of fase)
 * - available: je kunt hem doorvoeren (als je het kunt betalen)
 */
export type UpgradeState = 'owned' | 'available' | 'locked' | 'teaser' | 'hidden';
export function upgradeState(s: GameState, u: UpgradeDef): UpgradeState {
  if (s.upgrades[u.id]) return 'owned';
  const req = u.requires ?? [];
  const have = req.filter((r) => s.upgrades[r] && !(s.compliance[r] > 0)).length;
  if (req.length && have === 0) return 'hidden';
  if (have < req.length) return 'teaser';
  if (u.unlock && !u.unlock(s)) return req.length && u.lockText ? 'locked' : 'hidden';
  if (u.rank !== undefined && s.rank < u.rank) {
    // Startpunten van een tak verschijnen pas als je één promotie van het mandaat af zit.
    return req.length || s.rank >= u.rank - 1 ? 'locked' : 'hidden';
  }
  return 'available';
}

export function upgradeAvailable(s: GameState, u: UpgradeDef): boolean {
  return upgradeState(s, u) === 'available';
}

export function upgradeBlocked(s: GameState, u: UpgradeDef): string | null {
  if (s.activeChallenge === 'c_demissionair' && u.kind !== 'generator' && u.kind !== 'klik') return 'Demissionair: alleen lopende zaken.';
  if (s.formatie > 0) return 'Formatie: alleen lopende zaken.';
  return null;
}

export function buyUpgrade(s: GameState, id: string, m: Mods): boolean {
  const u = UPGRADE_BY_ID[id];
  if (!u || !upgradeAvailable(s, u) || upgradeBlocked(s, u)) return false;
  const c = upgradeCost(u, m);
  if (!canAfford(s, c)) return false;
  pay(s, c);
  s.upgrades[id] = true;
  // Een nieuwe tool (eerste tier) moet eerst door compliance. Gaat vanzelf.
  if (u.kind === 'tool' && !u.requires?.length && complianceTime(m) > 0) {
    s.compliance[id] = complianceTime(m);
    notify(s, `${u.name} aangeschaft! Eerst nog even het compliance-traject door (DPIA, BIO-toets, CIO-office). Dat gaat vanzelf.`, 'info');
  }
  if (id === FINALE_ID) {
    s.ended = true;
    s.endSeen = false;
  }
  return true;
}

// ── Gebeurtenissen ─────────────────────────────────────────────────────
export function pickEvent(s: GameState, dep: number, m: Mods, rand = Math.random): string | null {
  const pool = EVENTS.filter((e) => e.when(s, dep) && (e.good || !m.noOutage));
  const total = pool.reduce((a, e) => a + e.weight, 0);
  let r = rand() * total;
  for (const e of pool) {
    r -= e.weight;
    if (r <= 0) return e.id;
  }
  return pool[0]?.id ?? null;
}

/** Voert het effect van een event uit (klik of automatisch). */
export function resolveEvent(s: GameState, id: string, rates: Rates, auto = false) {
  return withSource('events', () => resolveEventInner(s, id, rates, auto));
}

function resolveEventInner(s: GameState, id: string, rates: Rates, auto: boolean) {
  const p = rates.mods.eventPower;
  const ev = EVENT_BY_ID[id];
  switch (id) {
    case 'kamervraag':
      s.buffs.push({ id: 'kamervraag', label: 'Kamervraag beantwoord ×7', left: 30 * p, total: 30 * p, all: 7 });
      break;
    case 'woo': {
      const g = Math.min(s.res.paraaf * 0.15 + 13, rates.pps.paraaf * 600) * p;
      gain(s, 'paraaf', g);
      break;
    }
    case 'formulier':
      gain(s, 'paraaf', (rates.pps.paraaf * 60 + rates.clickValue * 50) * p);
      break;
    case 'heidag':
      s.buffs.push({ id: 'heidag', label: 'Heidag: overleg ×10', left: 60 * p, total: 60 * p, res: { overleg: 10 } });
      break;
    case 'kerst':
      s.buffs.push({ id: 'kerst', label: 'Kerstpakket ×3', left: 60 * p, total: 60 * p, all: 3 });
      break;
    case 'gerucht':
      s.buffs.push({ id: 'gerucht', label: 'Iedereen heeft een nieuwe naam', left: 30, total: 30, shuffle: true });
      gain(s, 'overleg', rates.pps.overleg * 120 * p + 10);
      gain(s, 'notulen', rates.pps.notulen * 120 * p);
      break;
    case 'storing':
      s.stats.ticketsFiled += 1;
      notify(s, `Ticket #${Math.floor(100000 + Math.random() * 899999)} aangemaakt. Verwachte reactietijd: 6–8 weken. Uw ticket is belangrijk voor ons.`, 'bad');
      return; // telt niet als opgepakt event
    case 'voorwaarden':
      s.buffs.push({ id: 'voorwaarden', label: 'Nieuwe voorwaarden: +10% afdracht', left: 60, total: 60, cut: 0.1 });
      return;
  }
  if (ev?.good) {
    s.stats.eventsClicked += 1;
    if (auto) notify(s, `Stemvork: "${ev.title}" automatisch afgehandeld.`, 'event');
  }
}

export function clickEvent(s: GameState) {
  if (!s.event) return;
  const id = s.event.id;
  s.event = null;
  resolveEvent(s, id, computeRates(s));
}

/** Wordt aangeroepen als een event verschijnt. */
export function spawnEvent(s: GameState, rates: Rates, rand = Math.random) {
  const id = pickEvent(s, rates.dep, rates.mods, rand);
  if (!id) return;
  if (id === 'storing') {
    s.buffs.push({ id: 'storing', label: 'MegaSoft-storing ×0,5', left: 20, total: 20, all: 0.5 });
    s.stats.outagesSurvived += 1;
  }
  if (id === 'kamervraag' && rates.mods.eventAuto) {
    resolveEvent(s, id, rates, true);
    return;
  }
  s.event = { id, left: id === 'voorwaarden' ? 20 : 13, x: 0.3 + rand() * 0.45, y: 0.2 + rand() * 0.45 };
}

export function expireEvent(s: GameState, rates: Rates) {
  if (!s.event) return;
  // De voorwaarden worden ook zonder klik geaccepteerd. Zo werkt dat.
  if (s.event.id === 'voorwaarden') resolveEvent(s, 'voorwaarden', rates);
  s.event = null;
}

// ── Prestige ───────────────────────────────────────────────────────────
export function resetRun(s: GameState, m?: Mods) {
  s.stats.bestRun = Math.max(s.stats.bestRun ?? 0, s.resRun.paraaf);
  s.res = zeroRes();
  s.resRun = zeroRes();
  s.gens = {};
  s.tenderDone = {};
  s.tenderLeft = {};
  s.compliance = {};
  s.teamBudget = 0;
  s.autoBudget = 0;
  s.upgrades = {};
  s.phase = 1;
  s.buffs = [];
  s.event = null;
  s.stats.runTime = 0;
  s.form = newForm(s.form.serial + 1);
  s.floors = 1;
  s.rank = 0;
  s.inbox = newInbox();
  const mods = m ?? computeMods(s);
  if (mods.startBoost) applyStartBoost(s);
  applySkillStart(s, mods);
}

/** Functiehuis: begin de ronde met medewerkers en innovaties. */
export function applySkillStart(s: GameState, m: Mods) {
  for (const id in m.startGens) {
    s.gens[id] = Math.max(s.gens[id] ?? 0, m.startGens[id]);
    if (GEN_BY_ID[id]?.tender) s.tenderDone[id] = true;
  }
  for (const id of m.keepUpgrades) if (UPGRADE_BY_ID[id]) s.upgrades[id] = true;
}

/** Doorstartregeling: voorsprong aan het begin van een run (ook na de formatie). */
export function applyStartBoost(s: GameState) {
  if (s.resRun.paraaf >= 1e6) return;
  gain(s, 'paraaf', 1e6 - s.resRun.paraaf);
  s.rank = Math.max(s.rank, 5);
  for (const g of GENERATORS) if (g.phase <= 2) s.tenderDone[g.id] = true;
}

export function reorganize(s: GameState): number {
  const m = computeMods(s);
  const n = reorgGain(s, m);
  if (n <= 0) return 0;
  s.sv += n;
  s.svTotal += n;
  s.reorgs += 1;
  if (s.stats.bestRunTime === 0 || s.stats.runTime < s.stats.bestRunTime) s.stats.bestRunTime = s.stats.runTime;
  resetRun(s);
  const name = REORG_NAMES[(s.reorgs - 1) % REORG_NAMES.length];
  notify(s, `Reorganisatie afgerond. Je afdeling heet nu "${name}". +${n} schaalverhogingen.`, 'info');
  return n;
}

export function skillState(s: GameState, id: string, m: Mods): 'owned' | 'available' | 'locked' | 'hidden' {
  const n = SKILL_BY_ID[id];
  if (!m.branches.has(n.branch)) return 'hidden';
  if (s.skills[id]) return 'owned';
  const reqOk = n.requires.every((r) => r.split('|').some((x) => s.skills[x]));
  return reqOk ? 'available' : 'locked';
}

export function buySkill(s: GameState, id: string): boolean {
  const m = computeMods(s);
  const n = SKILL_BY_ID[id];
  if (!n || skillState(s, id, m) !== 'available' || s.sv < n.cost) return false;
  s.sv -= n.cost;
  s.skills[id] = true;
  // Startbonussen (medewerkers, innovaties) krijg je meteen, niet pas na de volgende reorganisatie.
  if (s.formatie <= 0) applySkillStart(s, computeMods(s));
  return true;
}

/** Herbeoordeling: alle punten terug, maar de run begint opnieuw. */
export function respec(s: GameState) {
  const refund = SKILLS.filter((n) => s.skills[n.id]).reduce((a, n) => a + n.cost, 0);
  if (refund === 0) return;
  const g = reorgGain(s, computeMods(s));
  s.sv += refund + g;
  s.svTotal += g;
  s.skills = {};
  resetRun(s);
  notify(s, `Herbeoordeling afgerond. ${refund} schaalverhogingen opnieuw toe te kennen.`, 'info');
}

export function kabinetswissel(s: GameState): number {
  const n = kabinetGain(s);
  if (n <= 0) return 0;
  s.ca += n;
  s.caTotal += n;
  s.kabinetten += 1;
  s.sv = 0;
  s.svTotal = 0;
  s.skills = {};
  s.activeChallenge = null;
  resetRun(s);
  s.stats.bestRun = 0; // nieuwe start: bezuinigingsdoelen schalen weer vanaf hier
  const m = computeMods(s);
  s.formatie = m.skipFormatie ? 0 : FORMATIE_SECONDS;
  notify(s, `Het kabinet is gevallen. Er wordt geformeerd. +${n} coalitieakkoord${n === 1 ? '' : 'en'}.`, 'info');
  return n;
}

/** Voorjaarsnota: herhaalbaar, steeds duurder. */
export function buyNota(s: GameState): boolean {
  const c = notaCost(s.nota);
  if (s.ca < c) return false;
  s.ca -= c;
  s.nota += 1;
  return true;
}

export function buyMeta(s: GameState, id: string): boolean {
  const d = META_BY_ID[id];
  if (!d || s.meta[id] || s.ca < d.cost) return false;
  s.ca -= d.cost;
  s.meta[id] = true;
  // Ook hier: de voorsprong geldt meteen voor de lopende ronde.
  if (s.formatie <= 0) {
    const m = computeMods(s);
    if (m.startBoost) applyStartBoost(s);
    applySkillStart(s, m);
  }
  return true;
}

export function startChallenge(s: GameState, id: string) {
  const c = CHALLENGE_BY_ID[id];
  if (!c || s.challengeDone[id] || s.reorgs < (c.minReorgs ?? 0)) return;
  const goal = challengeGoal(s, c);
  const g = reorgGain(s, computeMods(s));
  if (g > 0) {
    s.sv += g;
    s.svTotal += g;
    s.reorgs += 1;
  }
  resetRun(s);
  s.activeChallenge = id;
  s.challengeGoal = goal;
  notify(s, `Bezuinigingsronde "${CHALLENGE_BY_ID[id].name}" gestart.`, 'info');
}

export function abandonChallenge(s: GameState) {
  s.activeChallenge = null;
}

export function bezwaar(s: GameState) {
  s.bezwaren += 1;
  s.ended = false;
  s.endSeen = false;
  s.sv = 0;
  s.svTotal = 0;
  s.skills = {};
  s.activeChallenge = null;
  resetRun(s);
  s.stats.bestRun = 0;
  notify(s, 'Bezwaar ontvangen. Het wordt in behandeling genomen. Alle productie ×5.', 'info');
}

/** Kun je nog iemand aannemen die paraafjes maakt (ook een leidinggevende die mensen van je overneemt)? */
export function canStillHire(s: GameState, m: Mods): boolean {
  return GENERATORS.some((g) => IN_LINE.has(g.id) && costRes(g) === 'paraaf' && canBuyGen(s, g.id) && (g.tender === 0 || s.tenderDone[g.id]) && hireRoom(s, g, m) >= 1);
}
