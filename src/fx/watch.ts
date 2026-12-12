// Vergelijkt de state met de vorige keer en vuurt feestelijke gebeurtenissen af.
import { ACHIEVEMENT_BY_ID } from '../data/achievements';
import { RANKS } from '../data/hierarchy';
import { milestoneCount } from '../engine/formulas';
import type { GameState } from '../engine/types';
import { emit } from './bus';

interface Snap {
  phase: number;
  ach: Set<string>;
  gens: Record<string, number>;
  upgrades: number;
  reorgs: number;
  kabinetten: number;
  event: boolean;
  floors: number;
  rank: number;
}

let prev: Snap | null = null;

const snap = (s: GameState): Snap => ({
  phase: s.phase,
  ach: new Set(Object.keys(s.achievements)),
  gens: { ...s.gens },
  upgrades: Object.keys(s.upgrades).length,
  reorgs: s.reorgs,
  kabinetten: s.kabinetten,
  event: !!s.event,
  floors: s.floors,
  rank: s.rank,
});

export function watch(s: GameState) {
  const cur = snap(s);
  const p = prev;
  prev = cur;
  if (!p) return;

  if (cur.reorgs > p.reorgs) emit({ type: 'prestige', kind: 'reorg' });
  if (cur.kabinetten > p.kabinetten) emit({ type: 'prestige', kind: 'kabinet' });
  const reset = cur.reorgs > p.reorgs || cur.kabinetten > p.kabinetten;

  if (cur.phase > p.phase && !reset) emit({ type: 'phase', phase: cur.phase });

  for (const id of cur.ach) {
    if (p.ach.has(id)) continue;
    const a = ACHIEVEMENT_BY_ID[id];
    if (!a) continue;
    if (id.startsWith('l_')) emit({ type: 'landmark', name: a.name });
    else emit({ type: 'achievement', name: a.name });
  }

  if (!reset) {
    for (const id in cur.gens) {
      const before = p.gens[id] ?? 0;
      const now = cur.gens[id];
      if (now <= before) continue;
      emit({ type: 'hire', gen: id, n: now - before });
      if (milestoneCount(now) > milestoneCount(before)) {
        emit({ type: 'milestone', gen: id, count: now });
      }
    }
    if (cur.rank > p.rank) emit({ type: 'promotion', name: RANKS[cur.rank].name });
    if (cur.floors > p.floors) emit({ type: 'floor', floors: cur.floors });
    if (cur.upgrades > p.upgrades) emit({ type: 'upgrade', id: '' });
  }
  if (cur.event && !p.event) emit({ type: 'event' });
}

export function resetWatch() {
  prev = null;
}
