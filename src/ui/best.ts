import { RANKS } from '../data/hierarchy';
import { UPGRADES, UPGRADE_BY_ID } from '../data/upgrades';
import { upgradeAvailable } from '../engine/actions';
import { uiBest, type Option } from '../engine/advice';
import { canAfford, canPromote, genVisible, rankAllows, reorgAdvice, upgradeCost, type Rates, type ReorgAdvice } from '../engine/formulas';
import { GENERATORS } from '../data/generators';
import type { GameState, UpgradeDef } from '../engine/types';

export type BestChoice =
  | { kind: 'tender'; id: string }
  | { kind: 'promo' }
  | { kind: 'career'; upg: UpgradeDef }
  | { kind: 'pick'; pick: Option }
  | { kind: 'reorg'; adv: ReorgAdvice }
  | null;

/** De ene beste keuze van dit moment. Bron voor zowel de ⭐-kaart als de ⭐ in de navigatie. */
export function bestChoice(s: GameState, rates: Rates): BestChoice {
  if (s.settings.assistantOff) return null; // zonder hulp spelen
  // Een vacature uitzetten kost niets en loopt op de achtergrond: altijd meteen doen.
  const tender = openTender(s);
  if (tender) return { kind: 'tender', id: tender };
  if (RANKS[s.rank + 1] && canPromote(s, rates.mods, rates.basePps)) return { kind: 'promo' };
  // Innovaties die doorgroeien zelf makkelijker maken (geen extra productie, wel lagere functie-eisen)
  const career = RANKS[s.rank + 1] && UPGRADES.find((u) => u.effects.some((e) => e.t === 'rankCost') && upgradeAvailable(s, u) && canAfford(s, upgradeCost(u, rates.mods)));
  if (career) return { kind: 'career', upg: career };
  const pick = uiBest(s, rates);
  if (pick) return { kind: 'pick', pick };
  const adv = reorgAdvice(s, rates);
  return adv.gain > 0 ? { kind: 'reorg', adv } : null;
}

/** Een functie waarvoor je nu een vacature kunt uitzetten (nog niet gestart). */
export function openTender(s: GameState): string | null {
  if (s.formatie > 0) return null;
  const g = GENERATORS.find((g) => g.tender > 0 && !s.tenderDone[g.id] && s.tenderLeft[g.id] === undefined && genVisible(s, g) && rankAllows(s, g));
  return g?.id ?? null;
}

/** In welke hoofdgroep (tab) zit de beste keuze? */
export function bestGroup(b: BestChoice): 'werk' | 'innovaties' | 'loopbaan' | null {
  if (!b) return null;
  if (b.kind === 'promo' || b.kind === 'reorg') return 'loopbaan';
  if (b.kind === 'tender') return 'werk';
  if (b.kind === 'career') return 'innovaties';
  return b.pick.kind === 'gen' ? 'werk' : 'innovaties';
}

/** Op welk (sub)tabblad staat een innovatie? */
export function upgradeTab(id: string): 'innovaties' | 'tools' | 'autonomie' {
  const u = UPGRADE_BY_ID[id];
  if (u?.kind === 'tool') return 'tools';
  if (u?.kind === 'autonomie') return 'autonomie';
  return 'innovaties';
}

/** Op welk tabblad staat de beste keuze precies? (Voor de ⭐ op subtabbladen en om er direct heen te gaan.) */
export function bestTab(b: BestChoice): string | null {
  if (!b) return null;
  if (b.kind === 'promo') return 'doorgroeien';
  if (b.kind === 'tender') return 'medewerkers';
  if (b.kind === 'reorg') return 'reorg';
  if (b.kind === 'career') return upgradeTab(b.upg.id);
  return b.pick.kind === 'gen' ? 'medewerkers' : upgradeTab(b.pick.id);
}
