import type { ChallengeDef, MetaDef } from '../engine/types';

/** Reorganisatie: beschikbaar vanaf zoveel paraafjes in de huidige run. */
export const REORG_MIN = 5e10;
/** Schaal van de opbrengstformule (los van de drempel). */
export const REORG_SCALE = 1e10;
/** Kabinetswissel: beschikbaar zodra Nederland volledig gearchiveerd is (fase 5). */
export const KABINET_MIN_PHASE = 5;
export const FORMATIE_SECONDS = 20;
export const NL_KM2 = 41_543;

export const METAS: MetaDef[] = [
  { id: 'm_doorstart', name: 'Doorstartregeling', desc: 'Begin elke run met 1 miljoen paraafjes, en alle vacatures en aanbestedingen uit fase 1 en 2 al rond.', cost: 1, effects: [{ t: 'startBoost' }] },
  { id: 'm_auto', name: 'Automatische Piloten', desc: 'Automatisch medewerkers aannemen, innovaties kopen en vacatures/aanbestedingen starten — altijd.', cost: 1, effects: [{ t: 'autobuy', what: 'gens' }, { t: 'autobuy', what: 'upgrades' }, { t: 'tenderAuto' }] },
  { id: 'm_coalitie', name: 'Coalitiebonus', desc: 'Alle productie × (1 + totaal aantal coalitieakkoorden).', cost: 2, effects: [{ t: 'caBonus' }] },
  { id: 'm_hervorming', name: 'Hervormingsagenda', desc: 'Schaalverhogingen 3×.', cost: 2, effects: [{ t: 'prestige', x: 3 }] },
  { id: 'm_tak', name: 'Extra Tak in het Functiehuis', desc: 'Ontgrendelt de tak "Kabinet" in het Functiehuis.', cost: 3, effects: [{ t: 'unlockBranch', branch: 'kabinet' }] },
  { id: 'm_autoreorg', name: 'Permanente Reorganisatie', desc: 'Automatisch reorganiseren boven een instelbare drempel.', cost: 3, effects: [{ t: 'autobuy', what: 'reorg' }] },
  { id: 'm_lopend', name: 'Lopende Zaken', desc: 'Offline-voortgang tot 8 uur. Formatie wordt overgeslagen.', cost: 4, effects: [{ t: 'offline', hours: 8 }, { t: 'skipFormatie' }] },
  { id: 'm_autonoom', name: 'Kabinetsbrede Autonomie', desc: 'Afhankelijkheid −50%, vanaf de start.', cost: 4, effects: [{ t: 'dep', add: -50 }] },
  { id: 'm_mega', name: 'Megaministerie', desc: 'Alle productie 25×. Archief 2×.', cost: 8, effects: [{ t: 'all', x: 25 }, { t: 'res', res: 'archief', x: 2 }] },
];

export const CHALLENGES: ChallengeDef[] = [
  { id: 'c_demissionair', name: 'Demissionair', desc: 'Geen nieuwe innovaties, tools of autonomie-stappen. Alleen lopende zaken.', goal: 1e11, rewardDesc: 'Alle productie 2×.', reward: [{ t: 'all', x: 2 }] },
  { id: 'c_kaasschaaf', name: 'Kaasschaaf', desc: 'Alle productie gehalveerd. Daarna nog eens gehalveerd.', goal: 1e12, rewardDesc: 'Mijlpalen ×2,5 i.p.v. ×2.', reward: [{ t: 'milestone', add: 0.5 }] },
  { id: 'c_thuiswerk', name: 'Thuiswerkdag', desc: 'Geen overleggen. Iedereen staat op mute.', goal: 1e11, rewardDesc: 'Overleg 5×, notulen 5×.', reward: [{ t: 'res', res: 'overleg', x: 5 }, { t: 'notabene', x: 5 }] },
  { id: 'c_papierloos', name: 'Papierloos Werken', desc: 'Stempelen werkt niet. Ook Kantlijn niet. Alles moet digitaal, maar dat werkt nog niet.', goal: 1e11, rewardDesc: 'Stempels leveren extra 5% van paraafjes/s. Kantlijn-AI +20 stempels/s.', reward: [{ t: 'clickPps', pct: 0.05 }, { t: 'autoClick', perSec: 20 }] },
  { id: 'c_vendorlock', name: 'Vendor Lock-in', desc: 'Afhankelijkheid zit vast op 100%. MegaSoft rekent dubbel, ook als je zelf host (dat is lock-in).', goal: 1e12, rewardDesc: 'Afhankelijkheid permanent −15%. Alle productie 1,5×.', reward: [{ t: 'dep', add: -15 }, { t: 'all', x: 1.5 }] },
];

export const CHALLENGE_BY_ID: Record<string, ChallengeDef> = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));
export const META_BY_ID: Record<string, MetaDef> = Object.fromEntries(METAS.map((m) => [m.id, m]));

export const REORG_NAMES = [
  'Directie Formulierzaken', 'Directoraat Stempel & Paraaf', 'Programmadirectie Paraafversnelling', 'Cluster Ambtelijke Excellentie',
  'Directie Toekomstbestendig Stempelen', 'Expertisecentrum Wachttijden', 'Afdeling Doorlooptijd & Daarna', 'Kerndepartement Indieningen',
  'Directie Strategie, Kennis en Nog Meer Strategie', 'Taskforce Paraafjes 2.0',
];
