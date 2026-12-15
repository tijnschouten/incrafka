import { useMemo, useState, type ReactNode } from 'react';
import { GENERATORS, GEN_BY_ID } from '../data/generators';
import { BOSS, IN_LINE, RANKS } from '../data/hierarchy';
import { isPerson, personFact, unitKind, unitName } from '../data/orgnames';
import { fmt } from '../engine/format';
import type { GameState } from '../engine/types';
import { useS } from './common';

/** Een onderdeel in het organogram: soort + volgnummer. `null` is jij. */
type Unit = { t: string; i: number };

/** Dichtstbijzijnde leidinggevende die je echt in dienst hebt (anders rapporteren ze aan jou). */
export function ownedBoss(s: GameState, id: string): string | null {
  for (let b = BOSS[id]; b; b = BOSS[b]) if ((s.gens[b] ?? 0) > 0) return b;
  return null;
}

const LINE = GENERATORS.filter((g) => IN_LINE.has(g.id)).map((g) => g.id);

/** Welke soorten hangen direct onder dit soort onderdeel (of onder jou)? */
function childTypes(s: GameState, t: string | null): string[] {
  return LINE.filter((id) => (s.gens[id] ?? 0) > 0 && ownedBoss(s, id) === t);
}

/** Onderdelen worden eerlijk verdeeld over hun leidinggevenden: [eerste nummer, aantal]. */
function childRange(s: GameState, parent: Unit | null, c: string): [number, number] {
  const count = s.gens[c] ?? 0;
  if (!parent) return [0, count];
  const p = Math.max(1, s.gens[parent.t] ?? 1);
  const base = Math.floor(count / p);
  const extra = count % p;
  return [parent.i * base + Math.min(parent.i, extra), base + (parent.i < extra ? 1 : 0)];
}

/** Hoeveel fte zit er in dit onderdeel, inclusief alles eronder? */
function fteOf(s: GameState, u: Unit, memo: Map<string, number>): number {
  const key = `${u.t}:${u.i}`;
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  let total = Math.max(1, GEN_BY_ID[u.t].fte);
  for (const c of childTypes(s, u.t)) {
    const [start, len] = childRange(s, u, c);
    for (let k = 0; k < len; k++) total += fteOf(s, { t: c, i: start + k }, memo);
  }
  memo.set(key, total);
  return total;
}

const BUDGET = 4;
const nl = (x: number) => x.toLocaleString('nl-NL');
const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** Organogram waarin je inzoomt: van jou via DG's en directies tot één team, met namen. */
export function OrgDrill() {
  const { s, rates } = useS();
  const n = s.settings.notation;
  const [path, setPath] = useState<Unit[]>([]);
  const [pages, setPages] = useState<Record<string, number>>({});
  // Na een reorganisatie kan een onderdeel verdwenen zijn: dan het pad inkorten.
  const valid: Unit[] = [];
  for (const u of path) {
    const parent = valid[valid.length - 1] ?? null;
    const [start, len] = childRange(s, parent, u.t);
    if ((parent ? ownedBoss(s, u.t) === parent.t : ownedBoss(s, u.t) === null) && u.i >= start && u.i < start + len) valid.push(u);
    else break;
  }
  const here = valid[valid.length - 1] ?? null;
  const countsKey = LINE.map((id) => s.gens[id] ?? 0).join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const memo = useMemo(() => new Map<string, number>(), [countsKey]);

  const types = childTypes(s, here?.t ?? null);
  const per = Math.max(1, Math.floor(BUDGET / Math.max(1, types.length)));
  const go = (u: Unit) => setPath([...valid, u]);

  const box = (u: Unit) => {
    const g = GEN_BY_ID[u.t];
    const sub = childTypes(s, u.t);
    const person = isPerson(u.t);
    const prod = g.produces === 'paraaf' ? (rates.genProd[u.t] ?? 0) / Math.max(1, s.gens[u.t] ?? 1) : 0;
    const content = (
      <>
        <span className="oc-icon">{g.icon}</span>
        <span className="oc-name">
          <b className="od-title">{unitName(u.t, u.i)}</b>
          <span className="od-role">{person ? lowerFirst(g.name) : `${unitKind(u.t) ?? lowerFirst(g.name)} · ${nl(fteOf(s, u, memo))} fte`}</span>
          {person && <span className="od-fact">{personFact(u.i, u.t.length)}</span>}
        </span>
        {(prod > 0 || sub.length > 0) && (
          <span className="oc-meta">
            {prod > 0 && <span className="oc-prod">{fmt(prod, n, true)}/s</span>}
            {sub.length > 0 && <span className="od-more">open ›</span>}
          </span>
        )}
      </>
    );
    return sub.length > 0 ? (
      <button className={`oc-box od-box p${g.phase} od-click`} onClick={() => go(u)} title={`Inzoomen op ${unitName(u.t, u.i)}`}>
        {content}
      </button>
    ) : (
      <div className={`oc-box od-box p${g.phase}`}>{content}</div>
    );
  };

  const kids: ReactNode[] = [];
  for (const c of types) {
    const [start, len] = childRange(s, here, c);
    const key = `${here ? `${here.t}:${here.i}` : 'me'}>${c}`;
    const off = Math.min(pages[key] ?? 0, Math.max(0, len - 1));
    const shown = len > per ? per : len;
    for (let k = 0; k < shown && off + k < len; k++) kids.push(<li key={`${c}${off + k}`}>{box({ t: c, i: start + off + k })}</li>);
    if (len > per) {
      const rest = len - Math.min(len, off + shown);
      const next = off + shown >= len ? 0 : off + shown;
      kids.push(
        <li key={`${c}-more`}>
          <button className="oc-box od-box od-page" onClick={() => setPages({ ...pages, [key]: next })}>
            <span className="oc-name">
              <b className="od-title">{rest > 0 ? `+${nl(rest)} ${rest === 1 ? lowerFirst(GEN_BY_ID[c].name) : GEN_BY_ID[c].plural.toLowerCase()}` : 'Terug naar het begin'}</b>
              <span className="od-role">
                {off + 1}–{off + shown > len ? len : off + shown} van {nl(len)} · {rest > 0 ? 'volgende ›' : '‹ eerste'}
              </span>
            </span>
          </button>
        </li>,
      );
    }
  }

  const head = here ? (
    <div className={`oc-box od-box od-here p${GEN_BY_ID[here.t].phase}`}>
      <span className="oc-icon">{GEN_BY_ID[here.t].icon}</span>
      <span className="oc-name">
        <b className="od-title">{unitName(here.t, here.i)}</b>
        <span className="od-role">
          {unitKind(here.t) ?? lowerFirst(GEN_BY_ID[here.t].name)} · {nl(fteOf(s, here, memo))} fte
        </span>
      </span>
    </div>
  ) : (
    <div className="oc-box me">
      <span className="oc-icon">👤</span>
      <span className="oc-name">
        <b>Jij</b> · {RANKS[s.rank].name}
      </span>
    </div>
  );

  return (
    <div className="od">
      <nav className="od-crumbs" aria-label="Waar je bent in het organogram">
        <button onClick={() => setPath([])} disabled={!here}>
          👤 Jij
        </button>
        {valid.map((u, k) => (
          <span key={k}>
            <span className="od-sep">›</span>
            <button onClick={() => setPath(valid.slice(0, k + 1))} disabled={k === valid.length - 1}>
              {unitName(u.t, u.i)}
            </button>
          </span>
        ))}
      </nav>
      <div className="oc-scroll">
        <ul className="oc">
          <li>
            {head}
            {kids.length > 0 && <ul>{kids}</ul>}
          </li>
        </ul>
      </div>
      {here && kids.length === 0 && <p className="hint od-empty">Hier werkt verder niemand onder. Rustig team.</p>}
    </div>
  );
}
