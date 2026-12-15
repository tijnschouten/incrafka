import type { FormState, GameState, InboxState, ResId } from './types';

export const SAVE_VERSION = 1;

export const zeroRes = (): Record<ResId, number> => ({ paraaf: 0, overleg: 0, notulen: 0, kamerbrief: 0, archief: 0 });

export const FORM_TYPES = [
  { name: 'Aanvraagformulier A-38', boxes: 1 },
  { name: 'Verzoek tot Aanvraag van Formulier B-12', boxes: 2 },
  { name: 'Melding Ontvangst Melding', boxes: 1 },
  { name: 'Formulier in Drievoud', boxes: 3 },
  { name: 'Verklaring van Geen Bezwaar tegen Verklaringen', boxes: 2 },
  { name: 'Machtiging tot Machtigen', boxes: 2 },
  { name: 'Wijzigingsformulier Wijzigingsformulier', boxes: 3 },
  { name: 'Bevestiging Ontvangstbevestiging', boxes: 1 },
  { name: 'Verlofaanvraag (Verlof om Verlof aan te Vragen)', boxes: 4 },
  { name: 'Declaratie Declaratieformulieren', boxes: 2 },
  { name: 'Overdrachtsdocument van het Overdrachtsdocument', boxes: 3 },
  { name: 'Formulier B-12 (zie A-38)', boxes: 5 },
];

export function newForm(serial: number, rand = Math.random): FormState {
  const type = Math.floor(rand() * FORM_TYPES.length);
  return { type, boxes: FORM_TYPES[type].boxes, filled: 0, serial };
}

export function newInbox(): InboxState {
  return { items: [], nextIn: 8, combo: 0, seq: 0, handled: 0, autoAcc: 0, returning: [], frontId: -1, frontAge: 0 };
}

export function initialState(): GameState {
  return {
    v: SAVE_VERSION,
    res: zeroRes(),
    resRun: zeroRes(),
    resLife: zeroRes(),
    gens: {},
    tenderDone: {},
    tenderLeft: {},
    compliance: {},
    teamBudget: 0,
    autoBudget: 0,
    upgrades: {},
    skills: {},
    skillTreeV: 2,
    meta: {},
    achievements: {},
    challengeDone: {},
    activeChallenge: null,
    phase: 1,
    maxPhase: 1,
    sv: 0,
    svTotal: 0,
    ca: 0,
    caTotal: 0,
    reorgs: 0,
    kabinetten: 0,
    bezwaren: 0,
    nota: 0,
    stats: {
      clicks: 0, forms: 0, playTime: 0, runTime: 0, eventsClicked: 0, tendersDone: 0,
      kantlijnStamps: 0, outagesSurvived: 0, ticketsFiled: 0, bestRunTime: 0, bestRun: 0,
      mailHandled: 0, mailWrong: 0, floorsBuilt: 0, promotions: 0, bestFlow: 0, doorgestroomd: 0, longestWait: 0,
    },
    form: { type: 0, boxes: 1, filled: 0, serial: 1 },
    floors: 1,
    rank: 0,
    inbox: newInbox(),
    flow: { n: 0, last: -10 },
    buffs: [],
    event: null,
    nextEventIn: 90,
    formatie: 0,
    ended: false,
    endSeen: false,
    settings: { notation: 'nl', buyAmount: 1, autobuyGens: true, autobuyUpgrades: true, reducedMotion: false, introSeen: false, sound: true, avatar: { skin: 0, hair: 1, style: 'kort', glasses: true }, jubileaSeenAt: 0 },
    lastSaved: Date.now(),
    notices: [],
    noticeSeq: 0,
  };
}

export function notify(s: GameState, text: string, kind: GameState['notices'][number]['kind'] = 'info') {
  s.noticeSeq += 1;
  s.notices.push({ id: s.noticeSeq, text, kind, at: Date.now() });
  if (s.notices.length > 3) s.notices.shift(); // max 3 tegelijk: anders wordt het onrustig
}
