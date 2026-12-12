import { useState } from 'react';
import { GENERATORS, GEN_BY_ID } from '../data/generators';
import { BOSS, CHILDREN, GEN_RANK, IN_LINE, RANKS, phaseOpenedBy } from '../data/hierarchy';
import { PHASES } from '../data/phases';
import { buyAmountFor } from '../engine/actions';
import {
  bossRoom, bossSpan, computeRates, costRes, delegatedTo, directReports, genCost, genVisible, hireBlock, milestoneCount, nextMilestone, promotionCost, tenderTime, yourSpan,
  type Mods, type Rates,
} from '../engine/formulas';
import { fmt, fmtTime } from '../engine/format';
import type { GameState, GeneratorDef } from '../engine/types';
import { actions } from '../store';
import { QuickUpgrades } from './Upgrades';
import { Amount, Bar, CostView, Panel, RES_META, useS } from './common';

const AMOUNTS: { v: number; label: string }[] = [
  { v: 1, label: '×1' },
  { v: 10, label: '×10' },
  { v: 100, label: '×100' },
  { v: -1, label: 'Max' },
];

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

/** Diepte in het organogram: aantal leidinggevenden boven je tot de top. */
function depth(id: string): number {
  let d = 0;
  for (let b = BOSS[id]; b; b = BOSS[b]) d++;
  return d;
}

/** Overzicht van je hele organisatie, laag voor laag (ook wat je niet zelf aanneemt). */
function Organogram() {
  const { s, rates } = useS();
  const n = s.settings.notation;
  const [open, setOpen] = useState(true);
  const owned = GENERATORS.filter((g) => (s.gens[g.id] ?? 0) > 0);
  if (!owned.length) return null;
  const line = owned.filter((g) => IN_LINE.has(g.id));
  const other = owned.filter((g) => !IN_LINE.has(g.id));
  const levels = [...new Set(line.map((g) => depth(g.id)))].sort((a, b) => a - b);
  const fte = owned.reduce((a, g) => a + (s.gens[g.id] ?? 0) * Math.max(1, g.fte), 0);
  const nDelegated = line.filter((g) => delegatedTo(s, g.id)).length;
  return (
    <div className="organogram">
      <button className="org-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <b>🏛️ Jouw organisatie</b>
        <span>
          {fte.toLocaleString('nl-NL')} fte{nDelegated > 0 && <> · 🤝 {nDelegated} {nDelegated === 1 ? 'functie regelt' : 'functies regelen'} zichzelf</>} {open ? '▾' : '▸'}
        </span>
      </button>
      {open && (
        <div className="org-rows">
          <div className="org-row" style={{ paddingLeft: 0 }}>
            <span className="org-me">👤 Jij · {RANKS[s.rank].name}</span>
          </div>
          {levels.map((lv, i) => (
            <div key={lv} className="org-row" style={{ paddingLeft: 10 + i * 14 }}>
              <span className="org-branch">└</span>
              {line
                .filter((g) => depth(g.id) === lv)
                .map((g) => {
                  const boss = delegatedTo(s, g.id);
                  return (
                    <span key={g.id} className={`org-item ${boss ? 'auto' : ''}`} title={boss ? `Worden zelf aangenomen door je ${plural(boss)}` : 'Neem je zelf aan'}>
                      {g.icon} {fmt(s.gens[g.id] ?? 0, n)} {(s.gens[g.id] ?? 0) === 1 ? lower(g) : plural(g.id)}
                      {g.produces === 'paraaf' && <small> {fmt(rates.genProd[g.id] ?? 0, n, true)}/s</small>}
                      {boss && <em> {bossRoom(s, g.id, rates.mods) > 0 ? '🤝 werft…' : '🤝 zelfstandig'}</em>}
                    </span>
                  );
                })}
            </div>
          ))}
          {other.length > 0 && (
            <div className="org-row org-other">
              <span className="org-branch">⋯</span>
              {other.map((g) => (
                <span key={g.id} className="org-item">
                  {g.icon} {fmt(s.gens[g.id] ?? 0, n)} {(s.gens[g.id] ?? 0) === 1 ? lower(g) : plural(g.id)}
                </span>
              ))}
            </div>
          )}
        </div>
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
    if (n > 0) out.push({ id, n, why: (s.gens[boss] ?? 0) > 0 ? 'geen-begeleider' : 'top' });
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
      const later = { ...s, resRun: { ...s.resRun, [g.produces]: s.resRun[g.produces] + d * HORIZON } } as GameState;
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

export function Generators({ onMoreUpgrades }: { onMoreUpgrades?: () => void } = {}) {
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
    <Panel
      title="Medewerkers"
      sub={
        <div className="amounts">
          Aannemen:
          {AMOUNTS.map((a) => (
            <button key={a.v} className={s.settings.buyAmount === a.v ? 'on' : ''} onClick={() => actions.setting('buyAmount', a.v)}>
              {a.label}
            </button>
          ))}
        </div>
      }
    >
      <Career />
      <QuickUpgrades onMore={onMoreUpgrades ?? (() => {})} />
      <Organogram />
      <p className="best-explain">
        ⭐ <b>Beste koop</b>: van wat je nú kunt betalen, levert deze collega het meest op.
      </p>
      {phases.map((p) => {
        const gens = visible.filter((g) => g.phase === p);
        const total = gens.reduce((a, g) => a + (g.produces === 'paraaf' ? rates.genProd[g.id] ?? 0 : 0), 0);
        const hasBest = gens.some((g) => g.id === advice.best);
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

/** Jouw eigen functie, je directe rapportages en de volgende promotie. */
function Career() {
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
  // Concreet advies als je vol zit: welke leidinggevende neemt het meest van je over?
  let fullHint = 'Je zit vol. Groei door voor meer ruimte.';
  if (full) {
    const helper = GENERATORS.find((g) => CHILDREN[g.id] && rankAllowsId(s, g.id) && hireBlock(s, g, m) === null && directReports(s, m, g.id, 1) < direct);
    if (helper) fullHint = `Je zit vol. Neem een ${lower(helper)} aan: die neemt mensen van je over.`;
    else if (next) fullHint = 'Je zit vol, en je leidinggevenden ook. Groei door: dan mag je een laag hoger aannemen.';
  }
  return (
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
        <div className="career-hint">
          {full ? fullHint : 'Iedereen zonder eigen leidinggevende rapporteert direct aan jou.'}
        </div>
      </div>
      {next && cost !== null ? (
        <button className={`btn promote-btn ${s.res.paraaf >= cost ? 'ready' : ''}`} disabled={s.res.paraaf < cost || s.formatie > 0} onClick={() => actions.promote()}>
          <span className="promote-head">📈 Doorgroeien naar</span>
          <span className="promote-name">{next.name}</span>
          {phaseOpenedBy(s.rank + 1) && (
            <span className="promote-phase">🚪 Mandaat voor fase {phaseOpenedBy(s.rank + 1)}: {PHASES[phaseOpenedBy(s.rank + 1)! - 1].name}</span>
          )}
          <small>{unlockNames.length ? `Je mag dan aannemen: ${unlockNames.join(', ')}` : `+${next.span ?? 0} directe rapportages (en een langere titel)`}</small>
          <span className="promote-cost">✍️ {fmt(cost, n)}</span>
        </button>
      ) : (
        <div className="career-top">🏆 Hoger kan niet. Dachten we.</div>
      )}
    </div>
  );
}

function GenRow({ g, advice }: { g: GeneratorDef; advice: Advice }) {
  const { s, rates } = useS();
  const m = rates.mods;
  const n = s.settings.notation;
  const owned = s.gens[g.id] ?? 0;
  const amt = buyAmountFor(s, g.id, m);
  const res = costRes(g);
  const cost = genCost(g, owned, amt, m);
  const needsTender = g.tender > 0 && !s.tenderDone[g.id];
  const tenderLeft = s.tenderLeft[g.id];
  const each = g.baseProd * (rates.genMult[g.id] ?? 1);
  const nm = nextMilestone(owned);
  const shuffle = s.buffs.some((b) => b.shuffle);
  const shownName = shuffle ? [...g.name].reverse().join('') : g.name;
  const block = hireBlock(s, g, m);
  const d1 = advice.gain[g.id] ?? 0;
  const pct = rates.pps[g.produces] > 0 ? (d1 / rates.pps[g.produces]) * 100 : 0;
  const isBest = advice.best === g.id;
  const kids = CHILDREN[g.id];
  const boss = BOSS[g.id];
  // Hoeveel mensen gaan er van jou naar deze nieuwe leidinggevende?
  const freeKids = (kids ?? []).filter((k) => delegatedTo(s, k) && genVisible(s, GEN_BY_ID[k]));
  const takeover = kids
    ? Math.max(0, Math.min(bossSpan(g.id, m), kids.reduce((a, k) => a + (s.gens[k] ?? 0), 0) - bossSpan(g.id, m) * owned))
    : 0;

  return (
    <div className={`gen phase${g.phase} ${needsTender ? 'tender' : ''} ${isBest ? 'best' : ''} ${block?.kind === 'rank' ? 'rank-locked' : ''}`} title={g.desc}>
      {isBest && <div className="best-badge">⭐ Beste koop</div>}
      <div className="gen-icon">{g.icon}</div>
      <div className="gen-main">
        <div className="gen-title">
          <b>{shownName}</b>
          <span className="gen-owned">{owned.toLocaleString('nl-NL')}</span>
        </div>
        {owned === 0 && <div className="gen-desc">{g.desc}</div>}
        <div className="gen-prod">
          {RES_META[g.produces].icon} elk {g.produces === 'archief' ? <Amount res={g.produces} value={each} s={s} /> : fmt(each, n, true)}/s
          {owned > 0 && (
            <>
              {' '}· totaal {g.produces === 'archief' ? <Amount res={g.produces} value={rates.genProd[g.id] ?? 0} s={s} /> : fmt(rates.genProd[g.id] ?? 0, n, true)}/s
            </>
          )}
          {milestoneCount(owned) > 0 && <span className="ms"> · ×{fmt(Math.pow(m.milestone, milestoneCount(owned)), n)}</span>}
        </div>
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
        ) : block?.kind === 'boss' ? (
          <button className="btn buy nodesk" disabled>
            Geen begeleider vrij
            <small>neem eerst een {lower(GEN_BY_ID[block.boss])} aan</small>
          </button>
        ) : block?.kind === 'span' ? (
          <button className="btn buy nodesk" disabled>
            Jij zit vol
            <small>groei door voor meer ruimte</small>
          </button>
        ) : (
          <button className="btn buy" disabled={s.res[res] < cost || s.formatie > 0 || amt < 1} onClick={() => actions.buyGen(g.id)}>
            Aannemen {amt > 1 ? `×${amt}` : ''}
            {takeover > 0 && <small className="takeover">↓ neemt {takeover} van je over</small>}
            {freeKids.length > 0 && (
              <small className="takeover" title="Je nieuwe leidinggevende werft ze zelf, binnen een paar seconden, van het eigen formatiebudget">
                👥 werft zelf {Math.floor(bossSpan(g.id, m))} {freeKids.length === 1 ? plural(freeKids[0]) : 'teamleden'}
              </small>
            )}
            {d1 > 0 && (
              <small className="gain">
                +{fmt(d1 * amt, n, true)}/s{pct >= 0.5 && pct * amt < 10000 ? ` (+${pct * amt < 10 ? (pct * amt).toFixed(1) : Math.round(pct * amt)}%)` : ''}
              </small>
            )}
            <CostView cost={{ [res]: cost }} s={s} />
          </button>
        )}
      </div>
    </div>
  );
}
