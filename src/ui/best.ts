import { RANKS } from '../data/hierarchy';
import { UPGRADES } from '../data/upgrades';
import { upgradeAvailable } from '../engine/actions';
import { uiBest, type Option } from '../engine/advice';
import { canAfford, canPromote, reorgAdvice, upgradeCost, type Rates, type ReorgAdvice } from '../engine/formulas';
import type { GameState, UpgradeDef } from '../engine/types';

export type BestChoice =
  | { kind: 'promo' }
  | { kind: 'career'; upg: UpgradeDef }
  | { kind: 'pick'; pick: Option }
  | { kind: 'reorg'; adv: ReorgAdvice }
  | null;

/** De ene beste keuze van dit moment. Bron voor zowel de ⭐-kaart als de ⭐ in de navigatie. */
export function bestChoice(s: GameState, rates: Rates): BestChoice {
  if (RANKS[s.rank + 1] && canPromote(s, rates.mods, rates.basePps)) return { kind: 'promo' };
  // Innovaties die doorgroeien zelf makkelijker maken (geen extra productie, wel lagere functie-eisen)
  const career = RANKS[s.rank + 1] && UPGRADES.find((u) => u.effects.some((e) => e.t === 'rankCost') && upgradeAvailable(s, u) && canAfford(s, upgradeCost(u, rates.mods)));
  if (career) return { kind: 'career', upg: career };
  const pick = uiBest(s, rates);
  if (pick) return { kind: 'pick', pick };
  const adv = reorgAdvice(s, rates);
  return adv.gain > 0 ? { kind: 'reorg', adv } : null;
}

/** In welke hoofdgroep (tab) zit de beste keuze? */
export function bestGroup(b: BestChoice): 'werk' | 'innovaties' | 'loopbaan' | null {
  if (!b) return null;
  if (b.kind === 'promo' || b.kind === 'reorg') return 'loopbaan';
  if (b.kind === 'career') return 'innovaties';
  return b.pick.kind === 'gen' ? 'werk' : 'innovaties';
}
