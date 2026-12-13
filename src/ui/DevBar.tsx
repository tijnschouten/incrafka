import { useState } from 'react';
import { DEBUG, actions, fastForward, useDev } from '../store';
import { ConfirmButton } from './common';

/** Klein ontwikkelpaneel linksonder: vooruitspoelen met de testbot. Niet zichtbaar voor spelers. */
export function DevBar() {
  const [open, setOpen] = useState(false);
  const { busy, msg } = useDev();
  if (!DEBUG) return null;
  return (
    <div className={`devbar ${open ? 'open' : ''}`}>
      <button className="devbar-toggle" onClick={() => setOpen(!open)} title="Ontwikkelpaneel">
        🛠
      </button>
      {open && (
        <div className="devbar-body">
          <b>Vooruitspoelen (testbot)</b>
          <div className="row">
            <button className="btn" disabled={busy} onClick={() => fastForward({ minutes: 5 })}>+5 min</button>
            {[2, 3, 4, 5].map((p) => (
              <button key={p} className="btn" disabled={busy} onClick={() => fastForward({ phase: p })}>
                → fase {p}
              </button>
            ))}
            {busy && (
              <button className="btn danger" onClick={() => useDev.setState({ stop: true })}>
                stop
              </button>
            )}
          </div>
          <div className="row">
            <button className="btn" onClick={() => actions.debugGive('paraaf', 1000)}>paraaf ×1000</button>
            <button className="btn" onClick={() => actions.debugSv(100)}>+100 SV</button>
          </div>
          <div className="row">
            <ConfirmButton className="btn danger" disabled={busy} onConfirm={actions.debugNewGame} confirmText="Ja, alles wissen">
              Nieuwe game
            </ConfirmButton>
            <small>Wist deze save en begint als nieuwe speler, met brief en uitleg.</small>
          </div>
          {msg && <small>{msg}</small>}
        </div>
      )}
    </div>
  );
}
