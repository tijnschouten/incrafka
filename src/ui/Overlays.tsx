import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { ShareButton } from './Share';
import { EVENT_BY_ID } from '../data/events';
import { COSMOS, FORMATIE_SECONDS, cosmosDone } from '../data/prestige';
import { KAFKA_QUOTES, TICKER } from '../data/ticker';
import { fmt, fmtTime } from '../engine/format';
import { firstReorgMoment, reorgAdvice } from '../engine/formulas';
import { actions, useTabGuard } from '../store';
import { Bar, useS } from './common';
import { Pasfoto, randomAvatar } from './Pasfoto';

export function EventPopup() {
  const { s } = useS();
  if (!s.event) return null;
  const ev = EVENT_BY_ID[s.event.id];
  if (!ev) return null;
  const total = s.event.id === 'voorwaarden' ? 20 : 13;
  return (
    <div className={`event ${ev.good ? 'good' : 'bad'}`} style={{ '--ex': `${s.event.x * 100}vw`, '--ey': `${s.event.y * 100}vh` } as React.CSSProperties} role="alertdialog" aria-label={ev.title}>
      <div className="event-title">{ev.title}</div>
      <div className="event-text">{ev.text}</div>
      <button className="btn big" onClick={actions.clickEvent}>
        {ev.button}
      </button>
      <Bar value={s.event.left} max={total} kind="thin" />
    </div>
  );
}

export function Notices() {
  const { s } = useS();
  useEffect(() => {
    if (!s.notices.length) return;
    const oldest = s.notices[0];
    const t = setTimeout(() => actions.dismissNotice(oldest.id), Math.max(500, 7000 - (Date.now() - oldest.at)));
    return () => clearTimeout(t);
  }, [s.notices.length, s.notices[0]?.id]);
  // Met Ambi aan staan de meldingen als tekstballonnen in Ambi's kolom (zie AmbiDock); de timer blijft hier.
  if (!s.settings.assistantOff && s.settings.introSeen) return null;
  return (
    <div className="notices" aria-live="polite">
      {s.notices.map((nt) => (
        <div key={nt.id} className={`notice ${nt.kind}`} onClick={() => actions.dismissNotice(nt.id)}>
          {nt.kind === 'achievement' && <span className="notice-medal">🏅</span>}
          {nt.text}
        </div>
      ))}
    </div>
  );
}

export function Ticker() {
  const { s } = useS();
  const items = useMemo(() => {
    const pool = [...(TICKER[s.phase] ?? TICKER[1])];
    if (s.phase >= 3) pool.push(...KAFKA_QUOTES);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool;
  }, [s.phase]);
  return (
    <footer className="ticker" aria-label="Intranet-nieuws">
      <span className="ticker-label">Intranet</span>
      <div className="ticker-track">
        <div className={`ticker-move ${s.settings.reducedMotion ? 'still' : ''}`} key={s.phase}>
          {items.map((t, i) => (
            <span key={i} className="ticker-item">
              {t}
            </span>
          ))}
        </div>
      </div>
    </footer>
  );
}

export function Formatie() {
  const { s } = useS();
  if (s.formatie <= 0) return null;
  const lines = [
    'De informateur voert verkennende gesprekken.',
    'Er wordt gesproken over de vraag of er gesproken kan worden.',
    'Een formateur is aangezocht. Hij denkt erover na.',
    'Het regeerakkoord is bijna af. Er moet nog een bijlage bij.',
    'Bordesscène wordt geoefend.',
  ];
  const idx = Math.min(lines.length - 1, Math.floor(((FORMATIE_SECONDS - s.formatie) / FORMATIE_SECONDS) * lines.length));
  return (
    <div className="formatie-banner" role="status">
      <div className="modal formatie">
        <h2>Formatie</h2>
        <p>Het kabinet is gevallen. Er wordt geformeerd. Alleen lopende zaken gaan door.</p>
        <p className="upg-flavor">{lines[idx]}</p>
        <Bar value={FORMATIE_SECONDS - s.formatie} max={FORMATIE_SECONDS} label={`Nog ${Math.ceil(s.formatie)} dagen (seconden)`} />
        <p className="hint">Tip: besteed je coalitieakkoorden alvast in het tabblad Kabinet.</p>
      </div>
    </div>
  );
}

export function Intro() {
  const { s } = useS();
  const seen = s.settings.introSeen;
  // Nieuwe ambtenaar: begin met een willekeurige pasfoto (aan te passen in de brief)
  useEffect(() => {
    if (!seen) actions.setting('avatar', randomAvatar());
  }, [seen]);
  if (seen) return null;
  return (
    <div className="modal-bg">
      <div className="modal letter">
        <div className="letter-head">
          <div className="seal small">
            <span>AenW</span>
          </div>
          <div>
            <b>Ministerie van Aanvragen en Wachttijden</b>
            <div className="hint">Directie Personeel, Organisatie en Nog Meer Organisatie</div>
          </div>
        </div>
        <p className="letter-meta">Kenmerk: AenW/2026/AANST-0001 · Betreft: uw aanstelling · Bijlage(n): 47</p>
        <p>Geachte heer/mevrouw B. Ureaucraat,</p>
        <p>
          Met genoegen delen wij u mede dat u per heden bent aangesteld als <b>Medior Beleidsmedewerker, schaal 10</b>. U bent verantwoordelijk voor het parafen van formulieren. Ieder paraafje telt.
          Letterlijk: wij tellen ze.
        </p>
        <p>
          Met uw paraafjes kunt u collega's aannemen (uiteraard alleen onder uw eigen functie), doorgroeien naar steeds hogere functies en innovaties doorvoeren. Verwacht u gaandeweg werkgroepen,
          programma's, een Archiefdelta en mogelijk een lichte schaalvergroting van het universum.
        </p>
        <p className="pf-intro">
          <b>Bijlage 1 van 47: uw pasfoto voor de personeelspas.</b> Kiest u zelf, of laat het lot beslissen. U kunt dit later wijzigen onder ⚙️ (na goedkeuring door de pasjescommissie).
        </p>
        <Pasfoto />
        <p>Wij wensen u een productieve loopbaan, en fijne feestdagen.</p>
        <p>
          Hoogachtend,
          <br />
          <i>De Secretaris-Generaal (namens deze, ter vervanging van)</i>
        </p>
        <button className="btn big" onClick={() => actions.setting('introSeen', true)}>
          Ik aanvaard de aanstelling ✍️
        </button>
      </div>
    </div>
  );
}

export function Ending() {
  const { s } = useS();
  const [step, setStep] = useState(0);
  if (!s.ended || s.endSeen) return null;
  const n = s.settings.notation;
  // Elk bezwaar levert een ander einde op (het loket blijft wel altijd dicht).
  const k = Math.min(3, s.bezwaren);
  const stamp = (text: string, hint: string) => (
    <>
      <p className="stamp-final">{text}</p>
      <p className="hint">{hint}</p>
    </>
  );
  const endings = [
    [
      <>
        <p>Je loopt met Het Ultieme Formulier door de gang. Het is een lange gang. Aan het einde is een loket.</p>
        <p>Voor het loket staat een portier.</p>
      </>,
      <>
        <p>"Ik kom dit formulier indienen," zeg je. "Het formulier dat alle formulieren overbodig maakt."</p>
        <p>De portier knikt vriendelijk. "Dat kan," zegt hij. "Maar nu nog niet."</p>
      </>,
      <>
        <p>Je wacht. Je overlegt. Je notuleert. Je archiveert het zonnestelsel. Je wacht nog wat.</p>
        <p>Tenslotte vraag je: "Iedereen wil toch een formulier indienen. Hoe kan het dat ik, al die tijd, de enige ben die hier stond?"</p>
      </>,
      <>
        <p>De portier glimlacht. "Hier kon niemand anders binnenkomen, want dit loket was alleen voor jou bestemd. Ik ga het nu sluiten."</p>
        {stamp('UW AANVRAAG IS IN BEHANDELING GENOMEN', 'Wij streven ernaar u binnen zes tot acht weken te informeren. Deze termijn kan eenmalig worden verlengd. En daarna nog eens.')}
      </>,
    ],
    [
      <>
        <p>Je loopt weer door de gang. Hij is nog net zo lang. Het loket is dicht, maar de portier staat er nog.</p>
      </>,
      <>
        <p>"Ik kom bezwaar maken," zeg je. "Tegen het besluit dat nog niet genomen is."</p>
        <p>De portier knikt. "Dat kan. Een bezwaar wordt behandeld door wie het besluit nam."</p>
      </>,
      <>
        <p>"En wie nam het besluit?" De portier wijst naar het loket. Het loket dat alleen voor jou bestemd was, en dat hij net gesloten had.</p>
      </>,
      <>
        <p>Hij doet het loket weer open, speciaal voor jou. En meteen weer dicht.</p>
        {stamp('UW BEZWAAR IS ONTVANGEN', 'U ontvangt binnen zes weken een ontvangstbevestiging van uw ontvangstbevestiging.')}
      </>,
    ],
    [
      <>
        <p>Er staat nu een rij voor het loket. Je sluit achteraan aan.</p>
      </>,
      <>
        <p>De man voor je draait zich om. Hij is jou, met een ander formulier. De vrouw voor hem ook. Iedereen in de rij is jij.</p>
      </>,
      <>
        <p>
          "Neemt u een nummertje," zegt de portier. Je trekt nummer 1. Op het scherm boven het loket staat: <i>nu aan de beurt: 1</i>.
        </p>
      </>,
      <>
        <p>Je loopt naar voren. De portier glimlacht. "Deze rij was alleen voor jou bestemd. Ik ga hem nu sluiten."</p>
        {stamp('U BENT NUMMER 1 VAN 1', 'Gemiddelde wachttijd: nog altijd zes tot acht weken.')}
      </>,
    ],
    [
      <>
        <p>De portier is met pensioen. Er staat een nieuwe portier: waarnemend, plaatsvervangend, a.i.</p>
      </>,
      <>
        <p>"Ik heb uw dossier gelezen," zegt hij. "Alle {s.bezwaren + 1} versies. U bent zeer volhardend."</p>
      </>,
      <>
        <p>"Mag ik nu naar binnen?" vraag je. Hij kijkt op zijn klembord. "Dat moet ik even afstemmen met de vorige portier. Die zit in een overleg. In een ander universum."</p>
      </>,
      <>
        <p>"Uw dossier gaat naar de Plaatsvervangend Ambtenaar van het Multiversum," zegt hij. Hij kijkt je aan. "Dat bent u."</p>
        {stamp('UW AANVRAAG IS IN BEHANDELING GENOMEN (OPNIEUW)', 'U kunt uw eigen dossier inzien via een Woo-verzoek. Bij uzelf.')}
      </>,
    ],
  ];
  const steps = endings[k];
  return (
    <div className="modal-bg ending-bg">
      <div className="modal ending">
        <h2>Voor de Wet</h2>
        {steps[step]}
        {step < steps.length - 1 ? (
          <button className="btn big" onClick={() => setStep(step + 1)}>
            Verder…
          </button>
        ) : (
          <>
            <div className="end-stats">
              <div>
                Tijd ingeklokt: <b>{fmtTime(s.stats.playTime)}</b>
              </div>
              <div>
                Paraafjes gezet: <b>{fmt(s.resLife.paraaf, n)}</b>
              </div>
              <div>
                Formulieren afgehandeld: <b>{fmt(s.stats.forms, n)}</b>
              </div>
              <div>
                Reorganisaties: <b>{s.reorgs}</b> · Kabinetten: <b>{s.kabinetten}</b>
              </div>
              <div>
                Tickets bij MegaSoft: <b>{s.stats.ticketsFiled}</b> (beantwoord: 0)
              </div>
            </div>
            <ShareButton s={s} ending label="📣 Deel je aanvraag" />
            <p>Bedankt voor je inzet dit jaar. Echt. Zonder gekheid. 🎄</p>
            <div className="row center">
              <button className="btn big danger" onClick={actions.bezwaar}>
                Bezwaar maken (opnieuw, alles ×5)
              </button>
              <button className="btn big" onClick={actions.continueAfterEnd}>
                Gewoon doorwerken
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Het spel is in een ander tabblad verder gegaan: hier niet meer opslaan. */
export function OtherTab() {
  const other = useTabGuard((x) => x.other);
  if (!other) return null;
  return (
    <div className="modal-bg">
      <div className="modal letter">
        <h3>📑 Dubbele dienst geconstateerd</h3>
        <p>
          Incrafka is ook in een ander tabblad geopend, en dat tabblad heeft net opgeslagen. Om te voorkomen dat de tabbladen elkaars voortgang overschrijven, is dit tabblad gepauzeerd. Ambtenaren
          mogen namelijk maar op één plek tegelijk zijn (dat staat in de regeling).
        </p>
        <p>Speel verder in het andere tabblad, of sluit dat en herlaad deze pagina.</p>
        <button className="btn big" onClick={() => location.reload()}>
          Herladen (nadat het andere tabblad dicht is)
        </button>
      </div>
    </div>
  );
}

/** Eenmalig: memo die uitlegt dat reorganiseren nu loont (veel spelers missen die stap). */
export function ReorgMemo() {
  const { s, rates } = useS();
  if (!firstReorgMoment(s, rates) || s.event) return null;
  const adv = reorgAdvice(s, rates);
  const close = (go: boolean) => {
    actions.setting('reorgMemoSeen', true);
    if (go) location.hash = 'reorg';
  };
  return (
    <div className="modal-bg">
      <div className="modal letter memo">
        <div className="letter-head">
          <div className="seal small">
            <span>AenW</span>
          </div>
          <div>
            <b>Memo: voorstel tot reorganisatie</b>
            <div className="hint">Van: Directie Organisatie, Verandering en Nog Meer Verandering · Rubricering: hoopvol</div>
          </div>
        </div>
        <p>
          Uw organisatie draait goed. Zo goed, dat het tijd is om haar opnieuw in te richten. Dat klinkt tegenstrijdig, maar zo werkt groeien hier:{' '}
          <b>wie nu reorganiseert, gaat daarna veel sneller.</b>
        </p>
        <div className="memo-cols">
          <div>
            <b>U levert in</b>
            <ul>
              <li>uw paraafjes en medewerkers</li>
              <li>innovaties en tools</li>
              <li>uw functie (u begint weer onderaan)</li>
            </ul>
          </div>
          <div>
            <b>U krijgt, voor altijd</b>
            <ul>
              <li>
                <b>
                  {adv.gain} schaalverhoging{adv.gain === 1 ? '' : 'en'}
                </b>
                : elk +5% productie
              </li>
              <li>
                punten voor <b>Het Functiehuis</b>; de eerste functie daar verdubbelt al uw productie
              </li>
              <li>uw Ambtsjubilea blijven staan</li>
            </ul>
          </div>
        </div>
        <p className="hint">
          Na een reorganisatie bent u uw huidige stand meestal binnen enkele minuten weer voorbij. Daarna kunt u dit vaker doen: elke ronde gaat het harder. Wachten mag ook; het advies onder Loopbaan
          → Reorganisatie vertelt wanneer het loont.
        </p>
        <div className="memo-actions">
          <button className="btn big" onClick={() => close(true)}>
            Bekijk de reorganisatie 🔄
          </button>
          <button className="btn" onClick={() => close(false)}>
            Ik speel nog even door
          </button>
        </div>
      </div>
    </div>
  );
}

/** Eenmalig: het hele Multiversum is gearchiveerd. */
export function MultiverseMemo() {
  const { s } = useS();
  if (s.settings.multiverseSeen || cosmosDone(s) < COSMOS.length || s.event || (s.ended && !s.endSeen)) return null;
  return (
    <div className="modal-bg">
      <div className="modal letter memo">
        <div className="letter-head">
          <div className="seal small">
            <span>AenW</span>
          </div>
          <div>
            <b>Memo: archivering voltooid</b>
            <div className="hint">Van: Nationaal Archief (afdeling Alles) · Rubricering: definitief_v2_ECHT</div>
          </div>
        </div>
        <p>Het Multiversum is volledig gearchiveerd. Alle versies, alle concepten, en ook de versie waarin u vandaag gewoon vrij had.</p>
        <p>
          Er is nergens meer plek. Dat betekent dat <b>het archief nu zelf gearchiveerd moet worden</b>. Daarvoor is een formulier nodig. Dat formulier ligt in het archief.
        </p>
        <p className="hint">De Archiefwet schrijft voor dat stukken na twintig jaar worden overgebracht. Wij zien u over twintig jaar.</p>
        <p className="stamp-final">ALLES IS AF</p>
        <div className="row center">
          <button className="btn big" onClick={() => actions.setting('multiverseSeen', true)}>
            Ik ga het formulier zoeken 🔦
          </button>
        </div>
      </div>
    </div>
  );
}
