import type { ReactNode } from 'react';
import type { Rates } from '../engine/formulas';
import type { GameState } from '../engine/types';
import { GEN_BY_ID } from '../data/generators';
import { RANKS } from '../data/hierarchy';
import { PHASES } from '../data/phases';
import { INNOVATION_BRANCHES, TOOL_LINES, UPGRADE_BY_ID } from '../data/upgrades';
import { tenderTime } from '../engine/formulas';
import { fmtTime } from '../engine/format';
import { actions } from '../store';
import { bestArchiveBuy, bestChoice, upgradeTab } from './best';

/** Kleine knipogen onder het advies. Wisselen per advies, niet per tick. */
export const DISCLAIMERS = [
  'Gegenereerd door AI. Gecontroleerd door een werkgroep. Vastgesteld door de stuurgroep.',
  'Ambi kan fouten maken. Daar is een formulier voor.',
  'Getraind op veertig jaar notulen.',
  'Ambi is in pilotfase sinds 2019.',
  'Beantwoord binnen de wettelijke termijn: 0,3 seconde.',
  'Dit advies is tot stand gekomen zonder overleg. Excuses daarvoor.',
  'Ambi draait op eigen servers. Meestal.',
];

const fmtPct = (p: number) => (p >= 100 ? `×${(1 + p / 100).toFixed(1).replace('.', ',')}` : `+${Math.round(p)}%`);
export const hash = (t: string) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Waar staat deze innovatie? In mensentaal. */
function upgradeWhere(id: string): string {
  const u = UPGRADE_BY_ID[id];
  if (u.kind === 'tool') return `📍 Innovaties › Informatievoorziening › ${TOOL_LINES.find((t) => t.id === u.line)?.name ?? 'tools'}`;
  if (u.kind === 'autonomie') return '📍 Innovaties › Digitale Autonomie';
  const b = INNOVATION_BRANCHES.find((x) => x.id === u.branch);
  return b ? `📍 Innovatieboom › ${b.name}` : '📍 Innovatieboom';
}

/** Ga naar een tabblad en laat het doel even oplichten. */
function showMe(go: ((tab: string) => void) | undefined, tab: string | null, selector: string) {
  if (tab) go?.(tab);
  setTimeout(() => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.animate(
      [{ boxShadow: '0 0 0 0 rgba(224, 165, 38, 0.95)' }, { boxShadow: '0 0 0 12px rgba(224, 165, 38, 0)' }],
      { duration: 900, iterations: 3 },
    );
  }, 120);
}

export interface Advice {
  key: string;
  tone: string;
  text: ReactNode;
  where: string;
  action?: { label: string; run: () => void };
  /** Tweede tip: archief wordt los van paraafjes betaald, dus dit kan er altijd naast. */
  extra?: ReactNode;
}

export function describeAdvice(s: GameState, rates: Rates, go?: (tab: string) => void): Advice {
  const main = describeMain(s, rates, go);
  const arch = bestArchiveBuy(s, rates);
  if (!arch || arch.wait > 0) return main;
  const g = GEN_BY_ID[arch.id];
  return {
    ...main,
    extra: (
      <>
        🗄️ Met je archief: neem een <b>{g.name}</b>. Die verdient zich terug in ~{fmtTime(arch.payback)}.{' '}
        <button className="link" onClick={() => showMe(go, 'medewerkers', `[data-coach="gen-${g.id}"]`)}>
          Erheen →
        </button>
      </>
    ),
  };
}

function describeMain(s: GameState, rates: Rates, go?: (tab: string) => void): Advice {
  const best = bestChoice(s, rates);
  if (best?.kind === 'tender') {
    const g = GEN_BY_ID[best.id];
    const what = g.fte > 0 ? 'vacature' : 'aanbesteding';
    return {
      key: `tender-${g.id}`,
      tone: 'tender',
      text: (
        <>
          zet de {what} voor <b>{g.name}</b> uit. Kost niets; over {fmtTime(tenderTime(g, rates.mods))} kun je aannemen.
        </>
      ),
      where: `📍 Medewerkers › ${PHASES[g.phase - 1].name} (of hier direct)`,
      action: { label: g.fte > 0 ? 'Vacature uitzetten' : 'Aanbesteding starten', run: () => actions.startTender(g.id) },
    };
  }
  if (best?.kind === 'promo') {
    return {
      key: `promo-${s.rank}`,
      tone: 'promo',
      text: (
        <>
          je voldoet aan de eisen voor <b>{RANKS[s.rank + 1].name}</b>. Gefeliciteerd alvast!
        </>
      ),
      where: '📍 Loopbaan › Doorgroeien',
      action: { label: 'Erheen →', run: () => showMe(go, 'doorgroeien', '.promote-btn') },
    };
  }
  if (best?.kind === 'career') {
    const u = best.upg;
    return {
      key: `career-${u.id}`,
      tone: 'upg',
      text: (
        <>
          voer <b>{u.name}</b> door: doorgroeien wordt makkelijker.
        </>
      ),
      where: upgradeWhere(u.id),
      action: { label: 'Erheen →', run: () => showMe(go, upgradeTab(u.id), `[data-upg="${u.id}"]`) },
    };
  }
  if (best?.kind === 'reorg') {
    return {
      key: 'reorg',
      tone: 'reorg',
      text: (
        <>
          {best.adv.verdict === 'go' ? (
            <>
              een <b>reorganisatie</b> loont nu: +{best.adv.gain} schaalverhogingen, blijvend {fmtPct(best.adv.pct)} productie. Je begint opnieuw, maar gaat veel sneller.
            </>
          ) : (
            <>
              je groei vlakt af: de volgende schaalverhoging duurt nog ~{fmtTime(best.adv.toNext)}. Een <b>reorganisatie</b> levert nu blijvend {fmtPct(best.adv.pct)} productie op.
            </>
          )}
        </>
      ),
      where: '📍 Loopbaan › Reorganisatie',
      action: { label: 'Erheen →', run: () => showMe(go, 'reorg', '.prestige-box') },
    };
  }
  if (best?.kind === 'pick') {
    const p = best.pick;
    const pct = p.gainPct >= 10 ? Math.round(p.gainPct) : p.gainPct.toFixed(1).replace('.', ',');
    const wait = p.wait > 0 ? ` Nog ~${fmtTime(p.wait)} sparen.` : '';
    if (p.kind === 'gen') {
      const g = GEN_BY_ID[p.id];
      return {
        key: `gen-${p.id}`,
        tone: 'gen',
        text: (
          <>
            neem een <b>{g.name.toLowerCase()}</b> aan: <span className="bp-gain">+{pct}% inkomen</span>.{wait}
          </>
        ),
        where: `📍 Medewerkers › ${PHASES[g.phase - 1].name}`,
        action: { label: 'Erheen →', run: () => showMe(go, 'medewerkers', `[data-coach="gen-${p.id}"]`) },
      };
    }
    const u = UPGRADE_BY_ID[p.id];
    return {
      key: `upg-${p.id}`,
      tone: 'upg',
      text: (
        <>
          voer <b>{u.name}</b> door: <span className="bp-gain">+{pct}% inkomen</span>.{wait}
        </>
      ),
      where: upgradeWhere(p.id),
      action: { label: 'Erheen →', run: () => showMe(go, upgradeTab(p.id), `[data-upg="${p.id}"]`) },
    };
  }
  return {
    key: 'none',
    tone: 'none',
    text: <>niets dat zich nu snel terugverdient. Spaar voor je volgende functie; ik houd het in de gaten.</>,
    where: '',
  };
}
