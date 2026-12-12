import type { GameState } from '../engine/types';
import { PHASE_RANK } from './hierarchy';
import { NL_KM2 } from './prestige';

export const PHASES = [
  { n: 1, name: 'Het Loket', sub: 'Elke paraaf telt.' },
  { n: 2, name: 'Het Overleg', sub: 'Goed dat we dit even met elkaar bespreken.' },
  { n: 3, name: 'Het Programma', sub: 'Programmatisch, integraal en interdepartementaal.' },
  { n: 4, name: 'De Archiefdelta', sub: 'Nederland: altijd al goed in land maken.' },
  { n: 5, name: 'Bureaucratische Singulariteit', sub: 'Er is geen buiten meer. Alleen het loket.' },
];

/** Bepaalt de fase: fase 2–4 krijg je met het mandaat van een functie, fase 5 als heel
 *  Nederland onder het archief ligt. */
export function phaseFor(s: GameState): number {
  if (s.rank >= PHASE_RANK[4] && s.resRun.archief >= NL_KM2) return 5;
  if (s.rank >= PHASE_RANK[4]) return 4;
  if (s.rank >= PHASE_RANK[3]) return 3;
  if (s.rank >= PHASE_RANK[2]) return 2;
  return 1;
}

/** Hoeveel van de wereld is bedekt met archief. Voor de voortgangsbalk. */
export const AREAS = [
  { name: 'Nederland', km2: NL_KM2 },
  { name: 'de Noordzee', km2: 575_000 },
  { name: 'Europa', km2: 10_180_000 },
  { name: 'de Aarde', km2: 510_000_000 },
  { name: 'de Maan', km2: 548_000_000 },
  { name: 'het Zonnestelsel (alle oppervlakken)', km2: 5.1e10 },
  { name: 'de Melkweg (bij benadering, in behandeling)', km2: 1e30 },
];
