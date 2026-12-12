import { actions, useGame } from '../store';
import { canPromote, promotionPps } from '../engine/formulas';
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
      <ProductionMeter />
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

/** Je productie per seconde: waar je eigenlijk op stuurt. Met trend en het doel voor je volgende functie. */
function ProductionMeter() {
  const { s, rates } = useS();
  const n = s.settings.notation;
  const history = useGame((x) => x.history);
  // zelfde getal als de functie-eis: wat je organisatie maakt (zonder je eigen stempels)
  const pps = rates.pps.paraaf;
  // trend: t.o.v. ongeveer een minuut geleden
  const past = history.length > 12 ? history[history.length - 13].pps : history[0]?.pps;
  const trend = past && past > 0 ? (rates.pps.paraaf / past - 1) * 100 : null;
  const need = promotionPps(s, rates.mods);
  const ok = need !== null && rates.basePps >= need;
  const boosted = rates.pps.paraaf > rates.basePps * 1.05;
  if (s.resLife.paraaf < 20) return null;
  return (
    <div className={`prod ${ok ? 'ok' : ''}`} title="Productie van je organisatie in paraafjes per seconde. Hier stuur je op: innovaties en een goed gevulde organisatie maken dit getal groter. Voor de functie-eis telt je vaste productie, zonder tijdelijke boosts.">
      <span className="prod-label">📈 Productie</span>
      <span className="prod-val">
        {fmtShort(pps, n, true)}<small>/s</small>
        {trend !== null && Math.abs(trend) >= 1 && (
          <span className={`prod-trend ${trend > 0 ? 'up' : 'down'}`}>
            {trend > 0 ? '▲' : '▼'} {Math.abs(trend) >= 1000 ? '×' + fmtShort(1 + trend / 100, n) : `${Math.round(Math.abs(trend))}%`}
          </span>
        )}
      </span>
      {need !== null && (
        <span className="prod-goal">
          {ok
            ? canPromote(s, rates.mods, rates.basePps) ? '✅ genoeg voor promotie' : '✅ eis gehaald, nog sparen'
            : boosted ? `boost telt niet: vast ${fmtShort(rates.basePps, n)} / ${fmtShort(need, n)}/s` : `doel promotie: ${fmtShort(need, n)}/s`}
        </span>
      )}
    </div>
  );
}
