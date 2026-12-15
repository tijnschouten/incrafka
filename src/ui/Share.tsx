import { useState } from 'react';
import { RANKS } from '../data/hierarchy';
import { fmt, fmtTime } from '../engine/format';
import type { GameState } from '../engine/types';

export const SITE_URL = 'https://incrafka.nl';
export const REPO_URL = 'https://github.com/tijnschouten/incrafka';

/** Tekst om je voortgang te delen (bijvoorbeeld op LinkedIn). */
export function shareText(s: GameState, ending = false): string {
  const p = fmt(s.resLife.paraaf, 'nl');
  const r = s.reorgs;
  const reorgs = r > 0 ? ` en ${r} reorganisatie${r === 1 ? '' : 's'}` : '';
  const b = s.bezwaren;
  const body = ending
    ? `Ik heb het Ultieme Formulier ingediend bij het Ministerie van Aanvragen en Wachttijden${b > 0 ? `, en ${b} keer bezwaar gemaakt` : ''}. ${p} paraafjes${reorgs} en ${fmtTime(s.stats.playTime)} later: mijn aanvraag is in behandeling genomen. 🖋️`
    : `Ik ben nu ${RANKS[s.rank].name} bij het Ministerie van Aanvragen en Wachttijden. ${p} paraafjes${reorgs} later is mijn aanvraag nog steeds in behandeling. 🖋️`;
  return `${body}\n\nSpeel Incrafka: ${SITE_URL}`;
}

/** Deelknop: via het deelmenu van je telefoon, anders naar het klembord. */
export function ShareButton({ s, ending = false, label = '📣 Deel je carrière' }: { s: GameState; ending?: boolean; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const text = shareText(s, ending);
  const share = async () => {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setState('copied');
      setTimeout(() => setState('idle'), 2500);
    } catch {
      setState('manual');
    }
  };
  return (
    <div className="share">
      <button className="btn share-btn" onClick={share} title="Kopieer een tekstje over je voortgang, met een link naar het spel">
        {state === 'copied' ? '✓ Gekopieerd, plak het in je bericht' : label}
      </button>
      {state === 'manual' && <textarea className="share-text" readOnly value={text} rows={5} onFocus={(e) => e.currentTarget.select()} />}
    </div>
  );
}
