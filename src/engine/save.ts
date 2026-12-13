import { initialState, SAVE_VERSION } from './state';
import type { GameState } from './types';
import { GEN_RANK } from '../data/hierarchy';
import { OLD_SKILL_COST, SKILLTREE_VERSION } from '../data/skilltree';

export const SAVE_KEY = 'incrafka:save:v1';

/** Voegt een (mogelijk oudere/onvolledige) save samen met de standaardstate. */
export function hydrate(raw: unknown): GameState {
  const base = initialState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<GameState>;
  const s: GameState = {
    ...base,
    ...r,
    res: { ...base.res, ...r.res },
    resRun: { ...base.resRun, ...r.resRun },
    resLife: { ...base.resLife, ...r.resLife },
    stats: { ...base.stats, ...r.stats },
    settings: { ...base.settings, ...r.settings },
    form: { ...base.form, ...r.form },
    inbox: { ...base.inbox, ...r.inbox, items: r.inbox?.items ?? [], returning: r.inbox?.returning ?? [] },
    flow: { n: 0, last: -10 },
    floors: typeof r.floors === 'number' ? r.floors : base.floors,
    buffs: Array.isArray(r.buffs) ? r.buffs : [],
    notices: [],
    v: SAVE_VERSION,
  };
  for (const k of ['gens', 'tenderDone', 'tenderLeft', 'compliance', 'upgrades', 'skills', 'meta', 'achievements', 'challengeDone'] as const) {
    (s as unknown as Record<string, unknown>)[k] = { ...(r[k] ?? {}) };
  }
  // Nieuw Functiehuis: wie functies uit het oude had, krijgt alle punten terug om opnieuw te verdelen.
  if ((r.skillTreeV ?? 1) < SKILLTREE_VERSION) {
    let refund = 0;
    for (const id in s.skills) refund += OLD_SKILL_COST[id] ?? 0;
    s.sv += refund;
    s.skills = {};
    if (refund > 0) s.notices = [{ id: s.noticeSeq + 1, text: `Het Functiehuis is verbouwd. Je ${refund} schaalverhogingen staan klaar om opnieuw te verdelen.`, kind: 'info', at: Date.now() }];
  }
  s.skillTreeV = SKILLTREE_VERSION;
  // Oudere saves (van vóór de hiërarchie): geef je de functie die past bij wie je al in dienst hebt.
  if (typeof r.rank !== 'number') {
    let rank = 0;
    for (const id in s.gens) if (s.gens[id] > 0) rank = Math.max(rank, GEN_RANK[id] ?? 0);
    s.rank = rank;
  }
  return s;
}

export function serialize(s: GameState): string {
  return JSON.stringify({ ...s, notices: [], lastSaved: Date.now() });
}

export function deserialize(text: string): GameState {
  return hydrate(JSON.parse(text));
}

export function exportSave(s: GameState): string {
  const json = serialize(s);
  return btoa(unescape(encodeURIComponent(json)));
}

export function importSave(code: string): GameState {
  const json = decodeURIComponent(escape(atob(code.trim())));
  return deserialize(json);
}

export function saveLocal(s: GameState) {
  try {
    s.lastSaved = Date.now();
    localStorage.setItem(SAVE_KEY, serialize(s));
  } catch {
    /* opslag vol of geblokkeerd: dan maar niet */
  }
}

export function loadLocal(): GameState | null {
  try {
    const t = localStorage.getItem(SAVE_KEY);
    return t ? deserialize(t) : null;
  } catch {
    return null;
  }
}

export function clearLocal() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* niets */
  }
}
