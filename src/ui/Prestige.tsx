import { CHALLENGES, CHALLENGE_BY_ID, METAS, NOTA_X, REORG_MIN, notaCost } from '../data/prestige';
import { challengeGoal, kabinetGain, nextReorgAt, reorgAdvice, reorgGain } from '../engine/formulas';
import { fmt, fmtTime } from '../engine/format';
import { actions } from '../store';
import { Bar, ConfirmButton, Panel, useS } from './common';

export function Reorganisatie() {
  const { s, rates } = useS();
  const n = s.settings.notation;
  const gain = reorgGain(s, rates.mods);
  const nextAt = nextReorgAt(s, rates.mods);
  const adv = reorgAdvice(s, rates);
  return (
    <Panel title="Reorganisatie" sub="Alles anders, zodat alles hetzelfde kan blijven. Maar dan beter.">
      <div className="prestige-box">
        <p>
          Bij een reorganisatie lever je je paraafjes, medewerkers, innovaties en tools in. Daarvoor krijg je <b>schaalverhogingen</b>: elk geeft permanent +5% productie, en je besteedt ze in{' '}
          <b>Het Functiehuis</b>.
        </p>
        <p className="upg-flavor">Je afdeling krijgt bovendien een fonkelnieuwe naam. Het briefpapier wordt al gedrukt.</p>
        {s.resRun.paraaf < REORG_MIN ? (
          <>
            <Bar value={s.resRun.paraaf} max={REORG_MIN} label={`${fmt(s.resRun.paraaf, n)} / ${fmt(REORG_MIN, n)} paraafjes deze run`} />
            <p className="hint">Een reorganisatie is pas bespreekbaar bij {fmt(REORG_MIN, n)} paraafjes in deze run.</p>
          </>
        ) : (
          <>
            <div className="big-gain">+{gain.toLocaleString('nl-NL')} schaalverhogingen</div>
            <div className={`reorg-advice ${adv.verdict}`}>
              {adv.verdict === 'go' && (
                <>
                  <b>✅ Reorganiseren loont nu.</b> Je permanente productiebonus stijgt met {Math.round(adv.pct)}%, en je krijgt {gain} punten voor het Functiehuis. Met die bonus ben je je huidige
                  stand meestal snel weer voorbij.
                </>
              )}
              {adv.verdict === 'slow' && (
                <>
                  <b>🟡 Doorspelen gaat traag:</b> de volgende schaalverhoging duurt nog ~{fmtTime(adv.toNext)}. Reorganiseren levert nu +{Math.round(adv.pct)}% bonus op. Prima moment, als je niet net
                  een dure aankoop gepland had.
                </>
              )}
              {adv.verdict === 'wait' && (
                <>
                  <b>⏳ Nog even doorspelen.</b> Nu zou je bonus maar {Math.round(adv.pct)}% stijgen,{' '}
                  {adv.toNext < 60 ? 'en je verdient er in rap tempo schaalverhogingen bij.' : <>en over ~{fmtTime(adv.toNext)} komt er alweer een schaalverhoging bij.</>}
                </>
              )}
            </div>
            <p className="hint">
              Volgende schaalverhoging bij {fmt(nextAt, n)} paraafjes · deze run duurt al {fmtTime(s.stats.runTime)}
            </p>
            <ConfirmButton className="btn big danger" onConfirm={actions.reorganize} confirmText="Ja, reorganiseren!">
              Reorganisatie doorvoeren
            </ConfirmButton>
          </>
        )}
      </div>
      <div className="stats-mini">
        Gereorganiseerd: {s.reorgs}× · snelste run: {s.stats.bestRunTime ? fmtTime(s.stats.bestRunTime) : '—'}
      </div>
    </Panel>
  );
}

export function Bezuinigingen() {
  const { s } = useS();
  const n = s.settings.notation;
  const active = s.activeChallenge ? CHALLENGE_BY_ID[s.activeChallenge] : null;
  return (
    <Panel title="Bezuinigingsrondes" sub="Taakstelling! Lukt het met minder? Natuurlijk lukt het met minder.">
      <p className="hint">
        Een bezuinigingsronde is een reorganisatie (je krijgt je schaalverhogingen) waarna je een ronde speelt onder strenge voorwaarden. Haal het doel en verdien een permanente beloning. Het doel
        schaalt mee met je beste ronde tot nu toe. Lukt het niet? Afbreken mag altijd: de beperking vervalt en je speelt gewoon verder.
      </p>
      {active && (
        <div className="challenge active">
          <b>Actief: {active.name}</b>
          <Bar value={s.resRun.paraaf} max={s.challengeGoal ?? Infinity} label={`${fmt(s.resRun.paraaf, n)} / ${fmt(s.challengeGoal ?? 0, n)} paraafjes`} />
          <ConfirmButton className="btn" onConfirm={actions.abandonChallenge} confirmText="Ja, stoppen (geen beloning)">
            Bezuinigingsronde afbreken
          </ConfirmButton>
        </div>
      )}
      <div className="challenges">
        {CHALLENGES.map((c) => {
          const done = !!s.challengeDone[c.id];
          const locked = s.reorgs < (c.minReorgs ?? 0);
          return (
            <div key={c.id} className={`challenge ${done ? 'done' : ''}`}>
              <div className="ch-head">
                <b>{c.name}</b> {done && <span className="badge">✓ geslaagd</span>}
              </div>
              <div>{c.desc}</div>
              <div className="ch-goal">
                {done ? 'Doel gehaald' : locked ? `Vanaf je ${c.minReorgs}e reorganisatie` : `Doel: ${fmt(challengeGoal(s, c), n)} paraafjes`} · Beloning: {c.rewardDesc}
              </div>
              {!done && !active && !locked && (
                <ConfirmButton className="btn" onConfirm={() => actions.startChallenge(c.id)} confirmText="Ja, start (run begint opnieuw)">
                  Starten
                </ConfirmButton>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export function Kabinet() {
  const { s } = useS();
  const gain = kabinetGain(s);
  return (
    <Panel
      title="Kabinet"
      sub={
        <span>
          Coalitieakkoorden: <b>{s.ca}</b> (totaal {s.caTotal})
        </span>
      }
    >
      <div className="prestige-box kabinet">
        <p>
          Het kabinet valt. Bij een <b>kabinetswissel</b> verdwijnt alles van deze periode, inclusief je schaalverhogingen en je hele Functiehuis. Wat blijft: ambtsjubilea, bezuinigingsrondes en{' '}
          <b>coalitieakkoorden</b> voor permanente hervormingen.
        </p>
        <p className="upg-flavor">Daarna volgt een formatie. Alleen lopende zaken gaan door.</p>
        {gain > 0 ? (
          <ConfirmButton className="btn big danger" onConfirm={actions.kabinetswissel} confirmText="Ja, het kabinet laten vallen">
            Kabinet laten vallen (+{gain} coalitieakkoord{gain === 1 ? '' : 'en'})
          </ConfirmButton>
        ) : (
          <p className="hint">Een kabinetswissel is mogelijk zodra je fase 5 bereikt: heel Nederland gearchiveerd.</p>
        )}
      </div>
      <h3>Hervormingsagenda</h3>
      <div className="metas">
        {METAS.map((md) => {
          const owned = !!s.meta[md.id];
          return (
            <button key={md.id} className={`upg meta ${owned ? 'owned' : s.ca >= md.cost ? 'afford' : ''}`} disabled={owned || s.ca < md.cost} onClick={() => actions.buyMeta(md.id)}>
              <div className="upg-name">{md.name}</div>
              <div className="upg-desc">{md.desc}</div>
              {md.flavor && <div className="upg-flavor">{md.flavor}</div>}
              <div className="cost">{owned ? '✓ vastgelegd in coalitieakkoord' : `📜 ${md.cost} coalitieakkoord${md.cost === 1 ? '' : 'en'}`}</div>
            </button>
          );
        })}
        <button className={`upg meta nota ${s.ca >= notaCost(s.nota) ? 'afford' : ''}`} disabled={s.ca < notaCost(s.nota)} onClick={() => actions.buyNota()}>
          <div className="upg-name">Voorjaarsnota {s.nota > 0 && <span className="nota-level">×{s.nota} aangenomen</span>}</div>
          <div className="upg-desc">
            Alle productie ×{String(NOTA_X).replace('.', ',')}. Kan elk jaar opnieuw, maar wordt steeds duurder.
            {s.nota > 0 && <> Nu samen ×{fmt(Math.pow(NOTA_X, s.nota), s.settings.notation, true)}.</>}
          </div>
          <div className="upg-flavor">Elk voorjaar een nota. Elk najaar een suppletoire begroting om de nota te repareren.</div>
          <div className="cost">📜 {notaCost(s.nota)} coalitieakkoorden</div>
        </button>
      </div>
    </Panel>
  );
}
