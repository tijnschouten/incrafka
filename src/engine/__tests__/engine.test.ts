import { describe, expect, it } from 'vitest';
import { DIJK_BASE, DIJKEN_PER_DELTA, FABRIEK_BOOST, GEN_BY_ID, POLDERS_PER_DIJK, POLDER_BASE } from '../../data/generators';
import { SKILLS } from '../../data/skilltree';
import { UPGRADES, UPGRADE_BY_ID } from '../../data/upgrades';
import {
  handleMail, promote, spawnMail, startChallenge, tickInbox, delegateHires, canBuyGen, buyGen, buySkill, buyUpgrade, upgradeAvailable, upgradeState, kabinetswissel, reorganize, respec, stamp, startTender,
} from '../actions';
import { computeMods, firstReorgMoment, computeRates, delegatedTo, hireBlock, directReports, hireRoom, yourSpan, genCost, maxAffordable, milestoneCount, reorgGain, promotionPps, canPromote, productionBreakdown } from '../formulas';
import { fmt } from '../format';
import { evaluateOptions } from '../advice';
import { buyMeta, buyNota, canStillHire } from '../actions';
import { COSMOS, COSMOS_X, NOTA_X, notaCost } from '../../data/prestige';
import { deserialize, exportSave, hydrate, importSave, serialize } from '../save';
import { COACH_STEPS, coachAllowed } from '../../ui/coachSteps';
import { bestArchiveBuy, bestChoice, openTender } from '../../ui/best';
import { initialState } from '../state';
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID } from '../../data/achievements';
import type { GameState } from '../types';
import { tick } from '../tick';

describe('kosten', () => {
  it('bulk-kosten zijn de som van losse aankopen', () => {
    const g = GEN_BY_ID.junior;
    const m = computeMods(initialState());
    let sum = 0;
    for (let i = 0; i < 10; i++) sum += genCost(g, 5 + i, 1, m);
    expect(genCost(g, 5, 10, m)).toBeCloseTo(sum, 6);
  });
  it('maxAffordable past precies in het budget', () => {
    const g = GEN_BY_ID.stagiair;
    const m = computeMods(initialState());
    const n = maxAffordable(g, 3, 10_000, m);
    expect(genCost(g, 3, n, m)).toBeLessThanOrEqual(10_000);
    expect(genCost(g, 3, n + 1, m)).toBeGreaterThan(10_000);
  });
  it('mijlpalen', () => {
    expect(milestoneCount(4)).toBe(0);
    expect(milestoneCount(5)).toBe(1);
    expect(milestoneCount(100)).toBe(5);
  });
});

describe('spelverloop', () => {
  it('stempelen levert paraafjes en handelt formulieren af', () => {
    const s = initialState();
    const boxes = s.form.boxes;
    for (let i = 0; i < boxes; i++) stamp(s, computeRates(s));
    expect(s.stats.forms).toBe(1);
    expect(s.res.paraaf).toBeGreaterThan(boxes);
  });
  it('medewerkers produceren', () => {
    const s = initialState();
    s.res.paraaf = 1000;
    s.resRun.paraaf = 1000;
    const m = computeMods(s);
    expect(buyGen(s, 'stagiair', m, 10)).toBe(5); // jij begeleidt er 5
    const before = s.res.paraaf;
    tick(s, 10, { rand: () => 0.5 });
    expect(s.res.paraaf).toBeGreaterThan(before);
  });
  it('aanbesteding moet eerst gegund worden', () => {
    const s = initialState();
    s.res.paraaf = s.resRun.paraaf = 1e6;
    s.rank = 1;
    const m = computeMods(s);
    expect(buyGen(s, 'nietmachine', m, 1)).toBe(0);
    expect(startTender(s, 'nietmachine', m)).toBe(true);
    for (let i = 0; i < 40; i++) tick(s, 0.5, { rand: () => 0.99 });
    expect(s.tenderDone.nietmachine).toBe(true);
    expect(buyGen(s, 'nietmachine', computeMods(s), 1)).toBe(1);
  });
  it('upgrades vermenigvuldigen', () => {
    const s = initialState();
    s.stats.clicks = 10;
    s.res.paraaf = s.resRun.paraaf = 1e6;
    const before = computeRates(s).clickValue;
    expect(buyUpgrade(s, 'k_tweedestempel', computeMods(s))).toBe(true);
    expect(computeRates(s).clickValue).toBeCloseTo(before * 2, 6);
  });
  it('alle upgrade-ids zijn uniek', () => {
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(UPGRADES.length);
  });
  it('Functiehuis: vereisten, en alles is uiteindelijk te halen', () => {
    const s = initialState();
    s.sv = 1000;
    expect(buySkill(s, 'b1')).toBe(false); // eerst het aanstellingsbesluit
    expect(buySkill(s, 'root')).toBe(true);
    expect(buySkill(s, 'u2')).toBe(false); // eerst u1
    for (const id of ['u1', 'u2', 'u3', 'u4', 'b1', 'i1', 'a1']) expect(buySkill(s, id)).toBe(true);
    expect(buySkill(s, 'k1')).toBe(false); // tak nog niet ontgrendeld
    for (const n of SKILLS) for (const r of n.requires) for (const x of r.split('|')) expect(SKILLS.some((k) => k.id === x)).toBe(true);
    expect(new Set(SKILLS.map((n) => n.id)).size).toBe(SKILLS.length);
  });
  it('Functiehuis: na een reorganisatie begin je met mensen en innovaties', () => {
    const s = initialState();
    s.skills = { root: true, u1: true, i1: true, i2: true, i3: true };
    s.res.paraaf = s.resRun.paraaf = 1e12;
    expect(reorganize(s)).toBeGreaterThan(0);
    expect(s.gens.stagiair).toBe(8);
    expect(s.gens.junior).toBe(3);
    for (const id of ['x_inwerk', 'p_1', 'pa_1', 'i_koffie', 'i_flexplek']) expect(s.upgrades[id]).toBe(true);
    const m = computeMods(s);
    expect(directReports(s, m)).toBeLessThanOrEqual(yourSpan(s, m)); // past in je begeleidingsruimte
  });
  it('Functiehuis: meegroeiende versterkers', () => {
    const s = initialState();
    s.gens.stagiair = 10;
    const base = computeRates(s).pps.paraaf;
    s.skills = { u5: true };
    s.rank = 4;
    expect(computeRates(s).pps.paraaf / base).toBeCloseTo(Math.pow(1.1, 4), 3);
    s.skills = { a4: true };
    s.rank = 0;
    s.reorgs = 5;
    expect(computeRates(s).pps.paraaf / base).toBeCloseTo(1.25, 3);
  });
  it('oude save: functies uit het oude Functiehuis worden teruggegeven', () => {
    const old = { ...initialState(), skills: { root: true, b1: true, u3a: true }, sv: 3, skillTreeV: undefined };
    const s = hydrate(JSON.parse(JSON.stringify(old)));
    expect(s.skills).toEqual({});
    expect(s.sv).toBe(3 + 1 + 2 + 15);
    expect(s.skillTreeV).toBe(2);
  });
});

describe('bureaus en postvak', () => {
  it('hiërarchie: jij begeleidt 5, junioren nemen stagiairs over', () => {
    const s = initialState();
    s.res.paraaf = s.resRun.paraaf = 1e9;
    const m = computeMods(s);
    expect(yourSpan(s, m)).toBe(5);
    expect(buyGen(s, 'stagiair', m, 25)).toBe(5); // jij zit vol
    expect(buyGen(s, 'stagiair', m, 1)).toBe(0);
    expect(buyGen(s, 'junior', m, 1)).toBe(1); // neemt 4 stagiairs over
    expect(directReports(s, m)).toBe(2); // 1 junior + 1 stagiair zonder begeleider
    expect(hireRoom(s, GEN_BY_ID.stagiair, m)).toBe(3);
  });
  it('hiërarchie: je mag alleen aannemen wat onder je functie valt', () => {
    const s = initialState();
    s.res.paraaf = s.resRun.paraaf = 1e9;
    s.phase = 1;
    s.tenderDone.senior = true;
    s.gens.multiversum = 1; // ruim voldoende resultaten voor de functie-eisen
    const m = computeMods(s);
    expect(buyGen(s, 'senior', m, 1)).toBe(0);
    expect(promote(s, m)).toBe(true);
    expect(promote(s, m)).toBe(true);
    expect(s.rank).toBe(2);
    expect(buyGen(s, 'senior', m, 1)).toBe(1);
  });
  it('postvak: goed afhandelen levert op en bouwt combo, fout stuurt retour', () => {
    const s = initialState();
    const seq = [0.1, 0.5];
    let i = 0;
    spawnMail(s, () => seq[i++ % 2]);
    spawnMail(s, () => seq[i++ % 2]);
    const r = computeRates(s);
    const first = s.inbox.items[0];
    const ok = handleMail(s, first.action, r)!;
    expect(ok.ok).toBe(true);
    expect(s.res.paraaf).toBeGreaterThan(0);
    expect(s.inbox.combo).toBe(1);
    const second = s.inbox.items[0];
    const bad = handleMail(s, ((second.action + 1) % 3) as 0 | 1 | 2, r)!;
    expect(bad.ok).toBe(false);
    expect(s.inbox.combo).toBe(0);
    expect(s.inbox.returning).toHaveLength(1);
  });
  it('postvak: automatisering pakt nooit het stuk dat jij bovenaan ziet', () => {
    const s = initialState();
    s.upgrades.pa_1 = true; // secretariaat
    for (let i = 0; i < 5; i++) spawnMail(s, () => 0.3);
    const front = s.inbox.items[0].id;
    s.inbox.nextIn = 1e9;
    for (let i = 0; i < 200; i++) tickInbox(s, 0.5, computeRates(s));
    expect(s.inbox.items).toHaveLength(1);
    expect(s.inbox.items[0].id).toBe(front);
  });
  it('postvak: Achterstand is te halen met een volledig secretariaat (één stuk 10 minuten laten liggen)', () => {
    const s = initialState();
    for (const id of ['pa_1', 'pa_2', 'pa_3', 'pa_4', 'pa_5']) s.upgrades[id] = true;
    for (let i = 0; i < 5; i++) spawnMail(s, () => 0.3);
    const front = s.inbox.items[0].id;
    for (let i = 0; i < 610; i++) tickInbox(s, 1, computeRates(s));
    expect(s.inbox.items[0].id).toBe(front);
    expect(ACHIEVEMENT_BY_ID.a_vol.check(s)).toBe(true);
    expect(ACHIEVEMENT_BY_ID.a_vol.progress!(s)).toEqual([10, 10]);
    // Pak je het stuk op, dan begint de klok voor het volgende opnieuw (het record blijft staan).
    handleMail(s, s.inbox.items[0].action as 0 | 1 | 2, computeRates(s));
    tickInbox(s, 1, computeRates(s));
    expect(s.inbox.frontAge).toBeLessThan(2);
    expect(s.stats.longestWait).toBeGreaterThanOrEqual(600);
  });
  it('jubilea: elke voortgangsbalk past bij het jubileum (vol = behaald)', () => {
    const s = initialState();
    for (const a of ACHIEVEMENTS) {
      const p = a.progress?.(s);
      if (p) expect(p[0] >= p[1]).toBe(a.check(s));
    }
    s.stats.clicks = 1_200;
    s.reorgs = 15;
    expect(ACHIEVEMENT_BY_ID.a_1000klik.progress!(s)).toEqual([1_000, 1_000]);
    expect(ACHIEVEMENT_BY_ID.a_5000klik.progress!(s)).toEqual([1_200, 5_000]);
    expect(ACHIEVEMENT_BY_ID.a_reorg15.check(s)).toBe(true);
  });
  it('hiërarchie: als senior nemen je junioren zelf stagiairs aan', () => {
    const s = initialState();
    s.res.paraaf = s.resRun.paraaf = 1e9;
    expect(delegatedTo(s, 'stagiair')).toBe(null);
    s.rank = 1; // Senior Beleidsmedewerker
    expect(delegatedTo(s, 'stagiair')).toBe('junior');
    expect(delegatedTo(s, 'junior')).toBe(null);
    expect(canBuyGen(s, 'stagiair')).toBe(false);
    s.gens.junior = 3;
    const before = s.res.paraaf;
    for (let i = 0; i < 10; i++) delegateHires(s, computeMods(s), 1, 1000);
    expect(s.gens.stagiair).toBe(3 * 4); // precies tot de span van de junioren
    expect(s.res.paraaf).toBe(before); // niet jouw budget
  });
  it('vacature van een overgedragen laag zet je team zelf uit, en Ambi raadt hem niet meer aan', () => {
    const s = initialState();
    s.res.paraaf = s.resRun.paraaf = 1e9;
    s.rank = 5; // Afdelingshoofd: Nietmachine-operators vallen onder je seniors
    s.gens.senior = 2;
    expect(delegatedTo(s, 'nietmachine')).toBe('senior');
    expect(s.tenderDone.nietmachine).toBeFalsy();
    expect(openTender(s)).not.toBe('nietmachine');
    const m = computeMods(s);
    delegateHires(s, m, 1, 1000);
    expect(s.tenderLeft.nietmachine).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) tick(s, 1, { rand: () => 0.99 });
    expect(s.tenderDone.nietmachine).toBe(true);
    for (let i = 0; i < 10; i++) delegateHires(s, computeMods(s), 1, 1e5);
    expect(s.gens.nietmachine ?? 0).toBeGreaterThan(0);
  });
  it('Ambi raadt reorganiseren alleen aan als het loont, niet zodra er niets te kopen is', () => {
    const s = initialState();
    s.settings.introSeen = true;
    s.reorgs = 1;
    s.svTotal = 100;
    s.resRun.paraaf = 1e11; // +4 schaalverhogingen: ~3% bonus
    expect(bestChoice(s, computeRates(s))?.kind).not.toBe('reorg');
    s.svTotal = 10;
    s.resRun.paraaf = 1e14; // +25 schaalverhogingen: ruim 80% bonus
    expect(bestChoice(s, computeRates(s))?.kind).toBe('reorg');
  });
  it('bezuinigingsdoel schaalt mee met je beste ronde en staat vast bij de start', () => {
    const s = initialState();
    s.reorgs = 2;
    s.stats.bestRun = 1e20;
    s.resRun.paraaf = 1e12;
    startChallenge(s, 'c_demissionair');
    expect(s.activeChallenge).toBe(null); // pas vanaf de 3e reorganisatie
    startChallenge(s, 'c_thuiswerk');
    expect(s.activeChallenge).toBe('c_thuiswerk');
    expect(s.challengeGoal).toBeCloseTo(10 ** 15.6, -14); // 0,78 × exponent 20
    const goal = s.challengeGoal!;
    s.stats.bestRun = 1e30; // doel schuift niet weg
    for (let i = 0; i < 4; i++) tick(s, 1, { rand: () => 0.99 });
    expect(s.challengeGoal).toBe(goal);
  });
  it('archiefadvies kiest het gebouw dat zich het snelst terugverdient in archief', () => {
    const s = initialState();
    s.settings.introSeen = true;
    s.phase = 4;
    for (const id of ['archiefpolder', 'dossierdijk', 'formulierfabriek', 'deltawerk']) s.tenderDone[id] = true;
    s.gens.archiefpolder = 21;
    s.gens.dossierdijk = 3;
    s.res.archief = s.resRun.archief = 56;
    const r = computeRates(s);
    const buy = bestArchiveBuy(s, r);
    expect(buy?.id).not.toBe('archiefpolder'); // 21 polders: de duurste manier om archief te maken
    expect(buy!.wait).toBe(0);
    expect(buy!.payback).toBeGreaterThan(0);
  });
  it('archiefpolders passen alleen achter dijken, dijken alleen achter Deltawerken', () => {
    const s = initialState();
    s.phase = 4;
    for (const id of ['archiefpolder', 'dossierdijk', 'formulierfabriek', 'deltawerk']) s.tenderDone[id] = true;
    s.res.archief = s.resRun.archief = 1e9;
    const m = computeMods(s);
    expect(buyGen(s, 'archiefpolder', m, 100)).toBe(POLDER_BASE);
    expect(hireBlock(s, GEN_BY_ID.archiefpolder, m)).toEqual({ kind: 'land', by: 'dossierdijk' });
    expect(buyGen(s, 'dossierdijk', m, 1)).toBe(1);
    expect(buyGen(s, 'archiefpolder', m, 100)).toBe(POLDERS_PER_DIJK);
    expect(buyGen(s, 'dossierdijk', m, 100)).toBe(DIJK_BASE - 1);
    expect(buyGen(s, 'deltawerk', m, 1)).toBe(1);
    expect(buyGen(s, 'dossierdijk', m, 100)).toBe(DIJKEN_PER_DELTA);
  });
  it('de Formulierfabriek maakt zelf niets, maar vult je polders sneller', () => {
    const s = initialState();
    s.phase = 4;
    s.gens.archiefpolder = 5;
    const before = computeRates(s).genProd.archiefpolder;
    s.gens.formulierfabriek = 2;
    const r = computeRates(s);
    expect(r.genProd.formulierfabriek).toBe(0);
    expect(r.genProd.archiefpolder).toBeCloseTo(before * (1 + 2 * FABRIEK_BOOST), 9);
  });
  it('nieuwe tool werkt pas na het compliance-traject', () => {
    const s = initialState();
    s.phase = 2;
    s.res.paraaf = s.resRun.paraaf = 1e7;
    s.res.overleg = s.resRun.overleg = 1e4;
    expect(buyUpgrade(s, 't_kantlijn_0', computeMods(s))).toBe(true);
    expect(computeMods(s).autoClick).toBe(0);
    expect(upgradeAvailable(s, UPGRADE_BY_ID.t_kantlijn_1)).toBe(false);
    for (let i = 0; i < 100; i++) tick(s, 1, { rand: () => 0.99 });
    expect(s.compliance.t_kantlijn_0).toBeUndefined();
    expect(computeMods(s).autoClick).toBeGreaterThan(0);
  });
  it('eerste collega opent het postvak met het inwerkprogramma', () => {
    const s = initialState();
    s.res.paraaf = s.resRun.paraaf = 100;
    tickInbox(s, 60, computeRates(s));
    expect(s.inbox.items).toHaveLength(0); // nog geen post zonder collega's
    expect(buyGen(s, 'stagiair', computeMods(s), 1)).toBe(1);
    expect(s.inbox.items[0].special).toBe('inwerk');
    const before = computeRates(s).genProd.stagiair;
    handleMail(s, 0, computeRates(s));
    expect(s.upgrades.x_inwerk).toBe(true);
    expect(computeRates(s).genProd.stagiair).toBeCloseTo(before * 3, 6);
  });
  it('leidinggevenden werven ook met weinig productie binnen een paar seconden', () => {
    const s = initialState();
    s.rank = 1;
    s.gens.junior = 1;
    for (let i = 0; i < 20; i++) delegateHires(s, computeMods(s), 0.5, 0.1);
    expect(s.gens.stagiair).toBe(4);
  });
  it('vendor lock-in: zelf hosten helpt niet', () => {
    const s = initialState();
    s.skills.a3 = true; // Zelf Hosten
    expect(computeRates(s).cut).toBe(0);
    s.activeChallenge = 'c_vendorlock';
    expect(computeRates(s).cut).toBeCloseTo(0.6, 6);
  });
  it('doorgroeien en innovaties gaan nooit automatisch, ook niet met Tandwiel of Snel Bouwen', () => {
    const s = initialState();
    s.upgrades.t_vliegwiel_2 = true;
    s.skills.i5 = true; // Snel Bouwen
    s.settings.autobuyGens = true;
    s.gens.multiversum = 1; // ruim voldoende resultaten voor de functie-eisen
    s.res.paraaf = s.resRun.paraaf = 1e15;
    for (let i = 0; i < 10; i++) tick(s, 0.5, { rand: () => 0.99 });
    expect(s.rank).toBe(0);
    expect(s.upgrades.i_koffie).toBeUndefined();
  });
  it('Tandwiel werft zelf aan zonder jouw paraafjes te gebruiken', () => {
    const s = initialState();
    s.upgrades.t_vliegwiel_2 = true;
    s.settings.autobuyGens = true;
    s.gens.junior = 1;
    s.gens.stagiair = 2;
    s.gens.multiversum = 1; // productie, dus een Tandwiel-budget
    s.res.paraaf = s.resRun.paraaf = 1e6;
    const before = s.res.paraaf;
    const people = () => (s.gens.junior ?? 0) + (s.gens.stagiair ?? 0);
    const n0 = people();
    for (let i = 0; i < 40; i++) tick(s, 0.5, { rand: () => 0.99 });
    expect(people()).toBeGreaterThan(n0);
    expect(s.res.paraaf).toBeGreaterThanOrEqual(before); // alleen inkomsten erbij, niets afgeschreven
  });
  it('doorgroeien vraagt aantoonbare resultaten, niet alleen paraafjes', () => {
    const s = initialState();
    s.res.paraaf = s.resRun.paraaf = 1e9;
    expect(promote(s, computeMods(s))).toBe(false); // geen productie
    s.gens.stagiair = 5;
    s.gens.junior = 5;
    const m = computeMods(s);
    m.all = 100;
    expect(promote(s, m)).toBe(true);
    expect(s.rank).toBe(1);
  });
  it('innovatieboom: je ziet een innovatie pas als je een vereiste hebt', () => {
    const s = initialState();
    const ex = UPGRADE_BY_ID.i_excel; // vereist Postvakje IN/UIT én Doorslagpapier
    expect(upgradeState(s, ex)).toBe('hidden');
    s.upgrades.i_postvak = true;
    expect(upgradeState(s, ex)).toBe('teaser');
    s.upgrades.k_doorslag = true;
    expect(upgradeState(s, ex)).toBe('available');
    // Functie-eis: Stempel met Dubbele Ontgrendeling vraagt rang 2
    expect(upgradeState(s, UPGRADE_BY_ID.k_dubbel)).toBe('locked');
    s.rank = 2;
    expect(upgradeState(s, UPGRADE_BY_ID.k_dubbel)).toBe('available');
  });
  it('innovatieboom: elke vereiste bestaat en elke tak heeft een startpunt', () => {
    for (const u of UPGRADES) for (const r of u.requires ?? []) expect(UPGRADE_BY_ID[r], `${u.id} → ${r}`).toBeDefined();
    const branches = new Set(UPGRADES.filter((u) => u.branch).map((u) => u.branch));
    for (const b of branches) expect(UPGRADES.some((u) => u.branch === b && !u.requires?.length), b).toBe(true);
  });
  it('vol zitten is niet vastzitten: een leidinggevende kan nog mensen van je overnemen', () => {
    const s = initialState();
    s.rank = 3; // Coördinerend Strategisch Senior Beleidsmedewerker (screenshot)
    s.gens = { stagiair: 42, junior: 13, nietmachine: 9, senior: 5 };
    s.res.paraaf = s.resRun.paraaf = s.resLife.paraaf = 5e5;
    for (const id of ['stagiair', 'junior', 'nietmachine', 'senior']) s.tenderDone[id] = true;
    const m = computeMods(s);
    expect(directReports(s, m)).toBeGreaterThanOrEqual(yourSpan(s, m)); // je zit vol
    expect(canStillHire(s, m)).toBe(true);
  });
  it('uitsplitsing van de productie: medewerkers × bonussen = productie', () => {
    const s = initialState();
    s.phase = 2;
    s.gens.stagiair = 10;
    s.gens.werkgroep = 5;
    s.resRun.overleg = 1e9;
    const r = computeRates(s);
    const b = productionBreakdown(s, r);
    const prod = b.factors.filter((f) => f.on === 'paraaf').reduce((p, f) => p * f.x, b.staff);
    expect(prod).toBeCloseTo(r.pps.paraaf);
    const ovl = b.factors.find((f) => f.res === 'overleg')!;
    expect(ovl.x).toBeGreaterThan(1);
    expect(ovl.next).toBeGreaterThan(ovl.x);
  });
  it('overleggen hebben een maximum dat meegroeit met je functie', () => {
    const s = initialState();
    s.rank = 3; // werkgroepen komen vrij bij functie 3
    s.phase = s.maxPhase = 2;
    s.tenderDone.werkgroep = true;
    s.res.paraaf = s.resRun.paraaf = s.resLife.paraaf = 1e30;
    const m = computeMods(s);
    expect(buyGen(s, 'werkgroep', m, 100)).toBe(10);
    expect(buyGen(s, 'werkgroep', m, 1)).toBe(0);
    s.rank = 5;
    expect(buyGen(s, 'werkgroep', computeMods(s), 100)).toBe(10);
    expect(hireRoom(s, GEN_BY_ID.deltawerk, m)).toBe(Infinity); // Deltawerken hebben geen maximum
  });
  it('de memo over de eerste reorganisatie komt alleen bij een loonde eerste keer', () => {
    const s = initialState();
    s.settings.introSeen = true;
    expect(firstReorgMoment(s, computeRates(s))).toBe(false);
    s.resRun.paraaf = s.resLife.paraaf = 1e13;
    expect(firstReorgMoment(s, computeRates(s))).toBe(true);
    s.settings.reorgMemoSeen = true;
    expect(firstReorgMoment(s, computeRates(s))).toBe(false);
    s.settings.reorgMemoSeen = false;
    s.reorgs = 1;
    expect(firstReorgMoment(s, computeRates(s))).toBe(false);
  });
  it('uitleg: eerst stempelen, dan aannemen, en weg zodra je het gedaan hebt', () => {
    const step = (st: ReturnType<typeof initialState>) => {
      const r = computeRates(st);
      if (!coachAllowed(st, r)) return null;
      return COACH_STEPS.find((c) => !c.done(st) && c.when(st, r))?.id ?? null;
    };
    const s = initialState();
    s.settings.introSeen = true;
    s.res.paraaf = s.resLife.paraaf = 20;
    expect(step(s)).toBe(null); // nog niet gestempeld: daar is de stempel-aanwijzing voor
    s.stats.clicks = 12;
    expect(step(s)).toBe('hire');
    s.gens.stagiair = 1;
    expect(step(s)).not.toBe('hire');
    s.settings.coachOff = true;
    expect(step(s)).toBe(null);
  });
  it('een vacature die je kunt uitzetten is de beste keuze, tot je hem uitzet', () => {
    const s = initialState();
    s.rank = 1; // nietmachine-operators mogen vanaf functie 1
    s.gens.stagiair = 5;
    s.res.paraaf = s.resRun.paraaf = s.resLife.paraaf = 2000;
    const tender = openTender(s);
    expect(tender).not.toBe(null);
    expect(bestChoice(s, computeRates(s))?.kind).toBe('tender');
    s.settings.assistantOff = true; // zonder hulp spelen: geen advies
    expect(bestChoice(s, computeRates(s))).toBe(null);
    s.settings.assistantOff = false;
    startTender(s, tender!, computeMods(s));
    expect(openTender(s)).not.toBe(tender);
  });
  it('Ambi raadt geen innovatie aan zolang het tabblad Innovaties nog niet zichtbaar is', () => {
    const s = initialState();
    s.stats.clicks = 200;
    s.stats.playTime = 60;
    s.gens.stagiair = 1;
    s.res.paraaf = s.resRun.paraaf = s.resLife.paraaf = 40;
    const r = computeRates(s);
    // zonder die regel zou er wel een innovatie tussen zitten
    expect(evaluateOptions(s, r, { includeUnaffordable: true }).some((o) => o.kind === 'upg' && o.wait < 120)).toBe(true);
    const b = bestChoice(s, r);
    expect(b?.kind === 'pick' && b.pick.kind === 'upg').toBe(false);
  });
  it('heb je genoeg gespaard voor de beste koop, dan blijft dat de beste koop', () => {
    const s = initialState();
    s.settings.introSeen = true;
    s.rank = 1;
    s.stats.clicks = 300;
    s.gens = { stagiair: 12, junior: 2 } as GameState['gens'];
    s.upgrades = { k_tweedestempel: true } as GameState['upgrades'];
    s.res.paraaf = s.resRun.paraaf = 0;
    s.resLife.paraaf = 10_000;
    s.tenderDone.nietmachine = true;
    let saved: string | null = null;
    let checked = 0;
    for (let i = 0; i < 1200; i++) {
      tick(s, 0.5);
      s.stats.playTime += 0.5;
      const b = bestChoice(s, computeRates(s));
      const key = b?.kind === 'pick' ? `${b.pick.kind}:${b.pick.id}` : null;
      if (saved) {
        expect(key).toBe(saved);
        checked++;
      } else if (b?.kind === 'pick' && b.pick.wait === 0) saved = key;
    }
    expect(checked).toBeGreaterThan(10);
  });
  it('een startbonus uit het Functiehuis krijg je meteen, niet pas na de volgende reorganisatie', () => {
    const s = initialState();
    s.sv = 10;
    expect(buySkill(s, 'root')).toBe(true);
    expect(buySkill(s, 'u1')).toBe(true); // Warme Overdracht: 8 stagiairs en 3 juniors
    expect(s.gens.stagiair).toBe(8);
    expect(s.gens.junior).toBe(3);
    expect(s.upgrades.x_inwerk).toBe(true);
  });
  it('tools die alleen overleg/notulen/Kamerbrieven kosten kunnen ook het advies zijn', () => {
    // Een echte stand uit de simulatie (na ~6 minuten): NotaBeter 3 kost alleen overleg en notulen.
    const s = initialState();
    s.phase = s.maxPhase = 2;
    s.rank = 5;
    s.gens = { junior: 51, stagiair: 63, senior: 33, nietmachine: 36, werkgroep: 15, teamleider: 9, stuurgroep: 8 } as GameState['gens'];
    Object.assign(s.res, { paraaf: 3.07e6, overleg: 102_584, notulen: 10_970 });
    for (const id of ['k_tweedestempel', 'k_inktkussen', 'x_inwerk', 'i_koffie', 'i_flexplek', 'o_assistent', 'p_1', 'i_postvak', 'pa_1', 'k_doorslag', 't_notabene_0', 'a_0', 'i_excel', 'i_agendatetris', 'p_2', 'a_1', 'o_plat', 'k_dubbel', 't_kantlijn_0', 'pa_2', 'i_synergie2', 't_notabene_1', 'i_synergie1'])
      s.upgrades[id] = true;
    for (const id of ['nietmachine', 'senior', 'teamleider', 'werkgroep', 'stuurgroep']) s.tenderDone[id] = true;
    const opts = evaluateOptions(s, computeRates(s), { includeUnaffordable: true });
    const tool = opts.find((o) => o.kind === 'upg' && UPGRADE_BY_ID[o.id].kind === 'tool' && !UPGRADE_BY_ID[o.id].cost.paraaf);
    expect(tool).toBeDefined();
    expect(tool!.wait).toBe(0);
  });
  it('Permanente Reorganisatie verdubbelt schaalverhogingen in plaats van zelf te reorganiseren', () => {
    const s = initialState();
    s.resRun.paraaf = s.res.paraaf = 1e14;
    const before = reorgGain(s, computeMods(s));
    s.meta.m_autoreorg = true;
    expect(reorgGain(s, computeMods(s))).toBe(before * 2);
    const reorgs = s.reorgs;
    for (let i = 0; i < 20; i++) tick(s, 0.5);
    expect(s.reorgs).toBe(reorgs); // niets gebeurt vanzelf
  });
  it('een tijdelijke boost telt niet mee voor de functie-eis', () => {
    const s = initialState();
    s.gens.stagiair = 10;
    s.res.paraaf = s.resRun.paraaf = 1e6;
    const m = computeMods(s);
    const need = promotionPps(s, m)!;
    const base = computeRates(s, m).basePps;
    expect(base).toBeLessThan(need);
    s.buffs.push({ id: 'kv', label: 'Kamervraag', left: 30, total: 30, all: (need / base) * 3 });
    const r = computeRates(s, m);
    expect(r.pps.paraaf).toBeGreaterThan(need);
    expect(r.basePps).toBeCloseTo(base);
    expect(canPromote(s, m)).toBe(false);
  });
  it('advies: een innovatie die de weg opent naar een sterke stap krijgt die waarde mee', () => {
    const s = initialState();
    s.gens.stagiair = 10;
    s.gens.junior = 3;
    s.upgrades.i_koffie = true;
    s.upgrades.i_flexplek = true;
    s.res.paraaf = s.resRun.paraaf = 1e6;
    const opts = evaluateOptions(s, computeRates(s), { clicks: 0 });
    const brievenbus = opts.find((o) => o.id === 'p_1');
    expect(brievenbus).toBeDefined(); // zelf geen productie, maar opent Postvakje IN/UIT (×2)
    expect(brievenbus!.gainPct).toBeGreaterThan(50);
  });
  it('advies: meer begeleidingsruimte telt mee als je vol zit', () => {
    const s = initialState();
    s.rank = 1;
    s.gens.junior = 5;
    s.gens.stagiair = 20;
    s.res.paraaf = s.resRun.paraaf = 1e6;
    const m = computeMods(s);
    expect(directReports(s, m)).toBe(yourSpan(s, m));
    const opt = evaluateOptions(s, computeRates(s), { clicks: 0 }).find((o) => o.id === 'o_assistent');
    expect(opt?.dpps).toBeGreaterThan(0);
  });
  it('werkflow verhoogt de stempelwaarde bij snel stempelen', () => {
    const s = initialState();
    const r = computeRates(s);
    const a = stamp(s, r, 0).value;
    const b = stamp(s, r, 0.2).value;
    expect(b).toBeGreaterThan(a);
    const c = stamp(s, r, 5).value;
    expect(c).toBe(a);
  });
});

describe('prestige', () => {
  it('reorganisatie reset de run en bewaart meta-voortgang', () => {
    const s = initialState();
    s.res.paraaf = s.resRun.paraaf = s.resLife.paraaf = 1e12;
    s.gens.junior = 50;
    s.upgrades.k_tweedestempel = true;
    s.achievements.a_eerste = 1;
    const gainSv = reorgGain(s, computeMods(s));
    expect(gainSv).toBeGreaterThan(0);
    expect(reorganize(s)).toBe(gainSv);
    expect(s.res.paraaf).toBe(0);
    expect(s.gens.junior).toBeUndefined();
    expect(s.upgrades.k_tweedestempel).toBeUndefined();
    expect(s.achievements.a_eerste).toBe(1);
    expect(s.sv).toBe(gainSv);
    expect(s.resLife.paraaf).toBe(1e12);
  });
  it('herbeoordeling geeft punten terug', () => {
    const s = initialState();
    s.sv = 10;
    buySkill(s, 'root');
    buySkill(s, 'b1');
    respec(s);
    expect(s.sv).toBe(10);
    expect(Object.keys(s.skills)).toHaveLength(0);
  });
  it('kabinetswissel geeft coalitieakkoorden en reset het functiehuis', () => {
    const s = initialState();
    s.phase = 5;
    s.resRun.paraaf = 1e20;
    s.skills.root = true;
    s.sv = 5;
    s.svTotal = 50;
    expect(kabinetswissel(s)).toBeGreaterThan(0);
    expect(s.ca).toBeGreaterThan(0);
    expect(s.svTotal).toBe(0);
    expect(s.skills).toEqual({});
    expect(s.formatie).toBeGreaterThan(0);
  });
});

describe('kabinet en kosmos', () => {
  it('de Voorjaarsnota kun je steeds opnieuw kopen, steeds duurder, en elke keer ×1,5', () => {
    const s = initialState();
    s.ca = 100;
    const before = computeMods(s).all;
    expect(buyNota(s)).toBe(true);
    expect(buyNota(s)).toBe(true);
    expect(s.nota).toBe(2);
    expect(s.ca).toBe(100 - notaCost(0) - notaCost(1));
    expect(notaCost(1)).toBeGreaterThan(notaCost(0));
    expect(computeMods(s).all).toBeCloseTo(before * NOTA_X * NOTA_X, 6);
  });
  it('met de Afdeling Informatievoorziening hoeft een nieuwe tool niet door compliance', () => {
    const s = initialState();
    s.ca = 10;
    expect(buyMeta(s, 'm_infovoorziening')).toBe(true);
    const u = UPGRADES.find((x) => x.kind === 'tool' && !x.requires?.length)!;
    s.phase = s.maxPhase = 5;
    s.rank = 30;
    for (const r of Object.keys(s.res) as (keyof typeof s.res)[]) s.res[r] = s.resRun[r] = s.resLife[r] = 1e60;
    expect(buyUpgrade(s, u.id, computeMods(s))).toBe(true);
    expect(s.compliance[u.id] ?? 0).toBe(0);
  });
  it('het kosmos-archief telt over alle rondes, pas na de finale, en elk vol gebied geeft archief ×10', () => {
    const s = initialState();
    const base = computeMods(s).res.archief;
    s.resLife.archief = COSMOS[1].km2;
    expect(computeMods(s).res.archief).toBe(base); // nog geen Ultiem Formulier
    s.bezwaren = 1;
    expect(computeMods(s).res.archief).toBeCloseTo(base * COSMOS_X * COSMOS_X, 6);
  });
});

describe('opslaan', () => {
  it('round-trip', () => {
    const s = initialState();
    s.res.paraaf = 1234;
    s.gens.stagiair = 7;
    s.skills.root = true;
    const back = deserialize(serialize(s));
    expect(back.res.paraaf).toBe(1234);
    expect(back.gens.stagiair).toBe(7);
    expect(back.skills.root).toBe(true);
    expect(importSave(exportSave(s)).gens.stagiair).toBe(7);
  });
  it('oude/onvolledige saves worden aangevuld', () => {
    const back = deserialize(JSON.stringify({ res: { paraaf: 5 }, settings: { notation: 'sci' } }));
    expect(back.res.paraaf).toBe(5);
    expect(back.res.archief).toBe(0);
    expect(back.settings.notation).toBe('sci');
    expect(back.settings.buyAmount).toBe(1);
    expect(back.stats.clicks).toBe(0);
  });
});

describe('notatie', () => {
  it('Nederlandse getalnamen (lange schaal)', () => {
    expect(fmt(999)).toBe('999');
    expect(fmt(12_345)).toBe('12.345');
    expect(fmt(1.5e6)).toBe('1,50 miljoen');
    expect(fmt(2e9)).toBe('2,00 miljard');
    expect(fmt(3e12)).toBe('3,00 biljoen');
    expect(fmt(4e15)).toBe('4,00 biljard');
    expect(fmt(1e18)).toBe('1,00 triljoen');
  });
  it('wetenschappelijk', () => {
    expect(fmt(1.5e20, 'sci')).toBe('1,50e20');
  });
});
