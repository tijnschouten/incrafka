import { useState } from 'react';
import { BRANCHES, SKILLS, SKILL_BY_ID, TREE_W } from '../data/skilltree';
import { skillState } from '../engine/actions';
import { actions } from '../store';
import { ConfirmButton, Panel, useS } from './common';

const W = 124;
const H = 60;

/** Breekt een naam af over maximaal twee regels. */
function wrap(name: string, max = 18): string[] {
  if (name.length <= max || (!name.includes(' ') && name.length <= max + 3)) return [name];
  const words = name.split(' ');
  let a = '';
  let i = 0;
  while (i < words.length && (a + ' ' + words[i]).trim().length <= max) a = (a + ' ' + words[i++]).trim();
  let b = words.slice(i).join(' ');
  if (b.length > max) b = `${b.slice(0, max - 1)}…`;
  return a ? [a, b] : [name.slice(0, max - 1) + '…'];
}

export function SkillTree() {
  const { s, rates } = useS();
  const [hover, setHover] = useState<string | null>(null);
  const m = rates.mods;
  const nodes = SKILLS.filter((n) => skillState(s, n.id, m) !== 'hidden');
  const color = (b: string) => BRANCHES.find((x) => x.id === b)?.color ?? '#555';
  const maxY = Math.max(...nodes.map((n) => n.y)) + H + 20;
  const info = hover ? SKILL_BY_ID[hover] : null;
  const ownedCount = Object.keys(s.skills).length;

  return (
    <Panel
      title="Het Functiehuis"
      sub={
        <span>
          Beschikbaar: <b>{s.sv.toLocaleString('nl-NL')}</b> schaalverhogingen · totaal verdiend {s.svTotal.toLocaleString('nl-NL')} (+{(s.svTotal * 5).toLocaleString('nl-NL')}% productie)
        </span>
      }
    >
      <p className="hint">
        Klik op een functie om door te groeien. Gestippelde paren sluiten elkaar uit: je kunt maar één kant op. Organogram uiteraard
        onder voorbehoud.
      </p>
      <div className="tree-wrap">
        <svg viewBox={`0 0 ${TREE_W} ${maxY}`} className="tree" role="img" aria-label="Organogram van het Functiehuis">
          {nodes.flatMap((n) =>
            n.requires.flatMap((r) =>
              r.split('|').map((rid) => {
                const p = SKILL_BY_ID[rid];
                if (!p || !nodes.includes(p)) return null;
                const active = !!s.skills[rid] && !!s.skills[n.id];
                const midY = (p.y + H / 2 + n.y - H / 2) / 2;
                return (
                  <path
                    key={`${rid}-${n.id}`}
                    d={`M${p.x},${p.y + H / 2} V${midY} H${n.x} V${n.y - H / 2}`}
                    className={`edge ${active ? 'active' : ''}`}
                    style={{ stroke: active ? color(n.branch) : undefined }}
                  />
                );
              }),
            ),
          )}
          {nodes
            .filter((n) => n.excludes && n.id < n.excludes[0])
            .map((n) => {
              const o = SKILL_BY_ID[n.excludes![0]];
              return <line key={`x-${n.id}`} x1={n.x + W / 2} y1={n.y} x2={o.x - W / 2} y2={o.y} className="exclusive" />;
            })}
          {nodes.map((n) => {
            const st = skillState(s, n.id, m);
            const canBuy = st === 'available' && s.sv >= n.cost;
            return (
              <g
                key={n.id}
                transform={`translate(${n.x - W / 2},${n.y - H / 2})`}
                className={`node ${st} ${canBuy ? 'buyable' : ''}`}
                onMouseEnter={() => setHover(n.id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => canBuy && actions.buySkill(n.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && canBuy && actions.buySkill(n.id)}
              >
                <rect width={W} height={H} rx={4} style={{ stroke: color(n.branch) }} />
                <rect width={6} height={H} style={{ fill: color(n.branch) }} />
                <text x={W / 2 + 3} y={wrap(n.name).length > 1 ? 18 : 25} className="node-name">
                  {wrap(n.name).map((line, i) => (
                    <tspan key={i} x={W / 2 + 3} dy={i === 0 ? 0 : 14}>
                      {line}
                    </tspan>
                  ))}
                </text>
                <text x={W / 2 + 3} y={51} className="node-cost">
                  {st === 'owned' ? '✓ aangesteld' : st === 'excluded' ? '✗ andere keuze gemaakt' : `${n.cost} SV`}
                </text>
              </g>
            );
          })}
          {BRANCHES.filter((b) => b.id !== 'root' && nodes.some((n) => n.branch === b.id)).map((b) => {
            const first = nodes.find((n) => n.branch === b.id)!;
            return (
              <text key={b.id} x={first.x} y={first.y - H / 2 - 8} className="branch-label" style={{ fill: b.color }}>
                {b.name}
              </text>
            );
          })}
        </svg>
        <div className="tree-info">
          {info ? (
            <>
              <b>{info.name}</b>
              <div>{info.desc}</div>
              <div className="node-cost-line">Kosten: {info.cost} schaalverhogingen</div>
              {info.excludes && <div className="warn">Sluit uit: {info.excludes.map((x) => SKILL_BY_ID[x].name).join(', ')}</div>}
            </>
          ) : (
            <span className="hint">Beweeg over een functie voor de functiebeschrijving.</span>
          )}
        </div>
      </div>
      <div className="row">
        <ConfirmButton className="btn" disabled={ownedCount === 0} onConfirm={actions.respec} confirmText="Ja, herbeoordelen (de run begint opnieuw)">
          Herbeoordeling aanvragen (alle punten terug)
        </ConfirmButton>
      </div>
    </Panel>
  );
}
