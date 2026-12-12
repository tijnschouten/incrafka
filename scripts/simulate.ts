/**
 * Headless balans-simulatie: een redelijk slimme speler die klikt, koopt, reorganiseert en formeert.
 * Gebruik: npm run simulate [-- --clicks 4 --minutes 150 --verbose]
 */
import { writeFileSync } from 'node:fs';
import { GENERATORS } from '../src/data/generators';
import { createBot } from '../src/engine/bot';
import { computeRates } from '../src/engine/formulas';
import { fmt, fmtTime } from '../src/engine/format';
import { serialize } from '../src/engine/save';
import { initialState } from '../src/engine/state';

const arg = (name: string, def: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? Number(process.argv[i + 1]) : def;
};
const CLICKS = arg('clicks', 4);
const MAIL = arg('mail', 0.6);
const MINUTES = arg('minutes', 150);
const VERBOSE = process.argv.includes('--verbose');
const DT = 0.5;
const DUMP = arg('dump', 0); // minuten: schrijf daarna een save naar --out en stop
const outIdx = process.argv.indexOf('--out');
const OUT = outIdx > 0 ? process.argv[outIdx + 1] : 'save.json';

let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

const s = initialState();
const log = (t: number, msg: string) => console.log(`[${fmtTime(t).padStart(8)}] ${msg}`);

const bot = createBot({
  clicks: CLICKS,
  mail: MAIL,
  rand,
  log: (msg, st) => {
    const extra = msg.startsWith('Fase') || msg.startsWith('Reorg') ? ` (run ${fmtTime(bot.t - bot.runStart)}, ${fmt(st.resRun.paraaf)} paraafjes)` : '';
    log(bot.t, msg + extra);
    if (VERBOSE && msg.startsWith('Fase')) {
      const r = computeRates(st);
      log(bot.t, `   ${GENERATORS.filter((g) => st.gens[g.id]).map((g) => `${g.id}:${st.gens[g.id]}×${fmt(r.genMult[g.id])}`).join(' ')}`);
    }
  },
});

let lastReport = 0;
while (bot.t < MINUTES * 60 && !s.ended) {
  if (DUMP && bot.t >= DUMP * 60) {
    s.settings.introSeen = true;
    writeFileSync(OUT, serialize(s));
    log(bot.t, `Save geschreven naar ${OUT}`);
    break;
  }
  bot.step(s, DT);
  const t = bot.t;
  if (t - lastReport >= 300) {
    lastReport = t;
    const r = computeRates(s);
    log(t, `  p=${fmt(s.res.paraaf)} pps=${fmt(r.pps.paraaf)} ovl=${fmt(s.res.overleg)} kb=${fmt(s.res.kamerbrief)} arch=${fmt(s.resRun.archief)}km² dep=${r.dep}% sv=${s.sv}/${s.svTotal} upg=${Object.keys(s.upgrades).length} fl=${s.floors} mail=${s.inbox.items.length} ach=${Object.keys(s.achievements).length}`);
  }
}
log(bot.t, `Einde simulatie. Fase ${s.phase}, reorgs ${s.reorgs}, kabinetten ${s.kabinetten}, ended=${s.ended}`);
