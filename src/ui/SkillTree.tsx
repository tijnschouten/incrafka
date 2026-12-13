import { BRANCHES, SKILLS } from '../data/skilltree';
import { skillState } from '../engine/actions';
import type { GameState, SkillNode } from '../engine/types';
import { actions } from '../store';
import { ConfirmButton, Panel, useS } from './common';
import type { Mods } from '../engine/formulas';

const nl = (x: number) => x.toLocaleString('nl-NL');

/** Een functie die je kunt kopen (of bijna): naam, effect, flavor en de knop. */
function SkillCard({ n, s, m, next }: { n: SkillNode; s: GameState; m: Mods; next?: boolean }) {
  const st = skillState(s, n.id, m);
  const can = st === 'available' && s.sv >= n.cost;
  const early = n.phase && s.maxPhase < n.phase;
  return (
    <div className={`ft-card ${st} ${can ? 'buyable' : ''} ${next ? 'teaser' : ''}`}>
      <div className="ft-name">{n.name}</div>
      <div className="ft-desc">{n.desc}</div>
      {early && <div className="ft-tag">⏳ werkt vanaf fase {n.phase}</div>}
      {n.flavor && !next && <div className="ft-flavor">{n.flavor}</div>}
      {st === 'available' ? (
        <button className="btn ft-buy" disabled={!can} onClick={() => actions.buySkill(n.id)}>
          {can ? `Aanstellen · ${nl(n.cost)} SV` : `${nl(n.cost)} SV (nog ${nl(n.cost - s.sv)} nodig)`}
        </button>
      ) : (
        <div className="ft-cost">🔒 {nl(n.cost)} SV · na de vorige functie</div>
      )}
    </div>
  );
}

/** Eén tak: wat je al hebt (ingeklapt), de volgende stap, en een blik op de stap daarna. */
function Branch({ id, s, m }: { id: string; s: GameState; m: Mods }) {
  const b = BRANCHES.find((x) => x.id === id)!;
  const nodes = SKILLS.filter((n) => n.branch === id);
  const owned = nodes.filter((n) => s.skills[n.id]);
  const rest = nodes.filter((n) => !s.skills[n.id]);
  const [cur, after, ...later] = rest;
  return (
    <section className="ft-branch" style={{ ['--ft' as string]: b.color }}>
      <header className="ft-head">
        <b>{b.name}</b>
        <span className="ft-progress">
          {owned.length}/{nodes.length}
        </span>
        {b.tagline && <div className="ft-tagline">{b.tagline}</div>}
      </header>
      {owned.length > 0 && (
        <ul className="ft-owned">
          {owned.map((n) => (
            <li key={n.id}>
              <details>
                <summary>✓ {n.name}</summary>
                <span>{n.desc}</span>
              </details>
            </li>
          ))}
        </ul>
      )}
      {cur && <SkillCard n={cur} s={s} m={m} />}
      {after && <SkillCard n={after} s={s} m={m} next />}
      {later.length > 0 && <div className="ft-more">… nog {later.length} functie{later.length === 1 ? '' : 's'} verderop</div>}
      {!cur && <div className="ft-done">🏅 Volledig uitgebouwd</div>}
    </section>
  );
}

export function SkillTree() {
  const { s, rates } = useS();
  const m = rates.mods;
  const root = SKILLS.find((n) => n.id === 'root')!;
  const branches = BRANCHES.filter((b) => b.id !== 'root' && m.branches.has(b.id));
  const ownedCount = Object.keys(s.skills).length;
  const affordable = SKILLS.filter((n) => skillState(s, n.id, m) === 'available' && s.sv >= n.cost).length;

  return (
    <Panel
      title="Het Functiehuis"
      sub={
        <span>
          Beschikbaar: <b>{nl(s.sv)}</b> schaalverhogingen · totaal verdiend {nl(s.svTotal)} (+{nl(s.svTotal * 5)}% productie, blijvend)
        </span>
      }
    >
      <p className="hint">
        Elke reorganisatie levert schaalverhogingen op. Daarmee stel je jezelf aan in het Functiehuis: de functies blijven, ook na de volgende reorganisatie.
        Alles is uiteindelijk te halen; de keuze is welke tak je eerst uitbouwt. {affordable > 0 && <b>Je kunt nu {affordable} functie{affordable === 1 ? '' : 's'} aanstellen.</b>}
      </p>
      {!s.skills.root ? (
        <div className="ft-root">
          <SkillCard n={root} s={s} m={m} />
          <p className="hint">Eerst het aanstellingsbesluit, dan gaan de vier takken open.</p>
        </div>
      ) : (
        <div className="ft-grid">
          {branches.map((b) => (
            <Branch key={b.id} id={b.id} s={s} m={m} />
          ))}
        </div>
      )}
      <div className="row">
        <ConfirmButton className="btn" disabled={ownedCount === 0} onConfirm={actions.respec} confirmText="Ja, herbeoordelen (de ronde begint opnieuw)">
          Herbeoordeling aanvragen (alle punten terug)
        </ConfirmButton>
      </div>
    </Panel>
  );
}
