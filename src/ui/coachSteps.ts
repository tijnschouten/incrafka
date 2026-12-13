import { GEN_BY_ID } from '../data/generators';
import { RANKS } from '../data/hierarchy';
import { UPGRADES } from '../data/upgrades';
import { canBuyGen, upgradeAvailable } from '../engine/actions';
import { canAfford, canPromote, directReports, firstReorgMoment, genCost, hireBlock, upgradeCost, yourSpan, type Rates } from '../engine/formulas';
import type { GameState, UpgradeKind } from '../engine/types';
import { bestChoice, openTender } from './best';

/**
 * Korte uitleg bij elk nieuw spelelement. Een stap verschijnt als je iets nieuws kúnt doen, maar het na een paar
 * seconden nog niet gedaan hebt. Hij wijst naar de knop (of naar het tabblad waar die knop zit) en verdwijnt zodra
 * je het doet of op "Begrepen" klikt.
 *
 * Doelen: een CSS-selector voor de knop zelf, of 'tab:<id>' (subtab) / 'nav:<groep>' (hoofdtab of mobiele balk).
 * De eerste die zichtbaar is wint, dus zet ze van specifiek naar algemeen.
 */
export interface CoachStep {
  id: string;
  title: string;
  text: string;
  targets: string[];
  /** Seconden dat de situatie moet duren voordat de uitleg komt. */
  delay: number;
  /** Al gedaan (ook in een eerdere run)? */
  done: (s: GameState) => boolean;
  /** Is dit nu relevant? */
  when: (s: GameState, r: Rates) => boolean;
}

const restarted = (s: GameState) => s.reorgs > 0 || s.kabinetten > 0;
const canHire = (s: GameState, r: Rates, id: string) => {
  const g = GEN_BY_ID[id];
  return canBuyGen(s, id) && !hireBlock(s, g, r.mods) && !(g.tender > 0 && !s.tenderDone[id]) && s.res.paraaf >= genCost(g, s.gens[id] ?? 0, 1, r.mods);
};
const affordableUpg = (s: GameState, r: Rates, kinds: UpgradeKind[]) =>
  UPGRADES.some((u) => kinds.includes(u.kind) && upgradeAvailable(s, u) && canAfford(s, upgradeCost(u, r.mods)));
const ownsKind = (s: GameState, kinds: UpgradeKind[]) => UPGRADES.some((u) => kinds.includes(u.kind) && s.upgrades[u.id]);

export const COACH_STEPS: CoachStep[] = [
  {
    id: 'hire',
    title: 'Je eerste collega',
    text: 'Je kunt een stagiair betalen. Medewerkers zetten elke seconde paraafjes voor je, ook als jij even niet stempelt.',
    targets: ['[data-coach="gen-stagiair"] .gen-buy .btn.buy', 'nav:werk'],
    delay: 3,
    done: (s) => restarted(s) || Object.values(s.gens).some((n) => n > 0),
    when: (s, r) => canHire(s, r, 'stagiair'),
  },
  {
    id: 'star',
    title: 'Ambi, je AI-assistent',
    text: 'Rechtsonder zit Ambi. Tik erop voor zijn advies: wat zich nu het snelst terugverdient, en waar je het vindt. Een bolletje betekent nieuw advies; de ⭐ in het menu laat zien in welk tabblad het staat. Eigenwijs zijn mag natuurlijk ook.',
    targets: ['.ambi-avatar', '.badge.count.star'],
    delay: 2,
    done: (s) => restarted(s),
    when: (s, r) => Object.values(s.gens).some((n) => n > 0) && bestChoice(s, r) !== null,
  },
  {
    id: 'postvak',
    title: 'Je postvak',
    text: 'Elk stuk post krijgt een label. Spoed en Kamervragen behandel je, "niet voor ons" stuur je door, "ter info" archiveer je. Goed gekozen levert een bonus op.',
    targets: ['.postvak .pv-stack', '.postvak', 'nav:loket'],
    delay: 4,
    done: (s) => restarted(s) || s.stats.mailHandled >= 3,
    when: (s) => s.stats.mailHandled >= 1 && s.inbox.items.some((i) => !i.special),
  },
  {
    id: 'upgrade',
    title: 'Innovaties',
    text: 'Een innovatie betaal je één keer en maakt je medewerkers daarna blijvend sneller. Vaak de beste koop van het moment.',
    targets: ['[data-tab="innovaties"] .tn.card.afford', 'tab:innovaties', 'nav:innovaties'],
    delay: 5,
    done: (s) => restarted(s) || Object.keys(s.upgrades).length > 0,
    when: (s, r) => affordableUpg(s, r, ['innovatie', 'klik', 'generator']),
  },
  {
    id: 'full',
    title: 'Je zit vol',
    text: 'Je kunt maar een paar mensen zelf begeleiden. Een junior beleidsmedewerker begeleidt 4 stagiairs: zo maak je weer ruimte.',
    targets: ['[data-coach="gen-junior"] .gen-buy .btn.buy', 'nav:werk'],
    delay: 4,
    done: (s) => restarted(s) || (s.gens.junior ?? 0) > 0,
    when: (s, r) => directReports(s, r.mods) >= yourSpan(s, r.mods) && canHire(s, r, 'junior'),
  },
  {
    id: 'promote',
    title: 'Doorgroeien',
    text: 'Je voldoet aan de functie-eisen. Een hogere functie geeft je meer ruimte voor mensen direct onder je, en nieuwe soorten collega\'s.',
    targets: ['.promote-btn.ready', 'tab:doorgroeien', 'nav:loopbaan'],
    delay: 4,
    done: (s) => restarted(s) || s.stats.promotions > 0 || s.rank > 0,
    when: (s, r) => !!RANKS[s.rank + 1] && canPromote(s, r.mods, r.basePps),
  },
  {
    id: 'tender',
    title: 'Vacature uitzetten',
    text: 'Deze functie bestaat nog niet bij jullie. Zet eerst een vacature uit: dat kost niets, maar de procedure duurt even. Daarna kun je zoveel mensen aannemen als je wilt. Tip: zet een vacature altijd meteen uit.',
    targets: ['.gen .tender-btn:not([disabled])', 'nav:werk'],
    delay: 3,
    done: (s) => s.stats.tendersDone > 0 || Object.keys(s.tenderLeft).length > 0,
    when: (s) => openTender(s) !== null,
  },
  {
    id: 'overleg',
    title: 'Het Overleg',
    text: 'Overleggen zetten zelf geen paraafjes, maar maken al je medewerkers productiever. Hoe meer overleg er is geweest, hoe groter de bonus.',
    targets: ['[data-coach="gen-werkgroep"] .gen-buy .btn.buy', '[data-coach="gen-werkgroep"] .gen-buy', 'nav:werk'],
    delay: 5,
    done: (s) => restarted(s) || (s.gens.werkgroep ?? 0) > 0,
    when: (s, r) => s.maxPhase >= 2 && canBuyGen(s, 'werkgroep') && !hireBlock(s, GEN_BY_ID.werkgroep, r.mods),
  },
  {
    id: 'tools',
    title: 'Informatievoorziening',
    text: 'Tools zoals NotaBeter en Kanttekening nemen werk over: ze zetten overleg om in notulen of stempelen mee. Elke tool heeft een eigen trucje.',
    targets: ['[data-tab="tools"] .tier.avail .btn.buy:not([disabled])', 'tab:tools', 'nav:innovaties'],
    delay: 6,
    done: (s) => restarted(s) || ownsKind(s, ['tool']),
    when: (s, r) => affordableUpg(s, r, ['tool']),
  },
  {
    id: 'autonomie',
    title: 'Digitale autonomie',
    text: 'MegaSoft houdt een deel van je productie in (de afdracht) en valt soms uit. Met deze innovaties word je minder afhankelijk.',
    targets: ['[data-tab="autonomie"] .tier.avail .btn.buy:not([disabled])', 'tab:autonomie', 'nav:innovaties'],
    delay: 8,
    done: (s) => restarted(s) || ownsKind(s, ['autonomie']),
    when: (s, r) => affordableUpg(s, r, ['autonomie']),
  },
  {
    id: 'functiehuis',
    title: 'Het Functiehuis',
    text: 'Je schaalverhogingen besteed je hier aan functies. Die blijven bij elke volgende reorganisatie gewoon staan.',
    targets: ['[data-tab="functiehuis"] .ft-buy:not([disabled])', 'tab:functiehuis', 'nav:loopbaan'],
    delay: 3,
    done: (s) => Object.keys(s.skills).length > 0 || s.kabinetten > 0,
    when: (s) => s.reorgs > 0 && s.sv >= 1,
  },
];

/** Mag er überhaupt uitleg komen (geen venster open, niet uitgezet)? */
export function coachAllowed(s: GameState, r: Rates): boolean {
  if (s.settings.coachOff || !s.settings.introSeen || s.formatie > 0 || (s.ended && !s.endSeen)) return false;
  if (firstReorgMoment(s, r)) return false;
  // Eerst zelf leren stempelen (daar is al een eigen aanwijzing voor)
  return s.stats.clicks >= 5 || s.resLife.paraaf >= 50;
}
