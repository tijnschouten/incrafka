import type { ChallengeDef, GameState, MetaDef } from '../engine/types';

/** Reorganisatie: beschikbaar vanaf zoveel paraafjes in de huidige run. */
export const REORG_MIN = 5e10;
/** Schaal van de opbrengstformule (los van de drempel). */
export const REORG_SCALE = 1e10;
/** Kabinetswissel: beschikbaar zodra Nederland volledig gearchiveerd is (fase 5). */
export const KABINET_MIN_PHASE = 5;
export const FORMATIE_SECONDS = 20;
export const NL_KM2 = 41_543;

export const METAS: MetaDef[] = [
  { id: 'm_doorstart', name: 'Doorstartregeling', desc: 'Begin elke run met 1 miljoen paraafjes, en alle vacatures en aanbestedingen uit fase 1 en 2 al rond.', flavor: 'Formeel een nieuw begin. Feitelijk dezelfde mensen met nieuwe lanyards.', cost: 1, effects: [{ t: 'startBoost' }] },
  { id: 'm_auto', name: 'Automatische Piloten', desc: 'Tandwiel werft altijd zelf medewerkers (gratis) en vacatures/aanbestedingen starten vanzelf, in elke ronde.', flavor: 'Ze vliegen al jaren op de automatische piloot. Nu staat het ook op papier.', cost: 1, effects: [{ t: 'autobuy', what: 'gens' }, { t: 'tenderAuto' }] },
  { id: 'm_coalitie', name: 'Coalitiebonus', desc: 'Alle productie × (1 + totaal aantal coalitieakkoorden).', flavor: 'Elk akkoord versterkt alle andere akkoorden. Dat staat in het akkoord.', cost: 2, effects: [{ t: 'caBonus' }] },
  { id: 'm_hervorming', name: 'Hervormingsagenda', desc: 'Schaalverhogingen 3×.', flavor: 'Staat op de agenda sinds 1848. Dit keer echt.', cost: 2, effects: [{ t: 'prestige', x: 3 }] },
  { id: 'm_tak', name: 'Extra Tak in het Functiehuis', desc: 'Ontgrendelt de tak "Kabinet" in het Functiehuis.', flavor: 'Het Functiehuis krijgt een aanbouw. De vergunning volgt.', cost: 3, effects: [{ t: 'unlockBranch', branch: 'kabinet' }] },
  // (Was eerst: automatisch reorganiseren. Dat voelde als een bug; zelfde id, zodat wie hem had de nieuwe versie krijgt.)
  { id: 'm_autoreorg', name: 'Permanente Reorganisatie', desc: 'Schaalverhogingen 2×.', flavor: 'De reorganisatie is nooit echt afgerond, dus er valt altijd iets te verhogen.', cost: 3, effects: [{ t: 'prestige', x: 2 }] },
  { id: 'm_lopend', name: 'Lopende Zaken', desc: 'Offline-voortgang tot 8 uur. Formatie wordt overgeslagen.', flavor: 'Het land draait gewoon door zonder kabinet. Dat was altijd al de grap.', cost: 4, effects: [{ t: 'offline', hours: 8 }, { t: 'skipFormatie' }] },
  { id: 'm_autonoom', name: 'Kabinetsbrede Autonomie', desc: 'Afhankelijkheid −50%, vanaf de start.', flavor: 'MegaSoft heeft een boze brief gestuurd. Hij staat in de cloud. Die van ons.', cost: 4, effects: [{ t: 'dep', add: -50 }] },
  { id: 'm_infovoorziening', name: 'Afdeling Informatievoorziening', desc: 'Tools in Informatievoorziening 50% goedkoper, en nieuwe tools hoeven niet meer door het compliance-traject.', flavor: 'Een afdeling die informatie voorziet. Welke informatie wordt nog onderzocht.', cost: 4, effects: [{ t: 'upgradeCost', kind: 'tool', x: 0.5 }, { t: 'noCompliance' }] },
  { id: 'm_regeerakkoord', name: "Regeerakkoord van 400 Pagina's", desc: 'Innovaties in de Innovatieboom 50% goedkoper.', flavor: 'Alles staat erin. Niemand heeft het gelezen. Dus iedereen is het ermee eens.', cost: 5, effects: [{ t: 'upgradeCost', kind: 'innovatie', x: 0.5 }] },
  { id: 'm_werving', name: 'Rijksbrede Wervingscampagne', desc: 'Medewerkers 40% goedkoper.', flavor: '"Werken aan wat werkt." De slogan is bedacht door een werkgroep van veertig man, in zes sessies.', cost: 5, effects: [{ t: 'cost', x: 0.6 }] },
  { id: 'm_mappen', name: 'Adviseur Mappenstructuur', desc: 'Archief 3×.', flavor: 'Alles staat nu in Definitief / Definitief_v2 / ECHT_DEFINITIEF_nieuw. Niemand vindt nog iets terug, maar het is wel heel netjes.', cost: 6, effects: [{ t: 'res', res: 'archief', x: 3 }] },
  { id: 'm_hoofdlijnen', name: 'Hoofdlijnenbrief', desc: 'Overleggen en Kamerbrieven 10×.', flavor: 'De hoofdlijnen zijn helder. De details volgen in een nadere uitwerking van de hoofdlijnen.', cost: 6, effects: [{ t: 'res', res: 'overleg', x: 10 }, { t: 'res', res: 'kamerbrief', x: 10 }] },
  { id: 'm_mega', name: 'Megaministerie', desc: 'Alle productie 25×. Archief 2×.', flavor: 'Alle ministeries samengevoegd tot één. Alleen de nieuwe naambordjes al.', cost: 8, effects: [{ t: 'all', x: 25 }, { t: 'res', res: 'archief', x: 2 }] },
];

/** De Voorjaarsnota: herhaalbaar coalitieakkoord, zodat er altijd iets te kopen valt. */
export const NOTA_X = 1.5;
export function notaCost(level: number): number {
  return Math.ceil(4 * Math.pow(1.6, level));
}

/**
 * Archief voorbij het Zonnestelsel: telt over alle rondes (je raakt het niet kwijt) en pas na je eerste
 * Ultieme Formulier. Elk vol gebied wordt zelf archiefdepot: archief ×COSMOS_X.
 */
export const COSMOS_X = 10;
export const COSMOS = [
  { name: 'de Oortwolk', km2: 2e13 },
  { name: 'de Melkweg (bij benadering, in behandeling)', km2: 5e14 },
  { name: 'de Lokale Groep (inclusief de groep die zichzelf lokaal noemt)', km2: 2e16 },
  { name: 'het Waarneembare Heelal (en het niet-waarneembare, voor de volledigheid)', km2: 5e17 },
  { name: 'het Multiversum (alle versies, ook de concepten)', km2: 1e19 },
];
export const finaleDone = (s: GameState) => s.ended || s.bezwaren > 0;
export function cosmosDone(s: GameState): number {
  return finaleDone(s) ? COSMOS.filter((a) => s.resLife.archief >= a.km2).length : 0;
}

// Doelen schalen mee met je beste ronde, per ronde afgesteld met de testbot: meestal 3 à 9 minuten, vroeg én laat.
export const CHALLENGES: ChallengeDef[] = [
  { id: 'c_demissionair', name: 'Demissionair', desc: 'Geen nieuwe innovaties, tools of autonomie-stappen. Alleen lopende zaken.', goalExp: (e) => Math.min(0.7 * e, 19.5), minReorgs: 3, rewardDesc: 'Alle productie 2×.', reward: [{ t: 'all', x: 2 }] },
  { id: 'c_kaasschaaf', name: 'Kaasschaaf', desc: 'Alle productie gehalveerd. Daarna nog eens gehalveerd.', goalExp: (e) => 0.95 * e, rewardDesc: 'Mijlpalen ×2 i.p.v. ×1,5.', reward: [{ t: 'milestone', add: 0.5 }] },
  { id: 'c_thuiswerk', name: 'Thuiswerkdag', desc: 'Geen overleggen. Iedereen staat op mute.', goalExp: (e) => Math.min(0.78 * e, 22.5), rewardDesc: 'Overleg 5×, notulen 5×.', reward: [{ t: 'res', res: 'overleg', x: 5 }, { t: 'notabene', x: 5 }] },
  { id: 'c_papierloos', name: 'Papierloos Werken', desc: 'Stempelen werkt niet. Ook Kanttekening niet. Alles moet digitaal, maar dat werkt nog niet.', goalExp: (e) => e + 1, rewardDesc: 'Stempels leveren extra 5% van paraafjes/s. Kanttekening-AI +20 stempels/s.', reward: [{ t: 'clickPps', pct: 0.05 }, { t: 'autoClick', perSec: 20 }] },
  { id: 'c_vendorlock', name: 'Vendor Lock-in', desc: 'Afhankelijkheid zit vast op 100%. MegaSoft rekent dubbel, ook als je zelf host (dat is lock-in).', goalExp: (e) => e + 0.5, rewardDesc: 'Afhankelijkheid permanent −15%. Alle productie 1,5×.', reward: [{ t: 'dep', add: -15 }, { t: 'all', x: 1.5 }] },
];

export const CHALLENGE_BY_ID: Record<string, ChallengeDef> = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));
export const META_BY_ID: Record<string, MetaDef> = Object.fromEntries(METAS.map((m) => [m.id, m]));

export const REORG_NAMES = [
  'Directie Formulierzaken', 'Directoraat Stempel & Paraaf', 'Programmadirectie Paraafversnelling', 'Cluster Ambtelijke Excellentie',
  'Directie Toekomstbestendig Stempelen', 'Expertisecentrum Wachttijden', 'Afdeling Doorlooptijd & Daarna', 'Kerndepartement Indieningen',
  'Directie Strategie, Kennis en Nog Meer Strategie', 'Taskforce Paraafjes 2.0',
];
