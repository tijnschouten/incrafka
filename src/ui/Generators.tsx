import { useState } from 'react';
import { GENERATORS, GEN_BY_ID } from '../data/generators';
import { BOSS, CHILDREN, GEN_RANK, IN_LINE, RANKS, phaseOpenedBy } from '../data/hierarchy';
import { PHASES } from '../data/phases';
import { buyAmountFor, canStillHire, upgradeAvailable } from '../engine/actions';
import {
  bossRoom,
  bossSpan,
  computeRates,
  costRes,
  delegatedTo,
  directReports,
  genCap,
  genCost,
  genVisible,
  landCap,
  hireBlock,
  milestoneCount,
  nextMilestone,
  promotionCost,
  promotionPps,
  canPromote,
  reorgGain,
  tenderTime,
  yourSpan,
  type Mods,
  type Rates,
} from '../engine/formulas';
import { fmt, fmtAreaShort, fmtTime } from '../engine/format';
import type { GameState, GeneratorDef } from '../engine/types';
import { actions } from '../store';
import { ShareButton } from './Share';
import { OrgDrill, ownedBoss } from './OrgDrill';
import { bestArchiveBuy, bestChoice } from './best';

import { UPGRADES } from '../data/upgrades';
import { uiBest, type Option } from '../engine/advice';
import { Amount, Bar, CostView, Panel, RES_META, useS } from './common';

/** Horizon waarmee overleg/kamerbrieven worden omgerekend naar paraafjes. */
const HORIZON = 60;

const lower = (g: GeneratorDef) => g.name.charAt(0).toLowerCase() + g.name.slice(1);
const plural = (id: string) => GEN_BY_ID[id].plural.toLowerCase();

const WERVING = ['Functieprofiel opstellen', 'Afstemmen met HR', 'Advies van de OR', 'Twee weken intern openstellen', 'Sollicitatiegesprekken (ronde 1 t/m 3)', 'Integriteitsverklaring tekenen'];
const AANBESTEDING = ['Marktconsultatie', 'Bestek schrijven', 'Nota van inlichtingen', 'Inschrijvingen beoordelen', 'Bezwaartermijn'];
/** Welke stap van de werving/aanbesteding loopt er nu? */
function procedureStep(g: GeneratorDef, done: number): string {
  const steps = g.fte > 0 ? WERVING : AANBESTEDING;
  const st = steps[Math.min(steps.length - 1, Math.floor(Math.max(0, done) * steps.length))];
  return `${g.fte > 0 ? '📝 Werving' : '🇪🇺 Europese aanbesteding'}: ${st}…`;
}

/** Eén vakje in het organogram, met daaronder zijn eigen ondergeschikten. */
function OrgNode({ id, kids }: { id: string; kids: Record<string, string[]> }) {
  const { s, rates } = useS();
  const n = s.settings.notation;
  const g = GEN_BY_ID[id];
  const count = s.gens[id] ?? 0;
  const boss = delegatedTo(s, id);
  const sub = kids[id] ?? [];
  return (
    <li>
      <div className={`oc-box p${g.phase} ${boss ? 'auto' : ''}`} title={boss ? `Worden zelf aangenomen door je ${plural(boss)}` : 'Neem je zelf aan'}>
        <span className="oc-icon">{g.icon}</span>
        <span className="oc-name">
          <b>{fmt(count, n)}</b> {count === 1 ? lower(g) : plural(id)}
        </span>
        {(g.produces === 'paraaf' || boss) && (
          <span className="oc-meta">
            {g.produces === 'paraaf' && <span className="oc-prod">{fmt(rates.genProd[id] ?? 0, n, true)}/s</span>}
            {boss && <span className="oc-auto">🤝 {bossRoom(s, id, rates.mods) > 0 ? 'werft' : 'zelfstandig'}</span>}
          </span>
        )}
      </div>
      {sub.length > 0 && (
        <ul>
          {sub.map((k) => (
            <OrgNode key={k} id={k} kids={kids} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Overzicht van je hele organisatie als organogram (ook wat je niet zelf aanneemt). */
function Organogram() {
  const { s } = useS();
  const n = s.settings.notation;
  const [open, setOpen] = useState(() => !window.matchMedia('(max-width: 860px)').matches);
  const [mode, setMode] = useState<'zoom' | 'soort'>('zoom');
  const owned = GENERATORS.filter((g) => (s.gens[g.id] ?? 0) > 0);
  if (!owned.length) return null;
  const line = owned.filter((g) => IN_LINE.has(g.id));
  const other = owned.filter((g) => !IN_LINE.has(g.id));
  // Boom van wat je in dienst hebt: wie geen leidinggevende heeft, valt direct onder jou.
  const kids: Record<string, string[]> = { me: [] };
  for (const g of line) (kids[ownedBoss(s, g.id) ?? 'me'] ??= []).push(g.id);
  const fte = owned.reduce((a, g) => a + (s.gens[g.id] ?? 0) * Math.max(1, g.fte), 0);
  const nDelegated = line.filter((g) => delegatedTo(s, g.id)).length;
  const groups = [
    { title: 'Overleg en programma', note: 'zelfsturend', items: other.filter((g) => g.produces !== 'archief') },
    { title: 'Archief en kosmos', note: 'eigen terrein', items: other.filter((g) => g.produces === 'archief') },
  ].filter((x) => x.items.length > 0);
  return (
    <div className="organogram">
      <button className="org-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <b>🏛️ Organogram</b>
        <span>
          {fte.toLocaleString('nl-NL')} fte
          {nDelegated > 0 && (
            <>
              {' '}
              · 🤝 {nDelegated} {nDelegated === 1 ? 'functie regelt' : 'functies regelen'} zichzelf
            </>
          )}{' '}
          {open ? '▾' : '▸'}
        </span>
      </button>
      {open && (
        <>
          <div className="od-modes" role="tablist" aria-label="Weergave organogram">
            <button role="tab" aria-selected={mode === 'zoom'} className={mode === 'zoom' ? 'on' : ''} onClick={() => setMode('zoom')}>
              🔍 Inzoomen
            </button>
            <button role="tab" aria-selected={mode === 'soort'} className={mode === 'soort' ? 'on' : ''} onClick={() => setMode('soort')}>
              📋 Per functie
            </button>
          </div>
          {mode === 'zoom' ? (
            <OrgDrill />
          ) : (
            <div className="oc-scroll">
              <ul className="oc">
                <li>
                  <div className="oc-box me">
                    <span className="oc-icon">👤</span>
                    <span className="oc-name">
                      <b>Jij</b> · {RANKS[s.rank].name}
                    </span>
                  </div>
                  {kids.me.length > 0 && (
                    <ul>
                      {kids.me.map((k) => (
                        <OrgNode key={k} id={k} kids={kids} />
                      ))}
                    </ul>
                  )}
                </li>
              </ul>
            </div>
          )}
          {groups.map((gr) => (
            <div key={gr.title} className="oc-staff">
              <div className="oc-staff-head">
                {gr.title} <small>· {gr.note}</small>
              </div>
              <div className="oc-chips">
                {gr.items.map((g) => (
                  <span key={g.id} className={`oc-chip p${g.phase}`}>
                    {g.icon} <b>{fmt(s.gens[g.id] ?? 0, n)}</b> {(s.gens[g.id] ?? 0) === 1 ? lower(g) : plural(g.id)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

const rankAllowsId = (s: GameState, id: string) => (GEN_RANK[id] ?? 0) <= s.rank;

/** Wie rapporteert er direct aan jou, per soort. */
function directParts(s: GameState, m: Mods): { id: string; n: number; why: 'top' | 'geen-begeleider' }[] {
  const out: { id: string; n: number; why: 'top' | 'geen-begeleider' }[] = [];
  for (const g of GENERATORS) {
    const id = g.id;
    const own = s.gens[id] ?? 0;
    if (!own || !IN_LINE.has(id)) continue;
    const boss = BOSS[id];
    if (!boss) {
      out.push({ id, n: own, why: 'top' });
      continue;
    }
    // ondergeschikten zonder plek bij hun leidinggevenden: naar rato over de soorten verdeeld
    const kids = CHILDREN[boss];
    const sum = kids.reduce((a, k) => a + (s.gens[k] ?? 0), 0);
    const over = Math.max(0, sum - bossSpan(boss, m) * (s.gens[boss] ?? 0));
    if (!over) continue;
    const n = Math.round((over * own) / sum);
    if (n > 0)
      out.push({
        id,
        n,
        why: (s.gens[boss] ?? 0) > 0 ? 'geen-begeleider' : 'top',
      });
  }
  return out.sort((a, b) => b.n - a.n);
}

interface Advice {
  gain: Record<string, number>; // +x/s van de eigen resource
  best: string | null;
}

/**
 * Beste koop: van wat je nú kunt betalen en mag aannemen, wat levert het meest op per paraafje?
 * Voor overleg e.d. tellen de extra paraafjes/s na een minuut extra productie.
 */
function advise(s: GameState, rates: Rates, m: Mods, list: GeneratorDef[]): Advice {
  const gain: Record<string, number> = {};
  let best: string | null = null;
  let bestScore = Infinity;
  for (const g of list) {
    if (g.tender > 0 && !s.tenderDone[g.id]) continue;
    const owned = s.gens[g.id] ?? 0;
    // Een leidinggevende neemt zijn eigen team mee (gratis, als dat gedelegeerd is)
    const simGens = { ...s.gens, [g.id]: owned + 1 };
    const kids = (CHILDREN[g.id] ?? []).filter((k) => delegatedTo(s, k) && genVisible(s, GEN_BY_ID[k]));
    if (kids.length) {
      const per = bossSpan(g.id, m) / kids.length;
      for (const k of kids) simGens[k] = (simGens[k] ?? 0) + per;
    }
    const sim = { ...s, gens: simGens } as GameState;
    const after = computeRates(sim, m);
    const d = after.pps[g.produces] - rates.pps[g.produces];
    gain[g.id] = d;
    if (costRes(g) !== 'paraaf' || d <= 0 || hireBlock(s, g, m)) continue;
    const price = genCost(g, owned, 1, m);
    if (price > s.res.paraaf) continue;
    let dp = after.pps.paraaf - rates.pps.paraaf;
    if (g.produces !== 'paraaf' && g.produces !== 'archief') {
      const later = {
        ...s,
        resRun: {
          ...s.resRun,
          [g.produces]: s.resRun[g.produces] + d * HORIZON,
        },
      } as GameState;
      dp = computeRates(later, m).pps.paraaf - rates.pps.paraaf;
    }
    if (dp <= 0) continue;
    const score = price / dp;
    if (score < bestScore) {
      bestScore = score;
      best = g.id;
    }
  }
  return { gain, best };
}

export function Generators({ go }: { go?: (tab: string) => void } = {}) {
  const { s, rates } = useS();
  const m = rates.mods;
  const n = s.settings.notation;
  const all = GENERATORS.filter((g) => genVisible(s, g));
  // Functies die je leidinggevenden zelf aannemen staan alleen in het organogram.
  const visible = all.filter((g) => !delegatedTo(s, g.id));
  const next = GENERATORS.find((g) => !genVisible(s, g));
  const advice = advise(s, rates, m, visible);
  const [open, setOpen] = useState<Record<number, boolean>>({});

  const phases = [...new Set(visible.map((g) => g.phase))];
  const isOpen = (p: number) => open[p] ?? p >= s.phase - 1;

  return (
    <Panel title="Medewerkers" sub={<SpanSub onCareer={() => go?.('doorgroeien')} />}>
      {phases.map((p) => {
        const gens = visible.filter((g) => g.phase === p);
        const total = gens.reduce((a, g) => a + (g.produces === 'paraaf' ? (rates.genProd[g.id] ?? 0) : 0), 0);
        const bc = bestChoice(s, rates);
        const archBest = bestArchiveBuy(s, rates);
        const hasBest = (bc?.kind === 'pick' && bc.pick.kind === 'gen' && gens.some((g) => g.id === (bc.pick as Option).id)) || gens.some((g) => g.id === archBest?.id);
        return (
          <div key={p} className="gen-group">
            <button className="gen-group-head" onClick={() => setOpen({ ...open, [p]: !isOpen(p) })} aria-expanded={isOpen(p)}>
              <span>
                {isOpen(p) ? '▾' : '▸'} Fase {p}: {PHASES[p - 1].name}
              </span>
              <small>
                {gens.reduce((a, g) => a + (s.gens[g.id] ?? 0), 0).toLocaleString('nl-NL')} in dienst
                {total > 0 && <> · ✍️ {fmt(total, n, true)}/s</>}
                {!isOpen(p) && hasBest && <> · ⭐</>}
              </small>
            </button>
            {isOpen(p) && (
              <div className="gen-list">
                {gens.map((g) => (
                  <GenRow key={g.id} g={g} advice={advice} />
                ))}
              </div>
            )}
          </div>
        );
      })}
      {next && (
        <div className="gen locked">
          <div className="gen-icon">❔</div>
          <div className="gen-main">
            <div className="gen-title">
              <b>Vacature in voorbereiding</b>
            </div>
            <div className="gen-desc">
              {s.phase < next.phase ? 'Nieuwe functies komen beschikbaar in een volgende fase.' : 'Het functieprofiel wordt nog afgestemd met HR, de OR en de klankbordgroep.'}
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}

/** De beste keuze van dit moment: personeel of een innovatie, eventueel om voor te sparen. */
/** Concreet advies als je vol zit: welke leidinggevende neemt het meest van je over? */
function fullAdvice(s: GameState, m: Mods): string {
  const direct = directReports(s, m);
  const helper = GENERATORS.find((g) => CHILDREN[g.id] && rankAllowsId(s, g.id) && hireBlock(s, g, m) === null && directReports(s, m, g.id, 1) < direct);
  if (helper) return `Je zit vol. Neem een ${lower(helper)} aan: die neemt mensen van je over.`;
  if (RANKS[s.rank + 1]) return 'Je zit vol, en je leidinggevenden ook. Groei door: dan mag je een laag hoger aannemen.';
  return 'Je zit vol.';
}

/** Eén regel naast de titel van Medewerkers: hoeveel mensen er direct aan jou rapporteren (vaste hoogte, geen tegel). */
function SpanSub({ onCareer }: { onCareer: () => void }) {
  const { s, rates } = useS();
  const m = rates.mods;
  const direct = directReports(s, m);
  const span = yourSpan(s, m);
  const full = direct >= span;
  const ready = !!RANKS[s.rank + 1] && canPromote(s, m, rates.basePps);
  return (
    <span className={`span-sub ${full ? 'full' : ''}`} title={full ? fullAdvice(s, m) : 'Iedereen zonder eigen leidinggevende rapporteert direct aan jou.'}>
      Direct aan jou: <b>{direct}</b>/{span}
      <span className="span-dots" aria-hidden>
        {Array.from({ length: Math.min(span, 12) }, (_, i) => (
          <span key={i} className={i < direct ? 'on' : ''} />
        ))}
      </span>
      {full && <span className="span-full">vol</span>}
      {RANKS[s.rank + 1] && (
        <button className={`link rs-career ${ready ? 'ready' : ''}`} onClick={onCareer}>
          {ready ? '📈 Je kunt doorgroeien →' : '📈 Loopbaan →'}
        </button>
      )}
    </span>
  );
}

/** Op Loopbaan: als je vol zit en de functie-eis niet haalt, wat dan? (Innovaties of een reorganisatie.) */
function StuckHint() {
  const { s, rates } = useS();
  const m = rates.mods;
  const full = directReports(s, m) >= yourSpan(s, m);
  const ready = canPromote(s, m, rates.basePps);
  if (!full || ready || canStillHire(s, m) || !RANKS[s.rank + 1] || rates.basePps >= (promotionPps(s, m) ?? 0)) return null;
  const best = uiBest(s, rates);
  const treeHelps = best?.kind === 'upg' || UPGRADES.some((u) => u.effects.some((e) => e.t === 'rankCost') && upgradeAvailable(s, u));
  const reorg = reorgGain(s, m);
  return (
    <div className="career-hint stuck">
      {treeHelps ? (
        <>
          💡 Je zit vol, maar je organisatie haalt de resultaten-eis nog niet. Maak je mensen productiever met innovaties uit de{' '}
          <a className="link" href="#innovaties">
            Innovatieboom →
          </a>
        </>
      ) : reorg > 0 ? (
        <>
          🔄 Je zit vol en geen innovatie brengt de resultaten-eis nog binnen bereik. Tijd voor een{' '}
          <a className="link" href="#reorg">
            Reorganisatie →
          </a>{' '}
          Die levert +{reorg} schaalverhogingen op: blijvend meer productie, dus de volgende keer kom je hier veel sneller (en verder).
        </>
      ) : (
        <>💡 Je zit vol en haalt de resultaten-eis nog niet. Spaar voor innovaties die later vrijkomen.</>
      )}
    </div>
  );
}

/** Jouw eigen functie, je directe rapportages en de volgende promotie (tab Loopbaan → Doorgroeien). */
export function Career() {
  const { s, rates } = useS();
  const m = rates.mods;
  const n = s.settings.notation;
  const rank = RANKS[s.rank];
  const next = RANKS[s.rank + 1];
  const cost = promotionCost(s, m);
  const direct = directReports(s, m);
  const span = yourSpan(s, m);
  const full = direct >= span;
  const unlockNames = next ? next.unlocks.map((id) => GEN_BY_ID[id]?.name).filter(Boolean) : [];
  const parts = directParts(s, m);
  const fullHint = full ? fullAdvice(s, m) : '';
  const need = promotionPps(s, m) ?? 0;
  const pps = rates.basePps; // zonder tijdelijke boosts
  const ready = canPromote(s, m, pps);
  return (
    <>
      <div className={`career ${full ? 'full' : ''}`}>
        <div className="career-me">
          <div className="career-label">Jouw functie · schaal {10 + s.rank}</div>
          <div className="career-title">👤 {rank.name}</div>
          <div className="career-span">
            <span>
              Direct aan jou: <b>{direct}</b> / {span}
            </span>
            <div className="span-dots" aria-hidden>
              {Array.from({ length: Math.min(span, 30) }, (_, i) => (
                <span key={i} className={i < direct ? 'on' : ''} />
              ))}
            </div>
          </div>
          {parts.length > 0 && (
            <div className="career-parts">
              Direct onder jou:{' '}
              {parts.map((p, i) => (
                <span key={p.id} className="part">
                  {i > 0 && ' · '}
                  {GEN_BY_ID[p.id].icon} {p.n}× {p.n === 1 ? lower(GEN_BY_ID[p.id]) : plural(p.id)}
                  {p.why === 'geen-begeleider' && <em> (geen begeleider)</em>}
                </span>
              ))}
            </div>
          )}
          <div className="career-hint">{full ? fullHint : 'Iedereen zonder eigen leidinggevende rapporteert direct aan jou.'}</div>
        </div>
        {next && cost !== null ? (
          <div className="promote-box">
            <div className="promote-head">📈 Volgende functie</div>
            <div className="promote-name">{next.name}</div>
            {phaseOpenedBy(s.rank + 1) && (
              <span className="promote-phase">
                🚪 Mandaat voor fase {phaseOpenedBy(s.rank + 1)}: {PHASES[phaseOpenedBy(s.rank + 1)! - 1].name}
              </span>
            )}
            <small>{unlockNames.length ? `Je mag dan aannemen: ${unlockNames.join(', ')}` : `+${next.span ?? 0} directe rapportages (en een langere titel)`}</small>
            <div className="promote-reqs">
              <div className="req-label">
                {pps >= need ? '✅' : '⬜'} Aantoonbare resultaten: je organisatie maakt vast {fmt(need, n)} paraafjes/s (boosts tellen niet mee)
              </div>
              <Bar value={pps} max={need} label={`${fmt(pps, n, true)} / ${fmt(need, n)} per s`} kind={pps >= need ? 'ok' : ''} />
              <div className="req-label">{s.res.paraaf >= cost ? '✅' : '⬜'} Paraafjes voor de sollicitatieprocedure</div>
              <Bar value={s.res.paraaf} max={cost} label={`${fmt(s.res.paraaf, n)} / ${fmt(cost, n)}`} kind={s.res.paraaf >= cost ? 'ok' : ''} />
            </div>
            <button className={`btn promote-btn ${ready ? 'ready' : ''}`} disabled={!ready} onClick={() => actions.promote()}>
              {ready ? 'Doorgroeien!' : pps < need ? 'Nog niet: eerst meer resultaten' : 'Nog niet: sparen'}
            </button>
            {pps < need && <p className="hint">Resultaten haal je met innovaties uit de Innovatieboom en een goed gevulde organisatie.</p>}
          </div>
        ) : (
          <div className="career-top">
            🏆 Hoger kan niet. Dachten we.
            <small>
              Je bent <i>plaatsvervangend</i>: de echte Ambtenaar van het Multiversum zit in een ander universum in een overleg. Dat overleg loopt uit. Tot die tijd neem jij waar, net als iedereen op
              deze ladder.
            </small>
          </div>
        )}
        {s.rank > 0 && <ShareButton s={s} />}
      </div>
      <StuckHint />
      <Organogram />
    </>
  );
}

function GenRow({ g, advice }: { g: GeneratorDef; advice: Advice }) {
  const { s, rates } = useS();
  const m = rates.mods;
  const n = s.settings.notation;
  const owned = s.gens[g.id] ?? 0;
  const amt = 1;
  const maxN = buyAmountFor(s, g.id, m, -1);
  const res = costRes(g);
  const cost = genCost(g, owned, amt, m);
  const needsTender = g.tender > 0 && !s.tenderDone[g.id];
  const tenderLeft = s.tenderLeft[g.id];
  const each = g.baseProd * (rates.genMult[g.id] ?? 1);
  const nm = nextMilestone(owned);
  const shuffle = s.buffs.some((b) => b.shuffle);
  const shownName = shuffle ? [...g.name].reverse().join('') : g.name;
  const block = hireBlock(s, g, m);
  const cap = genCap(s, g);
  const d1 = advice.gain[g.id] ?? 0;
  const pct = rates.pps[g.produces] > 0 ? (d1 / rates.pps[g.produces]) * 100 : 0;
  const bc = bestChoice(s, rates);
  const arch = bestArchiveBuy(s, rates);
  const isArchBest = arch?.id === g.id;
  const isBest = (bc?.kind === 'pick' && bc.pick.kind === 'gen' && bc.pick.id === g.id) || (bc?.kind === 'tender' && bc.id === g.id) || isArchBest;
  const kids = CHILDREN[g.id];
  const boss = BOSS[g.id];
  const protects = GENERATORS.filter((x) => x.land?.by === g.id && genVisible(s, x));
  // Hoeveel mensen gaan er van jou naar deze nieuwe leidinggevende?
  const freeKids = (kids ?? []).filter((k) => delegatedTo(s, k) && genVisible(s, GEN_BY_ID[k]));
  const takeover = kids ? Math.max(0, Math.min(bossSpan(g.id, m), kids.reduce((a, k) => a + (s.gens[k] ?? 0), 0) - bossSpan(g.id, m) * owned)) : 0;

  return (
    <div data-coach={`gen-${g.id}`} className={`gen phase${g.phase} ${needsTender ? 'tender' : ''} ${isBest ? 'best' : ''} ${block?.kind === 'rank' ? 'rank-locked' : ''}`} title={g.desc}>
      {isBest && <div className="best-badge">{isArchBest ? '⭐ Beste voor je archief' : needsTender ? '⭐ Beste keuze' : '⭐ Beste koop'}</div>}
      <div className="gen-icon">{g.icon}</div>
      <div className="gen-main">
        <div className="gen-title">
          <b>{shownName}</b>
          <span className="gen-owned">
            {owned.toLocaleString('nl-NL')}
            {cap !== null && block?.kind !== 'rank' && <small className="gen-cap"> / {cap}</small>}
          </span>
        </div>
        {owned === 0 && <div className="gen-desc">{g.desc}</div>}
        {g.boosts ? (
          <div className="gen-prod">
            🏗️ Al je archiefgebouwen +{Math.round(g.boosts.pct * 100)}% per stuk
            {owned > 0 && <> · nu +{Math.round(g.boosts.pct * owned * 100)}%</>}
          </div>
        ) : (
          <div className="gen-prod">
            {RES_META[g.produces].icon} elk {g.produces === 'archief' ? <Amount res={g.produces} value={each} s={s} /> : fmt(each, n, true)}
            /s
            {owned > 0 && (
              <>
                {' '}
                · totaal {g.produces === 'archief' ? <Amount res={g.produces} value={rates.genProd[g.id] ?? 0} s={s} /> : fmt(rates.genProd[g.id] ?? 0, n, true)}
                /s
              </>
            )}
            {milestoneCount(owned) > 0 && <span className="ms"> · ×{fmt(Math.pow(m.milestone, milestoneCount(owned)), n)}</span>}
          </div>
        )}
        {(g.land || protects.length > 0) && (
          <div className="gen-org">
            {g.land && (
              <span>
                {GEN_BY_ID[g.land.by].icon} {owned.toLocaleString('nl-NL')} / {landCap(s, g)!.toLocaleString('nl-NL')} plekken achter {GEN_BY_ID[g.land.by].plural.toLowerCase()}
              </span>
            )}
            {protects.map((p) => (
              <span key={p.id}>
                🛡️ elk geeft plek aan {p.land!.per} {p.plural.toLowerCase()}
              </span>
            ))}
          </div>
        )}
        {(kids || boss) && (
          <div className="gen-org">
            {kids && (
              <span>
                👔 begeleidt elk {bossSpan(g.id, m)} {kids.map(plural).join('/')}
              </span>
            )}
            {boss && <span>↑ valt onder: {GEN_BY_ID[boss].name}</span>}
          </div>
        )}
        {nm && owned > 0 && <Bar value={owned} max={nm} kind="thin" />}
      </div>
      <div className="gen-buy">
        {block?.kind === 'rank' ? (
          <button className="btn buy locked" disabled>
            🔒 Nog niet jouw niveau
            <small>vanaf {RANKS[block.rank].name}</small>
          </button>
        ) : needsTender ? (
          tenderLeft !== undefined ? (
            <div className="tender-progress">
              <div className="tender-label">{procedureStep(g, 1 - tenderLeft / tenderTime(g, m))}</div>
              <Bar value={tenderTime(g, m) - tenderLeft} max={tenderTime(g, m)} label={`nog ${fmtTime(tenderLeft)}`} />
            </div>
          ) : (
            <button className="btn tender-btn" onClick={() => actions.startTender(g.id)} disabled={s.formatie > 0}>
              {g.fte > 0 ? 'Vacature uitzetten' : 'Aanbesteding starten'}
              <small>{fmtTime(tenderTime(g, m))} doorlooptijd</small>
            </button>
          )
        ) : block?.kind === 'land' ? (
          <button className="btn buy nodesk" disabled>
            Geen plek vrij
            <small>
              {genVisible(s, GEN_BY_ID[block.by])
                ? `bouw eerst meer ${GEN_BY_ID[block.by].plural.toLowerCase()}`
                : `meer plek komt met ${GEN_BY_ID[block.by].plural.toLowerCase()} (later in deze fase)`}
            </small>
          </button>
        ) : block?.kind === 'boss' ? (
          <button className="btn buy nodesk" disabled>
            Geen begeleider vrij
            <small>neem eerst een {lower(GEN_BY_ID[block.boss])} aan</small>
          </button>
        ) : block?.kind === 'max' ? (
          <button className="btn buy maxed" disabled title="Meer levert niets op: de bonus vlakt af. Bij elke functie die je doorgroeit komt er ruimte bij.">
            ✓ Maximaal ({block.max})<small>groei door voor meer</small>
          </button>
        ) : block?.kind === 'span' ? (
          <button className="btn buy nodesk" disabled>
            Jij zit vol
            <small>groei door voor meer ruimte</small>
          </button>
        ) : (
          <div className="buy-col">
            <button className="btn buy" disabled={s.res[res] < cost || s.formatie > 0} onClick={() => actions.buyGen(g.id, 1)}>
              Aannemen
              {takeover > 0 && <small className="takeover">↓ neemt {takeover} van je over</small>}
              {freeKids.length > 0 && (
                <small className="takeover" title="Je nieuwe leidinggevende werft ze zelf, binnen een paar seconden, van het eigen formatiebudget">
                  👥 werft zelf {Math.floor(bossSpan(g.id, m))} {freeKids.length === 1 ? plural(freeKids[0]) : 'teamleden'}
                </small>
              )}
              {d1 > 0 && (
                <small className="gain">
                  +{g.produces === 'archief' ? fmtAreaShort(d1 * amt, n) : fmt(d1 * amt, n, true)}/s
                  {pct >= 0.5 && pct * amt < 10000 ? ` (+${pct * amt < 10 ? (pct * amt).toFixed(1).replace('.', ',') : Math.round(pct * amt)}%)` : ''}
                  {freeKids.length > 0 && `, incl. ${Math.floor(bossSpan(g.id, m))} ${freeKids.length === 1 ? plural(freeKids[0]) : 'teamleden'}`}
                  {res === 'archief' && ` · terug in ~${fmtTime(cost / d1)}`}
                </small>
              )}
              <CostView cost={{ [res]: cost }} s={s} />
            </button>
            {/* Altijd een plek voor "+ alle N", zodat de knop niet verspringt als hij (niet) beschikbaar is */}
            {maxN > 1 && s.res[res] >= genCost(g, owned, maxN, m) ? (
              <button className="btn-all" onClick={() => actions.buyGen(g.id, maxN)} title={`Neem er in één keer ${maxN} aan`}>
                + alle {maxN}
              </button>
            ) : (
              <span className="btn-all placeholder" aria-hidden>
                + alle
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
