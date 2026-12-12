import { useEffect, useState } from 'react';
import { ACTIONS, BACKLOG_FREE, INBOX_CAP, MEDIA, SUBJECTS, backlogPenalty, mediaLevel } from '../data/inbox';
import { inboxValue } from '../engine/actions';
import { fmt } from '../engine/format';
import { actions } from '../store';
import { RES_META, useS } from './common';
import { IncomeLine } from './Income';

interface Flash {
  id: number;
  ok: boolean;
  text: string;
}
let seq = 0;

/** Compact postvak onder het loket: altijd in beeld, oudste stuk eerst. */
export function Postvak() {
  const { s, rates } = useS();
  const ib = s.inbox;
  const lvl = MEDIA[mediaLevel(s)];
  const n = s.settings.notation;
  const [flash, setFlash] = useState<Flash[]>([]);
  const disabled = s.formatie > 0;

  const handle = (a: 0 | 1 | 2) => {
    const r = actions.handleMail(a);
    if (!r) return;
    const f: Flash = { id: ++seq, ok: r.ok, text: r.ok ? `+${fmt(r.value, n, true)} ${RES_META[r.res].icon}` : 'Verkeerd! Komt over 15 s terug.' };
    setFlash((x) => [...x.slice(-3), f]);
    setTimeout(() => setFlash((x) => x.filter((y) => y.id !== f.id)), 2000);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const i = ['1', '2', '3'].indexOf(e.key);
      if (i >= 0) handle(i as 0 | 1 | 2);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Pas tonen zodra de eerste post binnen is (dan valt hij ook op).
  if (ib.seq === 0) return null;

  const top = ib.items[0];
  const count = ib.items.length;
  const penalty = backlogPenalty(count);
  const value = top ? inboxValue(s, rates, top.res, ib.combo) : 0;

  return (
    <section className={`postvak ${penalty > 0 ? 'backlog' : ''} ${s.stats.mailHandled === 0 ? 'intro' : ''}`} aria-label="Postvak">
      <div className="pv-head">
        <h3>
          📥 Postvak <span className="medium" title={`Medium: ${lvl.name}`}>{lvl.icon}</span>
        </h3>
        <span className={`pv-count ${penalty > 0 ? 'hot' : ''}`} title={`Maximaal ${INBOX_CAP}`}>
          {count} {count === 1 ? 'stuk' : 'stukken'}
        </span>
      </div>

      <div className="pv-stack" style={{ marginBottom: 8 + Math.min(Math.max(count - 1, 0), 6) * 3 + 4 }}>
        {Array.from({ length: Math.min(count - 1, 6) }, (_, i) => (
          <div key={i} className="pv-behind" style={{ bottom: -3 - i * 3, left: 3 + i, right: 3 + i }} />
        ))}
        {top ? (
          <div key={top.id} className={`pv-card act-${top.action}`}>
            {top.special === 'inwerk' ? (
              <>
                <span className="mail-tag tag-0">WELKOM · VERZOEK</span>
                <div className="mail-subject">Inwerkprogramma voor je nieuwe stagiair. Graag samen doornemen: klik op <b>Behandelen</b>.</div>
              </>
            ) : (
              <>
                <span className={`mail-tag tag-${top.action}`}>{SUBJECTS[top.action][top.subject].tag}</span>
                <div className="mail-subject">{SUBJECTS[top.action][top.subject].text}</div>
              </>
            )}
            <div className="pv-meta">
              {top.special === 'inwerk' ? '🎁 Stagiairs worden 3× zo productief' : <>levert {fmt(value, n, true)} {RES_META[top.res].icon}</>}
              {ib.combo > 1 && <span className="combo"> · reeks {ib.combo} (×{(1 + Math.min(ib.combo, 20) * 0.05).toFixed(2)})</span>}
            </div>
          </div>
        ) : (
          <div className="pv-card empty">Inbox zero! 🎉 Volgende {lvl.item} over {Math.max(0, ib.nextIn).toFixed(0)} s.</div>
        )}
        {flash.map((f) => (
          <div key={f.id} className={`mail-flash ${f.ok ? 'ok' : 'bad'}`}>
            {f.text}
          </div>
        ))}
      </div>

      <div className="mail-actions">
        {ACTIONS.map((a, i) => (
          <button key={a.label} className={`mail-btn ${a.color}`} disabled={!top || disabled} onClick={() => handle(i as 0 | 1 | 2)} title={a.hint}>
            <kbd>{a.key}</kbd> {a.label}
          </button>
        ))}
      </div>
      {s.stats.mailHandled < 15 && <div className="pv-legend">
        <span className="tag-0">SPOED / KAMERVRAAG / VERZOEK</span> → behandelen · <span className="tag-1">NIET VOOR ONS</span> → doorsturen ·{' '}
        <span className="tag-2">TER INFO / CC</span> → archiveren
      </div>}
      {penalty > 0 ? (
        <div className="warn">⚠️ Achterstand: productie −{Math.round(penalty * 100)}%</div>
      ) : count > BACKLOG_FREE - 5 ? (
        <div className="warn-soft">De stapel groeit… boven {BACKLOG_FREE} stuks kost het productie.</div>
      ) : null}
      <IncomeLine
        k="post"
        label="Post"
        extra={rates.mods.inboxAuto > 0 && <span className="pv-auto" title="Het secretariaat pakt de nieuwste stukken; jij houdt het oudste">🤖 secretariaat {fmt(rates.mods.inboxAuto, n, true)}/s</span>}
      />
    </section>
  );
}
