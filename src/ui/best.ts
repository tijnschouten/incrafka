import { RANKS } from '../data/hierarchy';
import { UPGRADES, UPGRADE_BY_ID } from '../data/upgrades';
import { upgradeAvailable } from '../engine/actions';
import { archiveOptions, cachedOptions, type ArchiveBuy, type Option } from '../engine/advice';
import { canAfford, canPromote, delegatedTo, genVisible, rankAllows, reorgAdvice, upgradeCost, type Rates, type ReorgAdvice } from '../engine/formulas';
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
  // Heb je al genoeg gespaard voor het vorige advies? Dan blijft dat staan tot je het koopt (daarna pas doorgroeien).
  const kept = keptPick(s, rates);
  if (kept && kept.wait === 0) return { kind: 'pick', pick: kept };
  if (RANKS[s.rank + 1] && canPromote(s, rates.mods, rates.basePps)) return { kind: 'promo' };
  // Innovaties die doorgroeien zelf makkelijker maken (geen extra productie, wel lagere functie-eisen)
  const career =
    RANKS[s.rank + 1] &&
    UPGRADES.find((u) => u.effects.some((e) => e.t === 'rankCost') && upgradeAvailable(s, u) && upgradeTabOpen(s, u.id) && canAfford(s, upgradeCost(u, rates.mods)));
  if (career) return { kind: 'career', upg: career };
  // Reorganiseren alleen als het echt loont (zelfde oordeel als op het tabblad Reorganisatie):
  // een flinke bonus gaat voor een aankoop, een afvlakkende groei alleen als er niets beters te kopen is.
  const adv = reorgAdvice(s, rates);
  if (adv.verdict === 'go') return { kind: 'reorg', adv };
  const pick = stablePick(s, rates);
  if (pick) return { kind: 'pick', pick };
  return adv.verdict === 'slow' ? { kind: 'reorg', adv } : null;
}

/** Wanneer de tabbladen met innovaties verschijnen (gedeeld met de navigatie, zodat Ambi niets aanraadt wat je nog niet ziet). */
export const INNOV_TAB_OPEN: Record<'innovaties' | 'tools' | 'autonomie', (s: GameState) => boolean> = {
  innovaties: (s) => s.resLife.paraaf >= 50,
  tools: (s) => s.maxPhase >= 2,
  autonomie: (s) => s.resLife.paraaf >= 5_000,
};
export const upgradeTabOpen = (s: GameState, id: string) => INNOV_TAB_OPEN[upgradeTab(id)](s);

/** Een nieuw advies moet duidelijk beter zijn dan het vorige, anders blijft het vorige staan (geen geflipper). */
const SWITCH_MARGIN = 0.75;
let lastPick: string | null = null;
const optKey = (o: Option) => `${o.kind}:${o.id}`;

/** Opties die je nu kunt zien en waarvoor je hooguit twee minuten hoeft te sparen. */
function candidates(s: GameState, rates: Rates): Option[] {
  return cachedOptions(s, rates).filter((o) => o.wait < 120 && (o.kind === 'gen' || upgradeTabOpen(s, o.id)));
}

/** Het vorige advies, als het nog steeds een goede optie is (nog niet gekocht, nog te koop). */
function keptPick(s: GameState, rates: Rates): Option | null {
  return lastPick ? (candidates(s, rates).find((o) => optKey(o) === lastPick) ?? null) : null;
}

/**
 * De beste koop, maar stabiel: het vorige advies blijft staan tot je het koopt, tenzij er iets
 * duidelijk beters bijkomt. Zo spaar je niet voor iets dat net voor de finish geen beste koop meer is.
 */
export function stablePick(s: GameState, rates: Rates): Option | null {
  const all = candidates(s, rates);
  const top = all[0] ?? null;
  const kept = keptPick(s, rates);
  const pick = kept && (!top || kept.wait === 0 || top.score > kept.score * SWITCH_MARGIN) ? kept : top;
  lastPick = pick ? optKey(pick) : null;
  return pick;
}

/** Een functie waarvoor je nu een vacature kunt uitzetten (nog niet gestart). */
export function openTender(s: GameState): string | null {
  if (s.formatie > 0) return null;
  const g = GENERATORS.find((g) => g.tender > 0 && !s.tenderDone[g.id] && s.tenderLeft[g.id] === undefined && !delegatedTo(s, g.id) && genVisible(s, g) && rankAllows(s, g));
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

/** Beste koop voor je archief, stabiel (zelfde marge als het gewone advies). */
const archiveCache = new WeakMap<Rates, ArchiveBuy | null>();
let lastArchive: string | null = null;
export function bestArchiveBuy(s: GameState, rates: Rates): ArchiveBuy | null {
  if (s.settings.assistantOff || s.formatie > 0) return null;
  const hit = archiveCache.get(rates);
  if (hit !== undefined) return hit;
  const all = archiveOptions(s, rates);
  const top = all[0] ?? null;
  const kept = all.find((o) => o.id === lastArchive) ?? null;
  const best = kept && top && top.id !== kept.id && top.score > kept.score * SWITCH_MARGIN ? kept : top;
  lastArchive = best?.id ?? null;
  archiveCache.set(rates, best);
  return best;
}
