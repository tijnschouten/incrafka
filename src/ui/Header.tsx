import { actions, useGame } from '../store';
import { canPromote, productionBreakdown, promotionPps } from '../engine/formulas';
import { useState } from 'react';
import { RANKS } from '../data/hierarchy';
import { CHALLENGE_BY_ID } from '../data/prestige';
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
          <span>AenW</span>
        </div>
        <div>
          <div className="ministry">Ministerie van Aanvragen en Wachttijden</div>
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
              {r === 'archief' ? `+${rates.pps[r] >= 0.1 ? `${fmtShort(rates.pps[r], n, true)} km²` : `${fmtShort(rates.pps[r] * 1e6, n)} m²`}/s` : `+${fmtShort(rates.pps[r] + (r === 'paraaf' ? rates.mods.autoClick * rates.clickValue : 0), n, true)}/s`}
            </span>
            <span className="res-name">{RES_META[r].name}</span>
          </div>
        ))}
        {showDep && (
          // Afhankelijkheid als vakje tussen de voorraden: zo past de bovenbalk ook met vijf voorraden op 1280 pixels.
          <div
            className={`res res-dep dep ${rates.dep > 60 ? 'high' : rates.dep > 20 ? 'mid' : 'low'}`}
            title={`Afhankelijkheid van MegaSoft Kantoor 365: ${rates.dep}%. Licentieafdracht: ${Math.round(rates.cut * 100)}% van je productie. Hoe hoger, hoe meer afdracht en storingen.`}
          >
            <span className="res-icon">☁️</span>
            <span className="res-val">{rates.dep}% <small>MegaSoft</small></span>
            <span className="res-rate">afdracht {Math.round(rates.cut * 100)}%</span>
            <span className="dep-bar" aria-hidden>
              <span className="dep-fill" style={{ width: `${rates.dep}%` }} />
            </span>
          </div>
        )}
      </div>
      {s.buffs.length > 0 && (
        <div className="buffs">
          {s.buffs.map((b, i) => (
            <span key={i} className={`buff ${b.all && b.all < 1 ? 'bad' : b.cut ? 'bad' : ''}`}>
              {b.label} · {Math.ceil(b.left)}s
            </span>
          ))}
        </div>
      )}
      {s.activeChallenge && (
        <button className="challenge-flag" title="Naar je bezuinigingsronde (daar kun je hem ook afbreken)" onClick={() => (location.hash = 'bezuinigingen')}>
          ✂️ {CHALLENGE_BY_ID[s.activeChallenge]?.name}: {fmtShort(s.resRun.paraaf, s.settings.notation)} / {fmtShort(s.challengeGoal ?? 0, s.settings.notation)}
        </button>
      )}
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
  const [open, setOpen] = useState(false);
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
    <div
      className={`prod ${ok ? 'ok' : ''}`}
      role="button"
      tabIndex={0}
      aria-expanded={open}
      onClick={() => setOpen((o) => !o)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpen((o) => !o)}
      title="Klik: waar komt je productie vandaan?"
    >
      {open && <ProdBreakdown onClose={() => setOpen(false)} />}
      <span className="prod-label">📈 Productie <span className="prod-more">▾</span></span>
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

const FACTOR_LABEL = {
  overleg: { name: 'Overleg-bonus', icon: '💬', what: 'overleg' },
  kamerbrief: { name: 'Kamerbrief-bonus', icon: '📜', what: 'Kamerbrieven' },
  archief: { name: 'Archief-bonus', icon: '🗄️', what: 'archief' },
  notulen: { name: 'Notulen-bonus', icon: '📝', what: 'notulen' },
} as const;

/** Uitsplitsing: medewerkers × de bonussen van je verzamelde grondstoffen = je productie. */
function ProdBreakdown({ onClose }: { onClose: () => void }) {
  const { s, rates } = useS();
  const n = s.settings.notation;
  const { staff, factors } = productionBreakdown(s, rates);
  const mx = (x: number) => `×${x < 100 ? x.toFixed(1).replace('.', ',') : fmtShort(x, n)}`;
  const onParaaf = factors.filter((f) => f.on === 'paraaf');
  const notulen = factors.find((f) => f.on === 'overleg');
  return (
    <div className="prod-break" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Waar komt je productie vandaan?">
      <div className="pb-head">
        <b>Waar komt je productie vandaan?</b>
        <button className="link" onClick={onClose} aria-label="Sluiten">✕</button>
      </div>
      <div className="pb-row">
        <span>👥 Je medewerkers</span>
        <b>{fmtShort(staff, n)}/s</b>
      </div>
      {onParaaf.map((f) => (
        <div className="pb-row" key={f.res}>
          <span>
            {FACTOR_LABEL[f.res].icon} {FACTOR_LABEL[f.res].name}
            <small>
              {fmtShort(f.total, n)} {FACTOR_LABEL[f.res].what} verzameld · 10× zoveel → {mx(f.next)}
            </small>
          </span>
          <b>{mx(f.x)}</b>
        </div>
      ))}
      <div className="pb-row pb-total">
        <span>= Productie</span>
        <b>{fmtShort(rates.pps.paraaf, n)}/s</b>
      </div>
      {notulen && (
        <p className="pb-note">
          {FACTOR_LABEL.notulen.icon} Notulen ({fmtShort(notulen.total, n)} verzameld) maken je overleggen {mx(notulen.x)} zo productief. Meer overleg maakt de overleg-bonus groter.
        </p>
      )}
      <p className="pb-note">
        De bonussen hangen af van wat je <b>deze ronde in totaal</b> verzamelde, en elke ×10 meer voegt minder toe. Bij een reorganisatie beginnen ze weer bij ×1, en dan
        groeien ze weer snel.
      </p>
    </div>
  );
}
