import { Pasfoto } from './Pasfoto';
import { useEffect, useState } from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { DEBUG, actions } from '../store';
import type { Notation } from '../engine/types';
import { ConfirmButton, Panel, useS } from './common';
import { REPO_URL } from './Share';

export function Jubilea() {
  const { s } = useS();
  const count = Object.keys(s.achievements).length;
  // Bekeken = gezien: de teller op het tabblad gaat weer naar nul
  useEffect(() => {
    if (Object.values(s.achievements).some((t) => t > s.settings.jubileaSeenAt)) actions.setting('jubileaSeenAt', Date.now());
  }, [count]);
  return (
    <Panel title="Ambtsjubilea" sub={<span>{count} / {ACHIEVEMENTS.length} behaald · +{count * 2}% productie</span>}>
      <div className="ach-grid">
        {ACHIEVEMENTS.map((a) => {
          const got = !!s.achievements[a.id];
          return (
            <div key={a.id} className={`ach ${got ? 'got' : ''}`} title={got ? a.desc : 'Nog niet behaald'}>
              <div className="ach-medal">{got ? '🏅' : '🔒'}</div>
              <div className="ach-name">{got ? a.name : '???'}</div>
              <div className="ach-desc">{got ? a.desc : a.desc.replace(/[A-Za-zÀ-ÿ]/g, (c, i) => (i % 3 === 0 ? c : '·'))}</div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

const NOTATIONS: { v: Notation; label: string }[] = [
  { v: 'nl', label: 'Nederlands (miljoen, miljard, biljoen…)' },
  { v: 'sci', label: 'Wetenschappelijk (1,23e45)' },
  { v: 'a4', label: 'In A4\'tjes (tot de maan)' },
];

export function Settings() {
  const { s, rates } = useS();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <Panel title="Instellingen" sub="Persoonlijke voorkeuren. Vastgelegd in je browser, nergens anders.">
      <div className="settings">
        <fieldset>
          <legend>Getalnotatie</legend>
          {NOTATIONS.map((x) => (
            <label key={x.v}>
              <input type="radio" name="notation" checked={s.settings.notation === x.v} onChange={() => actions.setting('notation', x.v)} /> {x.label}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Automatisering</legend>
          <label className={rates.mods.autobuyGens ? '' : 'muted'}>
            <input type="checkbox" disabled={!rates.mods.autobuyGens} checked={s.settings.autobuyGens} onChange={(e) => actions.setting('autobuyGens', e.target.checked)} /> Tandwiel
            werft zelf medewerkers (gratis, van een eigen budget) {rates.mods.autobuyGens ? '' : '(nog niet ontgrendeld)'}
          </label>
          <p className="hint">Innovaties en promoties gaan nooit automatisch: je paraafjes zijn van jou.</p>
        </fieldset>
        <fieldset>
          <legend>Hulp</legend>
          <label>
            <input type="checkbox" checked={!s.settings.assistantOff} onChange={(e) => actions.setting('assistantOff', !e.target.checked)} /> AI-assistent Ambi: advies over
            de beste keuze, en een ⭐ in het menu
          </label>
          <label>
            <input
              type="checkbox"
              checked={!s.settings.coachOff}
              onChange={(e) => actions.setting('coachOff', !e.target.checked)}
            />{' '}
            Uitleg bij nieuwe onderdelen
          </label>
          {s.settings.coachDone && Object.keys(s.settings.coachDone).length > 0 && (
            <button className="link" onClick={() => actions.setting('coachDone', {})}>
              Alle uitleg opnieuw tonen
            </button>
          )}
          <p className="hint">Zonder Ambi zie je nog wel wat elke aankoop oplevert; alleen het advies en de sterren verdwijnen.</p>
        </fieldset>
        <fieldset>
          <legend>Weergave</legend>
          <label>
            <input type="checkbox" checked={s.settings.reducedMotion} onChange={(e) => actions.setting('reducedMotion', e.target.checked)} /> Minder beweging
          </label>
        <div className="settings-pasfoto">
          <b>Pasfoto</b>
          <Pasfoto />
        </div>
        </fieldset>
        <fieldset>
          <legend>Dossier (opslaan)</legend>
          <p className="hint">De voortgang wordt automatisch elke 10 seconden opgeslagen in deze browser.</p>
          <div className="row">
            <button className="btn" onClick={() => { actions.save(); setMsg('Opgeslagen. Gearchiveerd. Geparafeerd.'); }}>Nu opslaan</button>
            <button className="btn" onClick={() => { setCode(actions.exportSave()); setMsg('Exportcode hieronder. Bewaar hem goed (in drievoud).'); }}>Exporteren</button>
            <button className="btn" onClick={() => {
              try { actions.importSave(code); setMsg('Dossier succesvol geïmporteerd.'); } catch { setMsg('Dit dossier is onleesbaar. Graag opnieuw aanleveren via het juiste formulier.'); }
            }}>Importeren</button>
          </div>
          <textarea value={code} onChange={(e) => setCode(e.target.value)} placeholder="Plak hier een exportcode…" rows={3} />
          {msg && <p className="hint">{msg}</p>}
        </fieldset>
        <fieldset>
          <legend>Ontslag nemen</legend>
          <ConfirmButton className="btn danger" onConfirm={actions.hardReset} confirmText="Echt alles wissen? Klik nogmaals.">
            Alles wissen en opnieuw beginnen
          </ConfirmButton>
        </fieldset>
        {DEBUG && (
          <fieldset>
            <legend>Debug</legend>
            <div className="row">
              <button className="btn" onClick={() => actions.debugGive('paraaf', 1000)}>paraaf ×1000</button>
              <button className="btn" onClick={() => actions.debugGive('overleg', 1000)}>overleg ×1000</button>
              <button className="btn" onClick={() => actions.debugGive('notulen', 1000)}>notulen ×1000</button>
              <button className="btn" onClick={() => actions.debugGive('kamerbrief', 1000)}>kamerbrief ×1000</button>
              <button className="btn" onClick={() => actions.debugGive('archief', 1000)}>archief ×1000</button>
              <button className="btn" onClick={() => actions.debugSv(100)}>+100 SV</button>
              <button className="btn" onClick={() => actions.debugCa(5)}>+5 CA</button>
            </div>
          </fieldset>
        )}
      </div>
      <p className="colofon">
        Incrafka is een eindejaarsknipoog: een liefdevolle parodie. Alle gelijkenissen met bestaande loketten, overleggen en tools zijn
        volstrekt bewust. Het Ministerie van Aanvragen en Wachttijden bestaat niet (de aanvraag is in behandeling).
      </p>
      <p className="colofon colofon-links">
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
          Broncode op GitHub
        </a>
      </p>
    </Panel>
  );
}
