import { actions } from '../store';
import { RANKS } from '../data/hierarchy';
import { PHASES } from '../data/phases';
import { fmt, fmtArea, fmtAreaShort, fmtShort } from '../engine/format';
import { RES_IDS } from '../engine/types';
import { RES_META, useS } from './common';

export function Header() {
  const { s, rates } = useS();
  const n = s.settings.notation;
  const phase = PHASES[s.phase - 1];
  const visible = RES_IDS.filter((r) => r === 'paraaf' || s.resRun[r] > 0 || s.resLife[r] > 0);
  const showDep = s.resLife.paraaf >= 500;

  return (
    <header className="top">
      <div className="brand">
        <div className="seal" aria-hidden>
          <span>IenW</span>
        </div>
        <div>
          <div className="ministry">Ministerie van Indieningen en Wachttijden</div>
          <div className="whoami">
            B. Ureaucraat · {RANKS[s.rank].name}
            {s.reorgs > 0 && <> · {s.reorgs}× gereorganiseerd</>}
            {s.kabinetten > 0 && <> · kabinet {s.kabinetten + 1}</>}
          </div>
        </div>
      </div>
      <div className="phase-badge" title={phase.sub}>
        <span className="phase-n">Fase {s.phase}</span>
        <span className="phase-name">{phase.name}</span>
      </div>
      <div className="resources">
        {visible.map((r) => (
          <div key={r} className={`res res-${r}`} title={`${RES_META[r].name}: ${r === 'archief' ? fmtArea(s.res[r], n) : fmt(s.res[r], n)}`}>
            <span className="res-icon">{RES_META[r].icon}</span>
            <span className="res-val">{r === 'archief' ? fmtAreaShort(s.res[r], n) : fmtShort(s.res[r], n)}</span>
            <span className="res-rate">
              {r === 'archief' ? `+${fmtShort(rates.pps[r] * 1e6, n)} m²/s` : `+${fmtShort(rates.pps[r] + (r === 'paraaf' ? rates.mods.autoClick * rates.clickValue : 0), n, true)}/s`}
            </span>
            <span className="res-name">{RES_META[r].name}</span>
          </div>
        ))}
      </div>
      {showDep && (
        <div className={`dep ${rates.dep > 60 ? 'high' : rates.dep > 20 ? 'mid' : 'low'}`} title="Afhankelijkheid van MegaSoft Kantoor 365. Hoe hoger, hoe meer licentieafdracht en storingen.">
          <div className="dep-label">Afhankelijkheid MegaSoft</div>
          <div className="dep-bar">
            <div className="dep-fill" style={{ width: `${rates.dep}%` }} />
          </div>
          <div className="dep-val">
            {rates.dep}% · afdracht {Math.round(rates.cut * 100)}%
          </div>
        </div>
      )}
      {s.buffs.length > 0 && (
        <div className="buffs">
          {s.buffs.map((b, i) => (
            <span key={i} className={`buff ${b.all && b.all < 1 ? 'bad' : b.cut ? 'bad' : ''}`}>
              {b.label} · {Math.ceil(b.left)}s
            </span>
          ))}
        </div>
      )}
      {s.activeChallenge && <div className="challenge-flag">Bezuinigingsronde actief</div>}
      <button className="mute" title={s.settings.sound ? 'Geluid uit' : 'Geluid aan'} onClick={() => actions.setting('sound', !s.settings.sound)}>
        {s.settings.sound ? '🔊' : '🔇'}
      </button>
    </header>
  );
}
