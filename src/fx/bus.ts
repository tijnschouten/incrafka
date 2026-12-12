// Klein gebeurtenissenkanaal tussen spellogica, scène, geluid en confetti.
export type FxEvent =
  | { type: 'stamp'; completed: boolean }
  | { type: 'hire'; gen: string; n: number }
  | { type: 'upgrade'; id: string }
  | { type: 'milestone'; gen: string; count: number }
  | { type: 'achievement'; name: string }
  | { type: 'phase'; phase: number }
  | { type: 'landmark'; name: string }
  | { type: 'event' }
  | { type: 'floor'; floors: number }
  | { type: 'promotion'; name: string }
  | { type: 'mail'; ok: boolean; combo: number }
  | { type: 'prestige'; kind: 'reorg' | 'kabinet' };

type Listener = (e: FxEvent) => void;
const listeners = new Set<Listener>();

export function on(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function emit(e: FxEvent) {
  for (const l of listeners) l(e);
}
