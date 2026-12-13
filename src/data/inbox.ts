import type { GameState, ResId, UpgradeDef } from '../engine/types';

/** Communicatiemiddelen: van fax naar kwantumpost. Index = niveau. */
export const MEDIA = [
  { name: 'Fax', icon: '📠', every: 7, secs: 3, item: 'fax' },
  { name: 'Post', icon: '✉️', every: 5, secs: 2.5, item: 'brief' },
  { name: 'E-mail', icon: '📧', every: 3, secs: 1.8, item: 'mail' },
  { name: 'Chat (met emoji-reacties)', icon: '💬', every: 2, secs: 1.4, item: 'chatbericht' },
  { name: 'Holografische Memo', icon: '🪩', every: 1.4, secs: 1.1, item: 'hologram' },
  { name: 'Neuro-inbox', icon: '🧠', every: 1, secs: 0.9, item: 'gedachte' },
  { name: 'Kwantumpost', icon: '⚛️', every: 0.7, secs: 0.7, item: 'kwantumbericht' },
];

export const ACTIONS = [
  { label: 'Behandelen', key: '1', color: 'red', hint: 'Spoed, Kamervragen, verzoeken aan ons' },
  { label: 'Doorsturen', key: '2', color: 'yellow', hint: 'Niet voor ons, ander departement' },
  { label: 'Archiveren', key: '3', color: 'blue', hint: 'Ter informatie, nieuwsbrieven, cc' },
] as const;

/** Onderwerpen per actie. Het label (tag) verraadt wat je moet doen. */
export const SUBJECTS: { tag: string; text: string }[][] = [
  [
    { tag: 'SPOED', text: 'Verzoek om spoedige reactie op eerder verzoek om reactie' },
    { tag: 'SPOED', text: 'Graag vandaag nog uw paraaf (deadline: gisteren)' },
    { tag: 'KAMERVRAAG', text: 'Kamervraag over de wachttijd bij het beantwoorden van Kamervragen' },
    { tag: 'VERZOEK', text: 'Aanvraag formulier A-38 (bijgevoegd: formulier A-37)' },
    { tag: 'SPOED', text: 'Urgent: vergaderverzoek voor afstemming over urgentie' },
    { tag: 'VERZOEK', text: 'Burger vraagt waar hij een vraag kan stellen' },
    { tag: 'KAMERVRAAG', text: 'Schriftelijke vragen over de schriftelijke vragen van vorige week' },
  ],
  [
    { tag: 'NIET VOOR ONS', text: 'Vraag over waterpeil (bedoeld voor het waterschap)' },
    { tag: 'ANDER DEPT.', text: 'Verzoek om subsidie voor een subsidieloket' },
    { tag: 'NIET VOOR ONS', text: 'Klacht over parkeerplaats bij een ander ministerie' },
    { tag: 'ANDER DEPT.', text: 'Graag uw reactie namens een ministerie dat niet bestaat' },
    { tag: 'NIET VOOR ONS', text: 'Iemand zoekt zijn fiets. Hij staat niet in ons archief. Toch?' },
    { tag: 'ANDER DEPT.', text: 'Vraag die eigenlijk bij Financiën hoort (zoals altijd)' },
  ],
  [
    { tag: 'TER INFO', text: 'Nieuwsbrief: nieuwe nieuwsbrief over de nieuwsbrief' },
    { tag: 'CC', text: 'RE: RE: FW: RE: allen beantwoorden: bedankt!' },
    { tag: 'TER INFO', text: 'Uitnodiging borrel (vorige week, maar toch leuk om te weten)' },
    { tag: 'CC', text: 'Ter kennisname: kennisgeving van kennisname' },
    { tag: 'TER INFO', text: 'Afwezigheidsmelding: ik ben tot nader order afwezig' },
    { tag: 'CC', text: 'Notulen van een overleg waar je niet bij was (wel genotuleerd door NotaBeter)' },
  ],
];

/** Welke resource levert een stuk op, afhankelijk van de fase. */
export function itemResource(phase: number, rand: () => number): ResId {
  const r = rand();
  if (phase >= 3 && r < 0.2) return 'kamerbrief';
  if (phase >= 2 && r < 0.4) return 'overleg';
  return 'paraaf';
}

export const INBOX_CAP = 40;
export const BACKLOG_FREE = 15;

/** Achterstand: −1% productie per stuk boven de 15, max −25%. */
export function backlogPenalty(n: number): number {
  return Math.min(0.25, Math.max(0, n - BACKLOG_FREE) * 0.01);
}

export function mediaLevel(s: GameState): number {
  let l = 0;
  for (let i = 1; i < MEDIA.length; i++) if (s.upgrades[`p_${i}`]) l = i;
  return l;
}

const earned = (n: number) => (s: GameState) => s.resRun.paraaf >= n;
const phase = (p: number) => (s: GameState) => s.phase >= p;

export const POST_UPGRADES: UpgradeDef[] = [
  { id: 'p_1', kind: 'post', line: 'post', branch: 'post', name: 'Brievenbus', desc: 'Van fax naar post: er komt vaker iets binnen en het levert meer op.', flavor: 'Met een klepje. Het klepje klemt een beetje, dat hoort zo.', cost: { paraaf: 400 }, unlock: earned(150), effects: [] },
  { id: 'p_2', kind: 'post', line: 'post', branch: 'post', requires: ['p_1'], name: 'E-mail', desc: 'Post wordt e-mail. Veel vaker, en meer waard.', flavor: 'Iedereen in de cc. Voor de zekerheid.', cost: { paraaf: 60_000 }, effects: [] },
  { id: 'p_3', kind: 'post', line: 'post', branch: 'post', requires: ['p_2'], rank: 3, name: 'Chat (met emoji-reacties)', desc: 'Berichten komen in een rap tempo binnen. 👍', flavor: '"Snelle vraag!" (het is nooit een snelle vraag)', cost: { paraaf: 2e7, overleg: 2_000 }, effects: [] },
  { id: 'p_4', kind: 'post', line: 'post', branch: 'post', requires: ['p_3'], rank: 11, name: 'Holografische Memo', desc: 'Memo\'s zweven je kantoor binnen. Nog sneller, nog meer.', flavor: 'Ze blijven boven je bureau hangen tot je ze afhandelt. Ook \'s nachts.', cost: { paraaf: 5e10, kamerbrief: 2_000 }, effects: [] },
  { id: 'p_5', kind: 'post', line: 'post', branch: 'post', requires: ['p_4'], rank: 14, name: 'Neuro-inbox', desc: 'Berichten komen rechtstreeks binnen als gedachte.', flavor: 'Je denkt aan lunch. Er komt een vergaderverzoek binnen over lunch.', cost: { paraaf: 1e16, archief: 50 }, effects: [] },
  { id: 'p_6', kind: 'post', line: 'post', branch: 'post', requires: ['p_5'], lockText: 'Vereist fase 5', name: 'Kwantumpost', desc: 'Berichten zijn al beantwoord voordat ze verstuurd zijn.', flavor: 'De ontvangstbevestiging komt binnen vóór de verzending. Kafka knikt goedkeurend.', cost: { paraaf: 1e24, archief: 1e6 }, unlock: phase(5), effects: [{ t: 'inboxAuto', perSec: 5 }] },

  { id: 'pa_1', kind: 'post', line: 'postauto', branch: 'post', requires: ['p_1'], name: 'Secretariaat', desc: 'Handelt elke 4 seconden een stuk af (zonder combo).', flavor: 'Weet alles, regelt alles, en weet waar de sleutel van kast 4 ligt.', cost: { paraaf: 5_000 }, effects: [{ t: 'inboxAuto', perSec: 0.25 }] },
  { id: 'pa_2', kind: 'post', line: 'postauto', branch: 'post', requires: ['pa_1', 'p_2'], name: 'Standaardbrieven', desc: 'Het secretariaat werkt 3× zo snel. Post levert 50% meer op.', flavor: '"Geachte heer/mevrouw, hartelijk dank voor uw [ONDERWERP]."', cost: { paraaf: 500_000 }, effects: [{ t: 'inboxAuto', perSec: 0.5 }, { t: 'inboxValue', x: 1.5 }] },
  { id: 'pa_3', kind: 'post', line: 'postauto', branch: 'post', requires: ['pa_2', 't_kantlijn_0'], name: 'Kanttekening schrijft concept-antwoorden', desc: 'Nog eens 2 stukken per seconde automatisch. Post 2× waard.', flavor: 'De AI is het met zichzelf eens en ondertekent namens jou. Netjes.', cost: { paraaf: 1e9, notulen: 20_000 }, effects: [{ t: 'inboxAuto', perSec: 2 }, { t: 'inboxValue', x: 2 }] },
  { id: 'pa_4', kind: 'post', line: 'postauto', branch: 'post', requires: ['pa_3', 'p_4'], name: 'Automatische Ontvangstbevestiging', desc: 'Handelt 10 stukken per seconde af. Post 3× waard.', flavor: '"Uw bericht is ontvangen en wordt met de grootst mogelijke zorgvuldigheid genegeerd."', cost: { paraaf: 1e14, kamerbrief: 50_000 }, effects: [{ t: 'inboxAuto', perSec: 10 }, { t: 'inboxValue', x: 3 }] },
  { id: 'pa_5', kind: 'post', line: 'postauto', branch: 'post', requires: ['pa_4', 'p_5'], name: 'Postkamer in de Polder', desc: 'Handelt 50 stukken per seconde af. Post 10× waard.', flavor: 'Een complete postsorteerfabriek, gebouwd op 4 meter onder NAP.', cost: { paraaf: 1e19, archief: 2_000 }, effects: [{ t: 'inboxAuto', perSec: 50 }, { t: 'inboxValue', x: 10 }] },
];
