import { useEffect, useRef, useState } from 'react';
import { firstReorgMoment } from '../engine/formulas';
import { actions, useTabGuard } from '../store';
import { DISCLAIMERS, describeAdvice, hash } from './Assistant';
import { useS } from './common';

/** Hoe vaak mag Ambi uit zichzelf iets zeggen? */
const MIN_GAP = 120_000;
const SAY_MS = 6000;
/** Adviezen die belangrijk genoeg zijn om ongevraagd te melden (de rest: alleen een bolletje). */
const LOUD = new Set(['tender', 'promo', 'reorg', 'career']);
const PRAISE = ['Goed gekozen.', 'Precies wat ik zou doen.', 'Uitstekend. Ik zet het in de notulen.', 'Netjes. De stuurgroep is tevreden.', 'Mooi zo. Volgende!'];

/** Ambi rechtsonder: ingeklapt een rondje, uitgeklapt het advies. Zegt af en toe iets, nooit vaak. */
export function AmbiDock({ go }: { go: (tab: string) => void }) {
  const { s, rates } = useS();
  const otherTab = useTabGuard((x) => x.other);
  const off = !!s.settings.assistantOff;
  const a = describeAdvice(s, rates, (t) => {
    setOpen(false);
    go(t);
  });
  const [open, setOpen] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [seenKey, setSeenKey] = useState(''); // eerste advies telt als nieuw: bolletje
  const [say, setSay] = useState<{ text: string; advice: boolean } | null>(null);
  const lastSay = useRef(0);
  const prev = useRef({ key: a.key, gens: { ...s.gens }, upgrades: Object.keys(s.upgrades).length });
  const sameSince = useRef({ key: a.key, at: Date.now(), nudged: false });

  const quiet =
    off || otherTab || !s.settings.introSeen || s.formatie > 0 || (s.ended && !s.endSeen) || firstReorgMoment(s, rates) || s.settings.reducedMotion;

  const speak = (text: string, advice = false) => {
    if (quiet || open || document.querySelector('.coach-bubble') || Date.now() - lastSay.current < MIN_GAP) return;
    lastSay.current = Date.now();
    setSay({ text, advice });
  };

  // Momenten: een nieuw belangrijk advies, of je kocht wat Ambi aanraadde, of je laat iets goeds lang liggen.
  useEffect(() => {
    const p = prev.current;
    if (a.key !== p.key) {
      const [kind, id] = p.key.split(/-(.+)/);
      const bought =
        (kind === 'gen' && (s.gens[id] ?? 0) > (p.gens[id] ?? 0)) || ((kind === 'upg' || kind === 'career') && !!s.upgrades[id]);
      if (bought && Math.random() < 0.25) speak(PRAISE[hash(p.key) % PRAISE.length]);
      else if (LOUD.has(a.tone)) speak('', true);
      sameSince.current = { key: a.key, at: Date.now(), nudged: false };
    } else if (!sameSince.current.nudged && a.action && Date.now() - sameSince.current.at > 120_000 && seenKey !== a.key) {
      // Al twee minuten hetzelfde advies en nog niet bekeken: één keer zachtjes melden.
      sameSince.current.nudged = true;
      speak('', true);
    }
    prev.current = { key: a.key, gens: { ...s.gens }, upgrades: Object.keys(s.upgrades).length };
  });

  useEffect(() => {
    if (!say) return;
    const t = setTimeout(() => setSay(null), SAY_MS);
    return () => clearTimeout(t);
  }, [say]);

  if (off || !s.settings.introSeen) return null;
  const fresh = seenKey !== a.key && a.key !== 'none';
  const toggle = () => {
    setOpen(!open);
    setConfirmOff(false);
    setSay(null);
    setSeenKey(a.key);
  };
  const disclaimer = DISCLAIMERS[hash(a.key) % DISCLAIMERS.length];

  return (
    <div className="ambi-dock">
      {!open && s.notices.length > 0 && (
        <div className="notices by-ambi" aria-live="polite">
          {/* Hooguit twee tegelijk: de rest komt vanzelf na elkaar, zodat de stapel nooit over je koopknoppen groeit. */}
          {s.notices.slice(0, 2).map((nt) => (
            <div key={nt.id} className={`notice ${nt.kind}`} onClick={() => actions.dismissNotice(nt.id)}>
              <span className="notice-from" aria-hidden>
                Ambi
              </span>
              {nt.kind === 'achievement' && <span className="notice-medal">🏅</span>}
              {nt.text}
            </div>
          ))}
        </div>
      )}
      {open && (
        <div className={`ambi-pop as-${a.tone}`} role="dialog" aria-label="Advies van Ambi">
          <div className="ap-head">
            <b>Ambi</b> <small>je AI-assistent (pilot)</small>
            <button className="ap-close" onClick={() => setOpen(false)} aria-label="Sluiten">
              ×
            </button>
          </div>
          <div className="as-msg">⭐ {a.text}</div>
          {a.where && <div className="as-where">{a.where}</div>}
          {a.extra && <div className="as-extra">{a.extra}</div>}
          <div className="ap-foot">
            {a.action && (
              <button className="btn small" onClick={a.action.run}>
                {a.action.label}
              </button>
            )}
            {!confirmOff && (
              <button className="link ap-off" onClick={() => setConfirmOff(true)}>
                Zonder hulp spelen
              </button>
            )}
          </div>
          {confirmOff && (
            <div className="ap-confirm">
              <p>
                Ambi uitzetten? Zijn advies, de ⭐ en de &quot;beste keuze&quot;-markeringen verdwijnen. Terugzetten kan altijd onder <b>⚙️ Instellingen → Hulp</b>.
              </p>
              <div className="ap-confirm-row">
                <button
                  className="btn small"
                  onClick={() => {
                    actions.setting('assistantOff', true);
                    actions.notice('Ambi staat uit. Je speelt nu zonder hulp. Terugzetten: ⚙️ Instellingen → Hulp.');
                  }}
                >
                  Ja, uitzetten
                </button>
                <button className="btn small ghost" onClick={() => setConfirmOff(false)}>
                  Toch niet
                </button>
              </div>
            </div>
          )}
          <div className="ap-disclaimer">{disclaimer}</div>
        </div>
      )}
      {!open && say && (
        <button className="ambi-say" onClick={toggle}>
          {say.advice ? (
            <>
              <span className="as-msg">{a.text}</span>
              {a.action && <span className="ambi-say-more">Tik op Ambi voor meer</span>}
            </>
          ) : (
            say.text
          )}
        </button>
      )}
      <button className={`ambi-avatar ${fresh ? 'fresh' : ''}`} onClick={toggle} title="Ambi, je AI-assistent: tik voor advies" aria-label="Advies van Ambi">
        A<i className="as-online" />
        {fresh && <span className="ambi-dot" aria-hidden />}
      </button>
    </div>
  );
}
