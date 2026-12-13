import type { SkillNode } from '../engine/types';

/**
 * Het Functiehuis (skill tree, versie 2).
 *
 * Vier takken van acht functies, elk een rechte lijn: je ziet steeds de volgende stap. Geen keuzes die
 * elkaar uitsluiten; de keuze is welke tak je eerst uitbouwt. De eerste stappen maken een nieuwe ronde
 * sneller (beginnen met mensen of innovaties); verderop groeien de versterkers mee met hoe je speelt.
 * Kosten lopen op met wat een reorganisatie oplevert (eerste reorganisatie ≈ 3, later honderden).
 */
export const SKILLTREE_VERSION = 2;

export const BRANCHES = [
  { id: 'root', name: 'Bestuursraad', color: '#5b5b5b', tagline: '' },
  { id: 'uitvoering', name: 'Uitvoering', color: '#8a4b2f', tagline: 'Snel weer op stoom, en meer per doorgroeistap' },
  { id: 'beleid', name: 'Beleid', color: '#2f5d8a', tagline: 'Overleg, notulen en Kamerbrieven' },
  { id: 'iv', name: 'Informatievoorziening', color: '#3d7a4a', tagline: 'Innovaties en tools houden, en goedkoper' },
  { id: 'autonomie', name: 'Digitale Autonomie', color: '#6b3d8a', tagline: 'Los van MegaSoft, en sterker per reorganisatie' },
  { id: 'kabinet', name: 'Kabinet', color: '#a1862c', tagline: 'Na een kabinetswissel' },
] as const;

const COST = [1, 2, 4, 8, 20, 60, 200, 600];

/** Bouwt een tak als rechte lijn: elke functie vereist de vorige. */
function branch(id: string, nodes: Omit<SkillNode, 'branch' | 'cost' | 'requires' | 'id'>[]): SkillNode[] {
  return nodes.map((n, i) => ({ ...n, id: `${id[0]}${i + 1}`, branch: id, cost: COST[i], requires: [i === 0 ? 'root' : `${id[0]}${i}`] }));
}

export const SKILLS: SkillNode[] = [
  { id: 'root', branch: 'root', name: 'Aanstellingsbesluit', desc: 'Alle productie 2×. Je bent nu officieel ambtenaar.', cost: 1, requires: [], effects: [{ t: 'all', x: 2 }] },

  ...branch('uitvoering', [
    {
      name: 'Warme Overdracht',
      desc: 'Begin elke ronde met 8 stagiairs en 3 junior beleidsmedewerkers, al ingewerkt.',
      flavor: "De overdrachtsmap is 400 pagina's. Niemand heeft hem gelezen, maar hij is er.",
      effects: [{ t: 'startGens', gens: { stagiair: 8, junior: 3 } }, { t: 'keepUpgrades', ids: ['x_inwerk'] }],
    },
    { name: 'Stempelvaardigheid', desc: 'Stempels 5×. Paraafjes 1,25×.', flavor: 'Gecertificeerd. Het certificaat is gestempeld.', effects: [{ t: 'click', x: 5 }, { t: 'res', res: 'paraaf', x: 1.25 }] },
    { name: 'Lopende Band', desc: 'Medewerkers uit fase 1 werken 2× zo hard.', flavor: 'Formulier in, paraaf erop, formulier uit. Zen.', effects: [{ t: 'phaseGen', phase: 1, x: 2 }] },
    { name: 'Snelle Sollicitatie', desc: 'Functie-eisen voor doorgroeien 25% lager.', flavor: 'Het sollicitatiegesprek heet nu een kennismaking. Het duurt even lang.', effects: [{ t: 'rankCost', x: 0.75 }] },
    { name: 'Ervaren Kracht', desc: 'Alle productie ×1,1 voor elke functie die je deze ronde bent doorgegroeid.', flavor: "Elke nieuwe titel komt met een nieuwe handtekening. Die oefen je 's avonds.", effects: [{ t: 'perRank', x: 1.1 }] },
    { name: 'Formulier in Zevenvoud', desc: 'Mijlpalen ×2 in plaats van ×1,5.', flavor: 'Eén voor het archief, één voor het archief van het archief, en vijf voor de zekerheid.', effects: [{ t: 'milestone', add: 0.5 }] },
    { name: 'Lopende Band 2.0', desc: 'Medewerkers uit fase 2 en 3 werken 5× zo hard, die uit fase 1 nog eens 2×.', flavor: 'Nu met agile sprints van precies één paraaf.', effects: [{ t: 'phaseGen', phase: 2, x: 5 }, { t: 'phaseGen', phase: 3, x: 5 }, { t: 'phaseGen', phase: 1, x: 2 }] },
    { name: 'Uitvoeringstoets Totaal', desc: 'Alle productie 5×.', flavor: 'Uitvoerbaar bevonden. Door de uitvoering zelf.', effects: [{ t: 'all', x: 5 }] },
  ]),

  ...branch('beleid', [
    { name: 'Nota van Toelichting', desc: 'Overleg 2×.', flavor: 'Licht de nota toe. Daarvoor is een nota nodig.', phase: 2, effects: [{ t: 'res', res: 'overleg', x: 2 }] },
    { name: 'Agenda op Orde', desc: 'Begin elke ronde met Agenda-Tetris.', flavor: 'Het agendapunt "agenda" staat bovenaan.', phase: 2, effects: [{ t: 'keepUpgrades', ids: ['i_agendatetris'] }] },
    { name: 'Beleidskader', desc: 'Notulen 2×. Overleg 1,5×.', flavor: 'Een kader om binnen te denken. Buiten het kader staat nog een kader.', phase: 2, effects: [{ t: 'notabene', x: 2 }, { t: 'res', res: 'overleg', x: 1.5 }] },
    { name: 'Bestuurlijke Drukte', desc: 'Alle productie +2% voor elke innovatie die je deze ronde hebt.', flavor: 'Elke innovatie krijgt een eigen stuurgroep. Dat werkt verrassend goed.', effects: [{ t: 'perUpgrade', pct: 0.02 }] },
    { name: 'Politiek-Bestuurlijke Sensitiviteit', desc: 'Events 1,5× zo vaak en 2× zo sterk.', flavor: 'Je voelt een Kamervraag aankomen voordat het Kamerlid hem bedenkt.', effects: [{ t: 'eventFreq', x: 1.5 }, { t: 'eventPower', x: 2 }] },
    { name: 'Coalitie van Welwillenden', desc: 'Kamerbrieven 4×.', flavor: 'Iedereen is het eens. Over de planning van het volgende overleg.', phase: 3, effects: [{ t: 'res', res: 'kamerbrief', x: 4 }] },
    { name: 'Kamerbrief over Kamerbrieven', desc: 'De bonussen van overleg, Kamerbrieven en archief 1,5× sterker.', flavor: 'De Kamer is geïnformeerd over hoe de Kamer geïnformeerd wordt.', effects: [{ t: 'resBoost', x: 1.5 }] },
    { name: 'Beleid Zonder Einde', desc: 'Overleg 10×. Alle productie 3×.', flavor: 'Het beleid wordt geëvalueerd. De evaluatie wordt beleid.', effects: [{ t: 'res', res: 'overleg', x: 10 }, { t: 'all', x: 3 }] },
  ]),

  ...branch('iv', [
    {
      name: 'Secretariaat in Vaste Dienst',
      desc: 'Begin elke ronde met de Brievenbus en het Secretariaat.',
      flavor: 'Het secretariaat overleeft elke reorganisatie. Dat is altijd al zo geweest.',
      effects: [{ t: 'keepUpgrades', ids: ['p_1', 'pa_1'] }],
    },
    { name: 'Informatieplan', desc: 'Wervingen en aanbestedingen duren de helft. Medewerkers 5% goedkoper.', flavor: 'Een plan om informatie te plannen.', effects: [{ t: 'tender', x: 0.5 }, { t: 'cost', x: 0.95 }] },
    { name: 'Kennisborging', desc: 'Begin elke ronde met de Koffieautomaat en het Flexplekkenbeleid.', flavor: 'De kennis zit nu in een wiki. De wiki zit in een map.', effects: [{ t: 'keepUpgrades', ids: ['i_koffie', 'i_flexplek'] }] },
    { name: 'Datastrategie', desc: 'Innovaties in de Innovatieboom 25% goedkoper. Tools 50% goedkoper.', flavor: 'Data is het nieuwe goud. We bewaren het in de kluis, ongelezen.', effects: [{ t: 'upgradeCost', kind: 'innovatie', x: 0.75 }, { t: 'upgradeCost', kind: 'tool', x: 0.5 }] },
    { name: 'Snel Bouwen', desc: 'Tandwiel werft vanaf de start zelf medewerkers (gratis, eigen budget). Vacatures starten vanzelf.', flavor: 'Geen aanbesteding, geen offerte, geen koffie. Gewoon bouwen.', effects: [{ t: 'autobuy', what: 'gens' }, { t: 'tenderAuto' }] },
    { name: 'Open Source First', desc: 'Tools nog eens 75% goedkoper. Notulen 3×.', flavor: 'De broncode is openbaar. De vergadernotulen ook, helaas.', effects: [{ t: 'upgradeCost', kind: 'tool', x: 0.25 }, { t: 'notabene', x: 3 }] },
    { name: 'Datagedreven Werken', desc: 'LAMA dashboard-bonus +2. Alle productie +1% voor elke innovatie die je deze ronde hebt.', flavor: 'Het dashboard adviseert meer dashboards. Advies overgenomen.', effects: [{ t: 'luma', add: 2 }, { t: 'perUpgrade', pct: 0.01 }] },
    { name: 'Informatiehuishouding op Orde', desc: 'Alle productie 3×. Reorganisaties leveren 1,5× zoveel schaalverhogingen op.', flavor: 'Alles is terug te vinden. Zoek alleen niet.', effects: [{ t: 'all', x: 3 }, { t: 'prestige', x: 1.5 }] },
  ]),

  ...branch('autonomie', [
    { name: 'Exitstrategie', desc: 'Afhankelijkheid van MegaSoft −10%.', flavor: 'De nooduitgang is gevonden. Hij zit achter een licentiemuur.', effects: [{ t: 'dep', add: -10 }] },
    { name: 'Eigen Sleutelbeheer', desc: 'Geen storingen meer. Afhankelijkheid −5%.', flavor: 'De sleutel ligt in kast 4. Het secretariaat weet waar.', effects: [{ t: 'noOutage' }, { t: 'dep', add: -5 }] },
    { name: 'Zelf Hosten', desc: 'Geen licentieafdracht meer aan MegaSoft.', flavor: 'De server staat in de kelder. Hij bromt tevreden.', effects: [{ t: 'noCut' }] },
    { name: 'Organisatiegeheugen', desc: 'Alle productie +5% voor elke reorganisatie die je ooit deed.', flavor: 'Elke reorganisatie laat een map achter. Samen vormen ze een kast vol wijsheid.', effects: [{ t: 'perReorg', pct: 0.05 }] },
    { name: 'Federatief Samenwerken', desc: 'Alle productie × (1 + autonomie% / 50).', flavor: 'Samen sterk, apart gehost.', effects: [{ t: 'autonomyBonus' }] },
    { name: 'Soevereine Stack', desc: 'Autonomie-stappen 90% goedkoper.', flavor: 'Van de kabel tot de knop: van ons. Behalve de knop.', effects: [{ t: 'upgradeCost', kind: 'autonomie', x: 0.1 }] },
    { name: 'Eigen Glasvezel', desc: 'Begin elke ronde met de eerste twee autonomie-stappen. Organisatiegeheugen 2× zo sterk.', flavor: 'Onder de Afsluitdijk door, met een lusje voor de zekerheid.', effects: [{ t: 'keepUpgrades', ids: ['a_0', 'a_1'] }, { t: 'perReorg', pct: 0.05 }] },
    { name: 'Strategische Autonomie', desc: 'Afhankelijkheid −20%. Alle productie 3×.', flavor: 'Van niemand meer afhankelijk. Ook niet van de vraag waarom.', effects: [{ t: 'dep', add: -20 }, { t: 'all', x: 3 }] },
  ]),

  // Kabinet (ontgrendeld via coalitieakkoord)
  { id: 'k1', branch: 'kabinet', name: 'Ministeriële Regeling', desc: 'Alle productie 10×.', cost: 500, requires: ['u7|b7|i7|a7'], effects: [{ t: 'all', x: 10 }] },
  { id: 'k2', branch: 'kabinet', name: 'Algemene Maatregel van Bestuur', desc: 'Reorganisaties leveren 3× zoveel schaalverhogingen op.', cost: 1_500, requires: ['k1'], effects: [{ t: 'prestige', x: 3 }] },
  { id: 'k3', branch: 'kabinet', name: 'Grondwetswijziging (tweede lezing)', desc: 'Alle productie 100×.', cost: 5_000, requires: ['k2'], effects: [{ t: 'all', x: 100 }] },
];

export const SKILL_BY_ID: Record<string, SkillNode> = Object.fromEntries(SKILLS.map((n) => [n.id, n]));

/** Kosten van de functies in het oude Functiehuis (v1), om bij het overstappen alles terug te geven. */
export const OLD_SKILL_COST: Record<string, number> = {
  root: 1, b1: 2, b2: 5, b3a: 15, b3b: 15, b4: 50, b5: 200, u1: 2, u2: 5, u3a: 15, u3b: 15, u4: 50, u5: 200,
  i1: 2, i2: 5, i3a: 15, i3b: 15, i4: 50, i5: 200, d1: 2, d2: 5, d3a: 15, d3b: 15, d4: 50, d5: 200, k1: 500, k2: 1_500, k3: 5_000,
};
