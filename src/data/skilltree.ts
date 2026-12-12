import type { SkillNode } from '../engine/types';

export const BRANCHES = [
  { id: 'root', name: 'Bestuursraad', color: '#5b5b5b' },
  { id: 'beleid', name: 'Beleid', color: '#2f5d8a' },
  { id: 'uitvoering', name: 'Uitvoering', color: '#8a4b2f' },
  { id: 'iv', name: 'Informatievoorziening', color: '#3d7a4a' },
  { id: 'autonomie', name: 'Digitale Autonomie', color: '#6b3d8a' },
  { id: 'kabinet', name: 'Kabinet', color: '#a1862c' },
] as const;

// Coördinaten in een 1100 breed organogram. Kolommen per tak, rijen per niveau.
export const TREE_W = 1100;
const X = { beleid: 145, uitvoering: 415, iv: 685, autonomie: 955 };
const Y = [50, 150, 250, 350, 450, 550];
const P = 66; // halve afstand tussen keuzeparen

export const SKILLS: SkillNode[] = [
  { id: 'root', branch: 'root', name: 'Aanstellingsbesluit', desc: 'Alle productie 2×. Je bent nu officieel ambtenaar.', cost: 1, requires: [], effects: [{ t: 'all', x: 2 }], x: 550, y: Y[0] },

  // Beleid
  { id: 'b1', branch: 'beleid', name: 'Nota van Toelichting', desc: 'Overleg 3×.', cost: 2, requires: ['root'], effects: [{ t: 'res', res: 'overleg', x: 3 }], x: X.beleid, y: Y[1] },
  { id: 'b2', branch: 'beleid', name: 'Beleidskader', desc: 'Notulen 3×. Overleg 2×.', cost: 5, requires: ['b1'], effects: [{ t: 'notabene', x: 3 }, { t: 'res', res: 'overleg', x: 2 }], x: X.beleid, y: Y[2] },
  { id: 'b3a', branch: 'beleid', name: 'Coalitie van Welwillenden', desc: 'Kamerbrieven 4×.', cost: 15, requires: ['b2'], excludes: ['b3b'], effects: [{ t: 'res', res: 'kamerbrief', x: 4 }], x: X.beleid - P, y: Y[3] },
  { id: 'b3b', branch: 'beleid', name: 'Politiek-Bestuurlijke Sensitiviteit', desc: 'Events 1,5× zo vaak en 2× zo sterk.', cost: 15, requires: ['b2'], excludes: ['b3a'], effects: [{ t: 'eventFreq', x: 1.5 }, { t: 'eventPower', x: 2 }], x: X.beleid + P, y: Y[3] },
  { id: 'b4', branch: 'beleid', name: 'Kamerbrief over Kamerbrieven', desc: 'Resource-bonussen 1,5× sterker.', cost: 50, requires: ['b3a|b3b'], effects: [{ t: 'resBoost', x: 1.5 }], x: X.beleid, y: Y[4] },
  { id: 'b5', branch: 'beleid', name: 'Beleid Zonder Einde', desc: 'Overleg 10×. Alle productie 3×.', cost: 200, requires: ['b4'], effects: [{ t: 'res', res: 'overleg', x: 10 }, { t: 'all', x: 3 }], x: X.beleid, y: Y[5] },

  // Uitvoering
  { id: 'u1', branch: 'uitvoering', name: 'Stempelvaardigheid', desc: 'Stempels 5×. Paraafjes 1,5×.', cost: 2, requires: ['root'], effects: [{ t: 'click', x: 5 }, { t: 'res', res: 'paraaf', x: 1.5 }], x: X.uitvoering, y: Y[1] },
  { id: 'u2', branch: 'uitvoering', name: 'Inkt op Rijksniveau', desc: 'Stempels leveren extra 2% van paraafjes/s.', cost: 5, requires: ['u1'], effects: [{ t: 'clickPps', pct: 0.02 }], x: X.uitvoering, y: Y[2] },
  { id: 'u3a', branch: 'uitvoering', name: 'Lopende Band', desc: 'Fase 1- en 2-medewerkers 5×.', cost: 15, requires: ['u2'], excludes: ['u3b'], effects: [{ t: 'phaseGen', phase: 1, x: 5 }, { t: 'phaseGen', phase: 2, x: 5 }], x: X.uitvoering - P, y: Y[3] },
  { id: 'u3b', branch: 'uitvoering', name: 'Maatwerk', desc: 'Stempels 10×. Kantlijn-AI +10 stempels/s.', cost: 15, requires: ['u2'], excludes: ['u3a'], effects: [{ t: 'click', x: 10 }, { t: 'autoClick', perSec: 10 }], x: X.uitvoering + P, y: Y[3] },
  { id: 'u4', branch: 'uitvoering', name: 'Formulier in Zevenvoud', desc: 'Mijlpalen ×2,5 i.p.v. ×2. Formulierbonus 7×.', cost: 50, requires: ['u3a|u3b'], effects: [{ t: 'milestone', add: 0.5 }, { t: 'formBonus', x: 7 }], x: X.uitvoering, y: Y[4] },
  { id: 'u5', branch: 'uitvoering', name: 'Uitvoeringstoets Totaal', desc: 'Alle productie 5×.', cost: 200, requires: ['u4'], effects: [{ t: 'all', x: 5 }], x: X.uitvoering, y: Y[5] },

  // Informatievoorziening
  { id: 'i1', branch: 'iv', name: 'Informatieplan', desc: 'Wervingen en aanbestedingen duren de helft. Medewerkers 5% goedkoper.', cost: 2, requires: ['root'], effects: [{ t: 'tender', x: 0.5 }, { t: 'cost', x: 0.95 }], x: X.iv, y: Y[1] },
  { id: 'i2', branch: 'iv', name: 'Datastrategie', desc: 'Tools 50% goedkoper.', cost: 5, requires: ['i1'], effects: [{ t: 'upgradeCost', kind: 'tool', x: 0.5 }], x: X.iv, y: Y[2] },
  { id: 'i3a', branch: 'iv', name: 'Open Source First', desc: 'Tools nog eens 75% goedkoper. Notulen 3×.', cost: 15, requires: ['i2'], excludes: ['i3b'], effects: [{ t: 'upgradeCost', kind: 'tool', x: 0.25 }, { t: 'notabene', x: 3 }], x: X.iv - P, y: Y[3] },
  { id: 'i3b', branch: 'iv', name: 'Snel Bouwen', desc: 'Automatisch medewerkers en innovaties, meteen vanaf de start.', cost: 15, requires: ['i2'], excludes: ['i3a'], effects: [{ t: 'autobuy', what: 'gens' }, { t: 'autobuy', what: 'upgrades' }, { t: 'tenderAuto' }], x: X.iv + P, y: Y[3] },
  { id: 'i4', branch: 'iv', name: 'Datagedreven Werken', desc: 'LUMA dashboard-bonus +2.', cost: 50, requires: ['i3a|i3b'], effects: [{ t: 'luma', add: 2 }], x: X.iv, y: Y[4] },
  { id: 'i5', branch: 'iv', name: 'Informatiehuishouding op Orde', desc: 'Alle productie 3×. Schaalverhogingen 1,5×.', cost: 200, requires: ['i4'], effects: [{ t: 'all', x: 3 }, { t: 'prestige', x: 1.5 }], x: X.iv, y: Y[5] },

  // Digitale Autonomie
  { id: 'd1', branch: 'autonomie', name: 'Exitstrategie', desc: 'Afhankelijkheid −10%.', cost: 2, requires: ['root'], effects: [{ t: 'dep', add: -10 }], x: X.autonomie, y: Y[1] },
  { id: 'd2', branch: 'autonomie', name: 'Eigen Sleutelbeheer', desc: 'Geen storingen meer. Afhankelijkheid −5%.', cost: 5, requires: ['d1'], effects: [{ t: 'noOutage' }, { t: 'dep', add: -5 }], x: X.autonomie, y: Y[2] },
  { id: 'd3a', branch: 'autonomie', name: 'Federatief Samenwerken', desc: 'Alle productie × (1 + autonomie% / 50).', cost: 15, requires: ['d2'], excludes: ['d3b'], effects: [{ t: 'autonomyBonus' }], x: X.autonomie - P, y: Y[3] },
  { id: 'd3b', branch: 'autonomie', name: 'Zelf Hosten', desc: 'Geen licentieafdracht meer aan MegaSoft.', cost: 15, requires: ['d2'], excludes: ['d3a'], effects: [{ t: 'noCut' }], x: X.autonomie + P, y: Y[3] },
  { id: 'd4', branch: 'autonomie', name: 'Soevereine Stack', desc: 'Autonomie-stappen 90% goedkoper.', cost: 50, requires: ['d3a|d3b'], effects: [{ t: 'upgradeCost', kind: 'autonomie', x: 0.1 }], x: X.autonomie, y: Y[4] },
  { id: 'd5', branch: 'autonomie', name: 'Strategische Autonomie', desc: 'Afhankelijkheid −20%. Alle productie 3×.', cost: 200, requires: ['d4'], effects: [{ t: 'dep', add: -20 }, { t: 'all', x: 3 }], x: X.autonomie, y: Y[5] },

  // Kabinet (ontgrendeld via coalitieakkoord)
  { id: 'k1', branch: 'kabinet', name: 'Ministeriële Regeling', desc: 'Alle productie 10×.', cost: 500, requires: ['b5|u5|i5|d5'], effects: [{ t: 'all', x: 10 }], x: 415, y: 660 },
  { id: 'k2', branch: 'kabinet', name: 'Algemene Maatregel van Bestuur', desc: 'Schaalverhogingen 3×.', cost: 1_500, requires: ['k1'], effects: [{ t: 'prestige', x: 3 }], x: 685, y: 660 },
  { id: 'k3', branch: 'kabinet', name: 'Grondwetswijziging (tweede lezing)', desc: 'Alle productie 100×.', cost: 5_000, requires: ['k2'], effects: [{ t: 'all', x: 100 }], x: 550, y: 760 },
];

export const SKILL_BY_ID: Record<string, SkillNode> = Object.fromEntries(SKILLS.map((n) => [n.id, n]));
