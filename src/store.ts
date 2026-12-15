import { create } from 'zustand';
import * as A from './engine/actions';
import { computeMods, computeRates, type Rates } from './engine/formulas';
import { applyOffline, tick } from './engine/tick';
import { SAVE_KEY, clearLocal, exportSave, importSave, loadLocal, saveLocal } from './engine/save';
import { initialState, newForm, notify } from './engine/state';
import type { GameState, ResId } from './engine/types';
import { fmt, fmtTime } from './engine/format';
import { emit } from './fx/bus';
import { setSoundEnabled } from './fx/sound';
import { resetWatch, watch } from './fx/watch';
import { createBot } from './engine/bot';

const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
export const SPEED = Math.max(0.1, Number(params.get('speed')) || 1);
// Ontwikkelpaneel: altijd in `npm run dev`, in de build alleen met ?debug.
export const DEBUG = params.has('debug') || import.meta.env.DEV;

export interface HistoryPoint {
  t: number;
  pps: number;
  /** Productie per seconde van de andere resources (voor de kleine grafieken in LAMA). */
  res: Record<ResId, number>;
  reorgs: number;
  kab: number;
  rank: number;
  phase: number;
}

interface Store {
  s: GameState;
  rates: Rates;
  rev: number;
  history: HistoryPoint[];
  bump: () => void;
  act: <T>(fn: (s: GameState) => T) => T;
}

/** "Welkom terug" met wat je organisatie in je afwezigheid deed. */
function welcomeBack(simulated: number, away: number, gained: number): string {
  const capped = away > simulated + 60 ? ` (je organisatie werkt hooguit ${fmtTime(simulated)} door zonder jou)` : '';
  return `Welkom terug! Terwijl je weg was (${fmtTime(away)}) zette je organisatie ${fmt(gained, 'nl')} paraafjes${capped}.`;
}

function boot(): GameState {
  const loaded = loadLocal();
  if (!loaded) return initialState();
  if (loaded.form.boxes <= 0) loaded.form = newForm(1);
  const away = (Date.now() - loaded.lastSaved) / 1000;
  const before = loaded.resLife.paraaf;
  const simulated = applyOffline(loaded, away);
  if (simulated > 0) notify(loaded, welcomeBack(simulated, away, loaded.resLife.paraaf - before), 'info');
  return loaded;
}

const initial = boot();

export const useGame = create<Store>((set, get) => ({
  s: initial,
  rates: computeRates(initial),
  rev: 0,
  history: [],
  bump: () => set((st) => ({ rev: st.rev + 1, rates: computeRates(st.s) })),
  act: (fn) => {
    const r = fn(get().s);
    watch(get().s);
    get().bump();
    return r;
  },
}));

// ── Spellus ────────────────────────────────────────────────────────────
let last = performance.now();
let renderAcc = 0;
let saveAcc = 0;
let histAcc = 0;

let ffBusy = false;

// ── Eén tabblad tegelijk ────────────────────────────────────────────────
// Twee tabbladen van dezelfde site delen localStorage en zouden elkaars save
// overschrijven. Schrijft een ander tabblad, dan stopt dit tabblad met opslaan.
export const useTabGuard = create<{ other: boolean }>(() => ({ other: false }));
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === SAVE_KEY && e.newValue) useTabGuard.setState({ other: true });
  });
}
function persist(s: GameState) {
  if (useTabGuard.getState().other) return;
  saveLocal(s);
}

// ── Inkomsten per bron, laatste minuut ─────────────────────────────────
type Src = A.IncomeSource;
const SRCS: Src[] = ['stempel', 'post', 'medewerkers', 'events'];
const samples: Record<Src, number>[] = [];
let sampleAcc = 0;
export const useIncome = create<{ perMin: Record<Src, number>; total: number }>(() => ({
  perMin: { stempel: 0, post: 0, medewerkers: 0, events: 0 },
  total: 0,
}));
function sampleIncome() {
  samples.push({ ...A.income });
  if (samples.length > 61) samples.shift();
  const first = samples[0];
  const last = samples[samples.length - 1];
  const span = Math.max(1, samples.length - 1); // seconden
  const perMin = {} as Record<Src, number>;
  let total = 0;
  for (const k of SRCS) {
    perMin[k] = ((last[k] - first[k]) / span) * 60;
    total += perMin[k];
  }
  useIncome.setState({ perMin, total });
}

function loop() {
  const now = performance.now();
  if (ffBusy || useTabGuard.getState().other) {
    last = now;
    return;
  }
  // Begrens dt (achtergrondtabbladen): de rest gaat via offline-voortgang bij het laden.
  const dt = Math.min(5, (now - last) / 1000) * SPEED;
  last = now;
  const st = useGame.getState();
  const rates = tick(st.s, dt);
  watch(st.s);
  setSoundEnabled(st.s.settings.sound);
  renderAcc += dt;
  saveAcc += dt / SPEED;
  sampleAcc += dt / SPEED;
  if (sampleAcc >= 1) {
    sampleAcc = 0;
    sampleIncome();
  }
  histAcc += dt;
  if (histAcc >= 5) {
    histAcc = 0;
    const h = st.history.length > 240 ? st.history.slice(-240) : st.history.slice();
    h.push({ t: st.s.stats.playTime, pps: rates.pps.paraaf, res: { ...rates.pps }, reorgs: st.s.reorgs, kab: st.s.kabinetten, rank: st.s.rank, phase: st.s.phase });
    useGame.setState({ history: h });
  }
  if (renderAcc >= 0.1 * SPEED) {
    renderAcc = 0;
    useGame.setState((x) => ({ rev: x.rev + 1, rates }));
  }
  if (saveAcc >= 10) {
    saveAcc = 0;
    persist(st.s);
  }
}

export function startLoop() {
  last = performance.now();
  const id = setInterval(loop, 50);
  const onHide = () => persist(useGame.getState().s);
  window.addEventListener('beforeunload', onHide);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') onHide();
    else {
      // Na lang wegblijven: offline-voortgang toepassen i.p.v. een enorme dt.
      const s = useGame.getState().s;
      const away = (Date.now() - s.lastSaved) / 1000;
      if (away > 30) {
        const before = s.resLife.paraaf;
        const sim = applyOffline(s, away);
        if (sim > 0) notify(s, welcomeBack(sim, away, s.resLife.paraaf - before), 'info');
        s.lastSaved = Date.now();
      }
      last = performance.now();
    }
  });
  return () => clearInterval(id);
}

// ── Acties voor de UI ──────────────────────────────────────────────────
const act = <T,>(fn: (s: GameState) => T) => useGame.getState().act(fn);
const mods = () => computeMods(useGame.getState().s);

export const actions = {
  stamp: () =>
    act((s) => {
      const r = A.stamp(s, computeRates(s));
      emit({ type: 'stamp', completed: r.completed });
      return r;
    }),
  handleMail: (a: 0 | 1 | 2) =>
    act((s) => {
      const r = A.handleMail(s, a, computeRates(s));
      if (r) emit({ type: 'mail', ok: r.ok, combo: s.inbox.combo });
      return r;
    }),
  promote: () => act((s) => A.promote(s, mods())),
  buyGen: (id: string, n = 1) => act((s) => A.buyGen(s, id, mods(), n)),
  startTender: (id: string) => act((s) => A.startTender(s, id, mods())),
  buyUpgrade: (id: string) => act((s) => A.buyUpgrade(s, id, mods())),
  clickEvent: () => act((s) => A.clickEvent(s)),
  buySkill: (id: string) => act((s) => A.buySkill(s, id)),
  respec: () => act((s) => A.respec(s)),
  reorganize: () => act((s) => A.reorganize(s)),
  kabinetswissel: () => act((s) => A.kabinetswissel(s)),
  buyMeta: (id: string) => act((s) => A.buyMeta(s, id)),
  buyNota: () => act((s) => A.buyNota(s)),
  startChallenge: (id: string) => act((s) => A.startChallenge(s, id)),
  abandonChallenge: () => act((s) => A.abandonChallenge(s)),
  bezwaar: () => act((s) => A.bezwaar(s)),
  continueAfterEnd: () => act((s) => { s.endSeen = true; }),
  setting: <K extends keyof GameState['settings']>(k: K, v: GameState['settings'][K]) => act((s) => { s.settings[k] = v; }),
  /** Een melding tonen vanuit de interface (bijvoorbeeld: waar zet je iets weer aan?). */
  notice: (text: string) => act((s) => notify(s, text, 'info')),
  dismissNotice: (id: number) => act((s) => { s.notices = s.notices.filter((n) => n.id !== id); }),
  save: () => persist(useGame.getState().s),
  exportSave: () => exportSave(useGame.getState().s),
  importSave: (code: string) => {
    const s = importSave(code);
    resetWatch();
    useGame.setState({ s, rates: computeRates(s) });
    saveLocal(s);
  },
  hardReset: () => {
    clearLocal();
    resetWatch();
    const s = initialState();
    s.settings.introSeen = true;
    useGame.setState({ s, rates: computeRates(s), history: [] });
    saveLocal(s);
  },
  /** Testen: helemaal opnieuw beginnen, als nieuwe speler (met aanstellingsbrief en alle uitleg). */
  debugNewGame: () => {
    clearLocal();
    resetWatch();
    const s = initialState();
    useGame.setState({ s, rates: computeRates(s), history: [] });
    saveLocal(s);
    window.scrollTo(0, 0);
  },
  debugGive: (r: ResId, x: number) => act((s) => A.gain(s, r, Math.max(x, s.res[r] * x))),
  debugSv: (n: number) => act((s) => { s.sv += n; s.svTotal += n; }),
  debugCa: (n: number) => act((s) => { s.ca += n; s.caTotal += n; }),
};

// ── Ontwikkelen: laat de testbot vooruitspelen ─────────────────────────
export interface FastForward {
  phase?: number; // speel tot deze fase bereikt is
  minutes?: number; // of zoveel minuten speeltijd
}

export const useDev = create<{ busy: boolean; msg: string; stop: boolean }>(() => ({ busy: false, msg: '', stop: false }));

export function fastForward(target: FastForward) {
  if (ffBusy) return;
  const s = useGame.getState().s;
  s.settings.introSeen = true;
  const bot = createBot({ finale: false });
  const DT = 0.5;
  const maxT = (target.minutes ?? 120) * 60;
  const done = () => (target.phase ? s.phase >= target.phase : false) || bot.t >= maxT || s.ended;
  ffBusy = true;
  useDev.setState({ busy: true, stop: false, msg: 'Bot speelt…' });
  const chunk = () => {
    const until = performance.now() + 40;
    while (performance.now() < until && !done()) bot.step(s, DT);
    resetWatch();
    useGame.setState((x) => ({ rev: x.rev + 1, rates: computeRates(s) }));
    if (done() || useDev.getState().stop) {
      ffBusy = false;
      s.notices = []; // anders staat het scherm vol met tientallen jubilea-meldingen
      saveLocal(s);
      useDev.setState({ busy: false, msg: `Klaar: ${fmtTime(bot.t)} doorgespeeld, nu fase ${s.phase}.` });
      return;
    }
    useDev.setState({ msg: `Bot speelt… ${fmtTime(bot.t)} (fase ${s.phase}, ${s.reorgs} reorgs)` });
    setTimeout(chunk, 0);
  };
  chunk();
}
