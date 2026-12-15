export type ResId = 'paraaf' | 'overleg' | 'notulen' | 'kamerbrief' | 'archief';
export const RES_IDS: ResId[] = ['paraaf', 'overleg', 'notulen', 'kamerbrief', 'archief'];

export type Cost = Partial<Record<ResId, number>>;

/** Data-gedreven effecten. Alle bronnen (innovaties, tools, skill tree, meta, uitdagingen) gebruiken dezelfde set. */
export type Effect =
  | { t: 'gen'; id: string; x: number } // vermenigvuldig één medewerker-type
  | { t: 'phaseGen'; phase: number; x: number } // alle medewerkers van een fase
  | { t: 'res'; res: ResId; x: number } // alle productie van een resource
  | { t: 'all'; x: number } // alles
  | { t: 'click'; x: number } // klikwaarde
  | { t: 'clickPps'; pct: number } // klik krijgt pct van paraafjes/s erbij
  | { t: 'cost'; x: number } // kosten medewerkers
  | { t: 'upgradeCost'; kind: 'tool' | 'autonomie' | 'innovatie'; x: number }
  | { t: 'syn'; id: string; per: string; pct: number } // id krijgt +pct per stuk `per`
  | { t: 'tender'; x: number } // aanbestedingstijd
  | { t: 'tenderAuto' } // aanbestedingen starten vanzelf
  | { t: 'dep'; add: number } // afhankelijkheid (negatief = minder afhankelijk)
  | { t: 'noCut' } // geen licentieafdracht
  | { t: 'noOutage' } // geen storingen
  | { t: 'autoClick'; perSec: number }
  | { t: 'eventFreq'; x: number }
  | { t: 'eventPower'; x: number }
  | { t: 'eventAuto' } // Stemvork: Kamervragen worden automatisch opgevangen
  | { t: 'notabene'; x: number } // conversie overleg -> notulen
  | { t: 'luma'; add: number } // LAMA-niveau (dashboards)
  | { t: 'resBoost'; x: number } // versterk resource -> paraaf multipliers
  | { t: 'milestone'; add: number } // mijlpaal-multiplier
  | { t: 'prestige'; x: number } // schaalverhogingen-opbrengst
  | { t: 'autobuy'; what: 'gens' | 'upgrades' }
  | { t: 'offline'; hours: number }
  | { t: 'formBonus'; x: number }
  | { t: 'autonomyBonus' } // alles x (1 + autonomie%/50)
  | { t: 'caBonus' } // alles x (1 + totaal coalitieakkoorden)
  | { t: 'notulenRecursion' } // NotaBeter: notulen versterken zichzelf
  | { t: 'startBoost' } // begin elke run met voorsprong
  | { t: 'skipFormatie' }
  | { t: 'noCompliance' } // nieuwe tools zonder compliance-traject
  | { t: 'unlockBranch'; branch: string }
  | { t: 'tabLuma' } // ontgrendelt LAMA-dashboard
  | { t: 'span'; add: number } // elke leidinggevende begeleidt +add mensen
  | { t: 'spanMult'; x: number } // alle begeleidingsruimte ×
  | { t: 'spanYou'; add: number } // jij begeleidt +add mensen direct
  | { t: 'rankCost'; x: number } // doorgroeien goedkoper
  | { t: 'inboxRate'; x: number } // post komt sneller binnen
  | { t: 'inboxValue'; x: number } // post levert meer op
  | { t: 'inboxAuto'; perSec: number } // post wordt automatisch afgehandeld
  | { t: 'startGens'; gens: Record<string, number> } // begin elke ronde met deze medewerkers
  | { t: 'keepUpgrades'; ids: string[] } // begin elke ronde met deze innovaties
  | { t: 'perUpgrade'; pct: number } // alles × (1 + pct × aantal innovaties deze ronde)
  | { t: 'perRank'; x: number } // alles × x^functie
  | { t: 'perReorg'; pct: number }; // alles × (1 + pct × aantal reorganisaties)

export interface GeneratorDef {
  id: string;
  name: string;
  plural: string;
  desc: string;
  phase: number;
  produces: ResId;
  /** Waarin de medewerker betaald wordt (standaard paraafjes). */
  costRes?: ResId;
  baseCost: number;
  growth: number;
  baseProd: number;
  tender: number; // seconden Europese aanbesteding
  icon: string;
  /** Hoeveel bureaus één eenheid inneemt (0 = geen bureau nodig). */
  fte: number;
  /** Land: kan alleen gebouwd worden achter een ander gebouw (bijv. polders achter dijken). */
  land?: { by: string; base: number; per: number };
  /** Versneller: maakt zelf niets, maar maakt deze gebouwen pct sterker per stuk. */
  boosts?: { ids: string[]; pct: number };
}

export type UpgradeKind = 'innovatie' | 'klik' | 'generator' | 'tool' | 'autonomie' | 'finale' | 'post';

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  flavor?: string;
  cost: Cost;
  kind: UpgradeKind;
  line?: string; // tool-lijn of 'autonomie'
  requires?: string[];
  unlock?: (s: GameState) => boolean;
  /** Innovatieboom: in welke tak staat deze innovatie? */
  branch?: string;
  /** Minimale functie (rank-index) om deze innovatie door te voeren. */
  rank?: number;
  /** Uitleg als `unlock` (nog) niet klopt, bv. "Vereist fase 5". */
  lockText?: string;
  effects: Effect[];
}

export interface SkillNode {
  id: string;
  branch: string;
  name: string;
  desc: string;
  cost: number;
  requires: string[];
  effects: Effect[];
  flavor?: string;
  /** Werkt pas vanaf deze fase (anders doet de functie nog niets). */
  phase?: number;
}

export interface MetaDef {
  id: string;
  name: string;
  desc: string;
  flavor?: string;
  cost: number;
  effects: Effect[];
}

export interface ChallengeDef {
  id: string;
  name: string;
  desc: string;
  /** Doel als exponent: uit de exponent van je beste ronde (log10 paraafjes) volgt die van het doel. */
  goalExp: (best: number) => number;
  /** Pas te starten vanaf zoveel reorganisaties. */
  minReorgs?: number;
  rewardDesc: string;
  reward: Effect[];
}

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  check: (s: GameState) => boolean;
  /** Voor tellende jubilea: [nu, doel], voor een voortgangsbalk. */
  progress?: (s: GameState) => [number, number];
}

export interface Buff {
  id: string;
  label: string;
  left: number;
  total: number;
  all?: number;
  res?: Partial<Record<ResId, number>>;
  cut?: number; // extra licentieafdracht
  shuffle?: boolean;
}

export interface ActiveEvent {
  id: string;
  left: number;
  x: number;
  y: number;
}

/** Correspondentie in het postvak. Actie: 0 = behandelen, 1 = doorsturen, 2 = archiveren. */
export interface InboxItem {
  id: number;
  action: 0 | 1 | 2;
  subject: number;
  /** Bijzonder stuk, bijv. het inwerkprogramma van je eerste stagiair. */
  special?: 'inwerk';
  res: ResId;
}

export interface InboxState {
  items: InboxItem[];
  nextIn: number;
  combo: number;
  seq: number;
  handled: number;
  autoAcc: number;
  returning: { item: InboxItem; left: number }[];
  /** Het stuk bovenaan en hoe lang het daar al ligt (s). Het secretariaat werkt van achteren, dus dit stuk blijft voor jou. */
  frontId: number;
  frontAge: number;
}

export interface FormState {
  type: number;
  boxes: number;
  filled: number;
  serial: number;
}

export type Notation = 'nl' | 'sci' | 'a4';

export interface Settings {
  notation: Notation;
  buyAmount: number; // 1, 10, 100, -1 = max
  autobuyGens: boolean;
  autobuyUpgrades: boolean;
  reducedMotion: boolean;
  introSeen: boolean;
  avatar: Avatar;
  jubileaSeenAt: number;
  /** Uitleg bij de eerste reorganisatie al getoond? */
  reorgMemoSeen?: boolean;
  /** Memo over het volledig gearchiveerde Multiversum al gezien. */
  multiverseSeen?: boolean;
  /** Uitlegstappen die al getoond/afgerond zijn (zie ui/coachSteps). */
  coachDone?: Record<string, boolean>;
  /** Geen uitleg meer tonen. */
  coachOff?: boolean;
  /** Zonder hulp spelen: geen advies van Ambi en geen ⭐-markeringen. */
  assistantOff?: boolean;
  sound: boolean;
}

export interface Stats {
  clicks: number;
  forms: number;
  playTime: number;
  runTime: number;
  eventsClicked: number;
  tendersDone: number;
  kantlijnStamps: number;
  outagesSurvived: number;
  ticketsFiled: number;
  bestRunTime: number;
  /** Meeste paraafjes in één ronde (sinds de laatste kabinetswissel of bezwaar). */
  bestRun: number;
  mailHandled: number;
  mailWrong: number;
  floorsBuilt: number;
  promotions: number;
  bestFlow: number;
  doorgestroomd: number;
  /** Langste tijd (s) dat één stuk post bovenaan je postvak bleef liggen. */
  longestWait: number;
}

export type HairStyle = 'kort' | 'lang' | 'krul' | 'knot' | 'kaal' | 'kuif';
/** Jouw poppetje: indexen in SKIN/HAIR van de scène. */
export interface Avatar {
  skin: number;
  hair: number;
  style: HairStyle;
  glasses: boolean;
}

export interface GameState {
  v: number;
  res: Record<ResId, number>;
  resRun: Record<ResId, number>;
  resLife: Record<ResId, number>;
  gens: Record<string, number>;
  tenderDone: Record<string, true>;
  tenderLeft: Record<string, number>;
  /** Tools die nog door het compliance-traject moeten (seconden). */
  compliance: Record<string, number>;
  /** Budget waarmee leidinggevenden zelf hun team aanvullen (los van jouw paraafjes). */
  teamBudget: number;
  /** Potje voor automatisch aannemen/doorvoeren: gevuld met hooguit de helft van je inkomen. */
  autoBudget: number;
  upgrades: Record<string, true>;
  skills: Record<string, true>;
  /** Versie van het Functiehuis waarmee de skills gekocht zijn (bij een nieuwe versie: punten terug). */
  skillTreeV?: number;
  meta: Record<string, true>;
  achievements: Record<string, number>;
  challengeDone: Record<string, true>;
  activeChallenge: string | null;
  /** Doel van de lopende bezuinigingsronde, vastgezet bij de start. */
  challengeGoal?: number;
  phase: number;
  maxPhase: number;
  sv: number;
  svTotal: number;
  ca: number;
  caTotal: number;
  reorgs: number;
  kabinetten: number;
  bezwaren: number;
  /** Hoe vaak de Voorjaarsnota is aangenomen (herhaalbaar coalitieakkoord). */
  nota: number;
  stats: Stats;
  form: FormState;
  floors: number;
  rank: number; // jouw functie (index in RANKS)
  inbox: InboxState;
  flow: { n: number; last: number };
  buffs: Buff[];
  event: ActiveEvent | null;
  nextEventIn: number;
  formatie: number;
  ended: boolean;
  endSeen: boolean;
  settings: Settings;
  lastSaved: number;
  notices: Notice[];
  noticeSeq: number;
}

export interface Notice {
  id: number;
  text: string;
  kind: 'achievement' | 'info' | 'event' | 'bad';
  at: number;
}
