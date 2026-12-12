// De hiërarchie: jouw eigen functie (doorgroeien) en wie wie begeleidt (span of control).

export interface Rank {
  name: string;
  cost: number; // paraafjes om door te groeien naar deze functie
  unlocks: string[]; // functies/onderdelen die je vanaf nu mag aannemen
  span?: number; // extra directe rapportages voor jou
  pps?: number; // functie-eis: zoveel paraafjes/s moet je organisatie draaien
  flavor: string;
}

/** Jouw carrièreladder. Index 0 = waar je begint. Je mag alleen aannemen wat onder jou staat. */
export const RANKS: Rank[] = [
  { name: 'Medior Beleidsmedewerker', cost: 0, unlocks: ['stagiair', 'junior'], flavor: 'Schaal 10. Je hebt een eigen bureau en een gedeelde plant.' },
  { name: 'Senior Beleidsmedewerker', cost: 500, pps: 25, unlocks: ['nietmachine'], flavor: 'Je mag nu "even sparren" zeggen zonder dat iemand opkijkt.' },
  { name: 'Strategisch Senior Beleidsmedewerker', cost: 5_000, pps: 200, unlocks: ['senior'], flavor: 'Strategisch betekent: je kijkt iets vaker uit het raam.' },
  { name: 'Coördinerend Strategisch Senior Beleidsmedewerker', cost: 30_000, pps: 2_000, unlocks: ['werkgroep'], flavor: 'Je coördineert de strategie van het senior-zijn. Je mag werkgroepen voorzitten.' },
  { name: 'Waarnemend Plaatsvervangend Teamleider a.i.', cost: 3_000_000, pps: 50_000, unlocks: [], span: 2, flavor: 'Je neemt waar voor de plaatsvervanger, tijdelijk, voor onbepaalde tijd.' },
  { name: 'Afdelingshoofd', cost: 1e7, pps: 100_000, unlocks: ['teamleider', 'stuurgroep'], flavor: 'Je hebt nu een kamer met een deur. De deur staat altijd open. Symbolisch.' },
  { name: 'Plaatsvervangend Clustermanager', cost: 1e9, pps: 1e7, unlocks: [], span: 2, flavor: 'Niemand weet wat een cluster is. Jij vervangt de baas ervan.' },
  { name: 'Clustermanager', cost: 5e9, pps: 1.5e7, unlocks: ['afdeling', 'klankbord'], flavor: 'Je managet nu het cluster. Het cluster is tevreden.' },
  { name: 'Plaatsvervangend Directeur', cost: 3e10, pps: 1e8, unlocks: [], span: 2, flavor: 'Je mag de directeur vervangen op recepties met bitterballen.' },
  { name: 'Directeur', cost: 1.5e11, pps: 6e8, unlocks: ['directie', 'vooroverleg'], flavor: 'Je agenda wordt beheerd door iemand die jouw agenda beter kent dan jij.' },
  { name: 'Plaatsvervangend Directeur-Generaal', cost: 6e11, pps: 2e9, unlocks: [], span: 3, flavor: 'Je hebt een dienstauto. Hij staat in de file, maar wel als dienstauto.' },
  { name: 'Secretaris-Generaal', cost: 2e12, pps: 5e9, unlocks: ['dg', 'kwartiermaker'], flavor: 'De hoogste ambtenaar van het ministerie. Tot nu toe.' },
  { name: 'Plaatsvervangend Secretaris-Generaal van de Secretarissen-Generaal', cost: 1e14, pps: 3e11, unlocks: ['uitvoering', 'programmadirectie'], flavor: 'Een nieuwe functie, speciaal voor jou opgericht door een werkgroep.' },
  { name: 'Coördinerend Secretaris-Generaal', cost: 3e15, pps: 1e13, unlocks: ['agentschap', 'idc'], flavor: 'Je coördineert de coördinatoren van de coördinatie.' },
  { name: 'Opperambtenaar van het Koninkrijk', cost: 1e17, pps: 3e14, unlocks: ['loket', 'zelfvergaderzaal'], flavor: 'Je wordt bij binnenkomst aangekondigd door een bode met een formulier.' },
  { name: 'Rijksbrede Coördinerend Opperambtenaar', cost: 3e18, pps: 1e16, unlocks: ['terugwerkend'], flavor: 'Rijksbreed. Dat betekent: ook de rijken.' },
  { name: 'Intercontinentaal Opperambtenaar', cost: 1e20, pps: 1e18, unlocks: ['kwantum'], flavor: 'Je staat op een postzegel. De postzegel moet nog worden goedgekeurd.' },
  { name: 'Ambtenaar van het Zonnestelsel', cost: 10e22, pps: 1e21, unlocks: ['dyson'], flavor: 'Mars heeft bezwaar aangetekend. Het bezwaar is in behandeling.' },
  { name: 'Ambtenaar van het Universum', cost: 10e28, pps: 1e27, unlocks: ['singulariteit'], flavor: 'Je hebt een kamer met een deur. De deur is het universum.' },
  { name: 'Plaatsvervangend Ambtenaar van het Multiversum', cost: 10e33, pps: 1e32, unlocks: ['multiversum'], flavor: 'Plaatsvervangend, want het origineel zit in een ander universum in een overleg.' },
];

/** Welke functie (rank-index) heb je nodig om dit onderdeel aan te nemen? */
export const GEN_RANK: Record<string, number> = {};
RANKS.forEach((r, i) => r.unlocks.forEach((id) => (GEN_RANK[id] = i)));

/** Wie wordt begeleid door wie. Alleen de lijnorganisatie; overleggen en archief begeleiden zichzelf. */
export const BOSS: Record<string, string> = {
  stagiair: 'junior',
  junior: 'senior',
  nietmachine: 'senior',
  senior: 'teamleider',
  teamleider: 'afdeling',
  afdeling: 'directie',
  directie: 'dg',
  uitvoering: 'dg',
  agentschap: 'dg',
  loket: 'agentschap',
  terugwerkend: 'agentschap',
};

/** Hoeveel ondergeschikten één eenheid begeleidt (alle soorten samen). */
export const SPAN: Record<string, number> = {
  junior: 4,
  senior: 4,
  teamleider: 6,
  afdeling: 5,
  directie: 4,
  dg: 6,
  agentschap: 4,
};

/** Hoeveel mensen jij zelf direct kunt begeleiden. */
/** Promoties die een nieuwe fase openen: pas met die functie heb je het mandaat. */
export const PHASE_RANK: Record<number, number> = { 2: 3, 3: 11, 4: 14 };
/** Welke fase opent deze functie (indien een)? */
export function phaseOpenedBy(rank: number): number | null {
  for (const p in PHASE_RANK) if (PHASE_RANK[p] === rank) return Number(p);
  return null;
}

export const YOUR_SPAN = 5;

export const CHILDREN: Record<string, string[]> = {};
for (const [c, b] of Object.entries(BOSS)) (CHILDREN[b] ??= []).push(c);

/** Hoort dit onderdeel bij de lijnorganisatie (en telt het dus mee in de hiërarchie)? */
export const IN_LINE = new Set<string>([...Object.keys(BOSS), ...Object.keys(SPAN)]);
