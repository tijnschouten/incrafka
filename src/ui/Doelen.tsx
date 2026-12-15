import { GENERATORS, GEN_BY_ID } from '../data/generators';
import { fmtMeters, landmarkProgress, pileMeters } from '../data/landmarks';
import { PHASES } from '../data/phases';
import { COSMOS, COSMOS_X, NL_KM2, REORG_MIN, cosmosDone, finaleDone } from '../data/prestige';
import { directReports, nextMilestone, promotionCost, promotionPps, reorgAdvice, yourSpan } from '../engine/formulas';
import { PHASE_RANK, RANKS, phaseOpenedBy } from '../data/hierarchy';
import { fmt, fmtArea, fmtShort } from '../engine/format';
import { FINALE_ID, UPGRADE_BY_ID } from '../data/upgrades';
import { Bar, useS } from './common';


interface Goal {
  key: string;
  title: string;
  reward: string;
  value: number;
  max: number;
  text: string;
  /** Tweede teller (bijv. archief naast paraafjes voor de finale). */
  extra?: { value: number; max: number; text: string };
}

/** Een kort lijstje concrete opdrachten: er is altijd iets dat bijna lukt. */
export function Doelen() {
  const { s, rates } = useS();
  const n = s.settings.notation;
  const m = rates.mods;
  const goals: Goal[] = [];

  // 1. De grote stap: volgende fase (via een functie met mandaat)
  const phaseRank = PHASE_RANK[s.phase + 1];
  if (s.phase < 4 && phaseRank !== undefined && phaseRank > s.rank + 1) {
    const left = phaseRank - s.rank;
    goals.push({
      key: `fase${s.phase}`,
      title: `Word ${RANKS[phaseRank].name}`,
      reward: `Mandaat voor fase ${s.phase + 1}: ${PHASES[s.phase].name}`,
      value: s.rank, max: phaseRank, text: `nog ${left} promoties`,
    });
  } else if (s.phase >= 5 && !s.upgrades[FINALE_ID]) {
    // Het einddoel: altijd bovenaan, met alles wat ervoor nodig is
    if (s.kabinetten === 0) {
      goals.push({
        key: 'kabinet', title: 'Laat het kabinet vallen (kabinetswissel)', reward: 'Verplicht voor Het Ultieme Formulier · tab Loopbaan',
        value: 1, max: 1, text: 'Kan nu',
      });
    } else {
      const c = UPGRADE_BY_ID[FINALE_ID].cost;
      const p = c.paraaf!;
      const a = c.archief!;
      goals.push({
        key: 'finale', title: 'Dien Het Ultieme Formulier in', reward: 'Het einde (tab Innovaties)',
        value: Math.log10(Math.max(1, s.res.paraaf)), max: Math.log10(p), text: `✍️ ${fmt(s.res.paraaf, n)} / ${fmt(p, n)}`,
        extra: { value: s.res.archief, max: a, text: `🗄️ ${fmtArea(s.res.archief, n)} / ${fmtArea(a, n)} besteedbaar` },
      });
    }
  } else if (s.phase >= 5 && finaleDone(s) && cosmosDone(s) < COSMOS.length) {
    // Na het Ultieme Formulier: verder archiveren, tot en met het Multiversum
    const next = COSMOS[cosmosDone(s)];
    goals.push({
      key: 'kosmos', title: `Archiveer ${next.name.split(' (')[0]}`, reward: `Nieuw archiefdepot: archief ×${COSMOS_X} · telt over alle rondes`,
      value: Math.log10(Math.max(1, s.resLife.archief)), max: Math.log10(next.km2), text: `🗄️ ${fmtArea(s.resLife.archief, n)} / ${fmtArea(next.km2, n)}`,
    });
  } else if (s.phase === 4) {
    goals.push({
      key: 'fase4', title: 'Archiveer heel Nederland (41.543 km²)', reward: `Opent fase 5: ${PHASES[4].name}`,
      value: s.resRun.archief, max: NL_KM2, text: `${Math.min(100, (s.resRun.archief / NL_KM2) * 100).toFixed(1)}%`,
    });
  }

  // 2b. Latere reorganisaties: alleen als het echt loont
  if ((s.reorgs > 0 || s.kabinetten > 0) && s.phase < 5) {
    const adv = reorgAdvice(s, rates);
    if (adv.verdict === 'go')
      goals.unshift({
        key: 'reorg-nu', title: 'Reorganiseren loont nu', reward: `+${adv.gain} schaalverhogingen · bonus +${Math.round(adv.pct)}% · tab Loopbaan`,
        value: 1, max: 1, text: 'Klaar om door te voeren',
      });
  }

  // 2. Eerste reorganisatie
  if (s.reorgs === 0 && s.kabinetten === 0 && s.phase >= 2) {
    goals.push({
      key: 'reorg', title: `Verzamel ${fmt(REORG_MIN, n)} paraafjes voor een reorganisatie`, reward: 'Schaalverhogingen: blijvende bonus + het Functiehuis',
      value: s.resRun.paraaf, max: REORG_MIN, text: `${fmt(s.resRun.paraaf, n)} / ${fmt(REORG_MIN, n)}`,
    });
  }

  // 3. Doorgroeien: vooral belangrijk als je vol zit
  const pc = promotionCost(s, m);
  const need = promotionPps(s, m) ?? 0;
  const nextRank = RANKS[s.rank + 1];
  if (pc !== null && nextRank) {
    const unlocks = nextRank.unlocks.map((id) => GEN_BY_ID[id]?.name).filter(Boolean);
    const full = directReports(s, m) >= yourSpan(s, m);
    const goal: Goal = {
      key: `rank${s.rank}`, title: `Groei door tot ${nextRank.name}`,
      reward: phaseOpenedBy(s.rank + 1)
        ? `Mandaat voor fase ${phaseOpenedBy(s.rank + 1)}: ${PHASES[phaseOpenedBy(s.rank + 1)! - 1].name}`
        : unlocks.length ? `Je mag ${unlocks.join(' en ')} aannemen` : `+${nextRank.span ?? 0} directe rapportages`,
      value: rates.basePps, max: need, text: `📈 ${fmtShort(rates.basePps, n)} / ${fmtShort(need, n)} per s`,
      extra: { value: s.res.paraaf, max: pc, text: `✍️ ${fmtShort(s.res.paraaf, n)} / ${fmtShort(pc, n)}` },
    };
    if (full || phaseOpenedBy(s.rank + 1)) goals.unshift(goal);
    else goals.push(goal);
  }

  // 4. Dichtstbijzijnde mijlpaal
  let ms: { name: string; owned: number; nm: number; id: string } | null = null;
  for (const g of GENERATORS) {
    const o = s.gens[g.id] ?? 0;
    const nm = nextMilestone(o);
    if (o > 0 && nm && (!ms || o / nm > ms.owned / ms.nm)) ms = { name: g.plural, owned: o, nm, id: g.id };
  }
  if (ms) {
    goals.push({
      key: `ms-${ms.id}-${ms.nm}`, title: `Neem ${ms.nm} ${ms.name} in dienst`, reward: `Mijlpaal: hun productie ×${String(m.milestone).replace(".", ",")}`,
      value: ms.owned, max: ms.nm, text: `${ms.owned} / ${ms.nm}`,
    });
  }

  // 5. Papierstapel
  const mtr = pileMeters(s.resLife.paraaf);
  const { reached, next } = landmarkProgress(mtr);
  if (next) {
    const lo = reached?.meters ?? 1e-4;
    goals.push({
      key: `pile-${next.id}`, title: `Stapel je papier tot ${next.name} ${next.icon}`, reward: 'Jubileum: +2% productie',
      value: Math.log10(Math.max(mtr, 1e-4) / lo), max: Math.log10(next.meters / lo), text: `${fmtMeters(mtr)} / ${fmtMeters(next.meters)}`,
    });
  }

  // Het einddoel staat altijd vooraan
  goals.sort((a, b) => Number(b.key === 'finale' || b.key === 'kabinet') - Number(a.key === 'finale' || a.key === 'kabinet'));
  if (!goals.length) return null;
  return (
    <section className="doelen" aria-label="Doelen">
      <h3 className="doelen-label">🎯 Doelen</h3>
      {goals.slice(0, 3).map((g) => (
        <div key={g.key} className="doel">
          <div className="doel-check" aria-hidden />
          <div className="doel-title">{g.title}</div>
          <div className="doel-reward">🎁 {g.reward}</div>
          <Bar value={g.value} max={g.max} label={g.text} />
          {g.extra && <Bar value={g.extra.value} max={g.extra.max} label={g.extra.text} />}
        </div>
      ))}
    </section>
  );
}
