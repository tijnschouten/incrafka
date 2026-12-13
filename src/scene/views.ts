// De vijf "camera's" van de scène. Alles wordt elk frame opnieuw getekend op basis van de spelstate.
import { GEN_BY_ID, GENERATORS } from '../data/generators';
import { AREAS } from '../data/phases';
import { MEDIA, mediaLevel, BACKLOG_FREE } from '../data/inbox';
import { landmarkProgress, pileMeters } from '../data/landmarks';
import { deskCapacity, type Rates } from '../engine/formulas';
import type { GameState } from '../engine/types';
import { bubble, desk, emoji, envelope, hash, label, lerp, paperSheet, person, rrect, type G } from './draw';

export const VIEWS = [
  { id: 'kantoor', name: 'Kantoor', icon: '🏢', phase: 1 },
  { id: 'vergaderzaal', name: 'Vergaderzaal', icon: '👥', phase: 2 },
  { id: 'gebouw', name: 'Het Ministerie', icon: '🏛️', phase: 3 },
  { id: 'delta', name: 'Archiefdelta', icon: '🌊', phase: 4 },
  { id: 'kosmos', name: 'Kosmos', icon: '🌌', phase: 5 },
] as const;

const SHIRT: Record<string, string> = {
  stagiair: '#8ec5e8', junior: '#6fbf73', nietmachine: '#9e9e9e', senior: '#2f4b7c', teamleider: '#7b2d3b',
  afdeling: '#4a6b8a', directie: '#2b2b2b', dg: '#3d2b56', uitvoering: '#c07a12', agentschap: '#1b1b1b', loket: '#5a7d9a',
  terugwerkend: '#6b4f2e', kwartiermaker: '#d0603a', werkgroep: '#e39a5c', stuurgroep: '#3f6e8c', klankbord: '#9b6bb3',
  vooroverleg: '#5f9e8f', programmadirectie: '#8c3f3f', idc: '#46505e',
};
const TIE = new Set(['teamleider', 'directie', 'dg', 'agentschap', 'stuurgroep', 'idc', 'programmadirectie']);

const PHRASES = [
  'Goed punt!', 'Even afstemmen…', 'Laten we dit offline nemen', 'Wie notuleert?', 'Kunnen we terug naar slide 3?',
  'Je staat op mute', 'Akkoord, onder voorbehoud', 'Parkeren!', 'Vervolgoverleg?', 'Ik wil even reflecteren', 'Helder.',
  'Wat is de stip op de horizon?', 'Dat is meer een procesvraag', 'Integraal bekeken…', 'Sluit dit aan bij het kader?',
  'Ik hoor wat je zegt', 'Mag ik even inbreken?', 'Laten we dit meenemen', 'Ter informatie:', 'Voor de notulen:',
];

// ── Wereldstate (alleen visueel) ─────────────────────────────────────
interface Flyer {
  x0: number; y0: number; x1: number; y1: number; t: number; dur: number; arc: number; kind: 'paper' | 'envelope' | 'note' | 'ordner' | 'rocket'; rot: number;
}
interface Walker { gen: string; x: number; tx: number; y: number; seed: number; t: number }
interface Bubble { x: number; y: number; text: string; age: number; life: number }

export class World {
  t = 0;
  flyers: Flyer[] = [];
  walkers: Walker[] = [];
  bubbles: Bubble[] = [];
  stampAt = -10;
  floorAt = -10;
  emitAcc = 0;
  talkAcc = 0;
  envAcc = 0;
  seed = 1;

  fly(f: Omit<Flyer, 't' | 'rot'>) {
    if (this.flyers.length > 160) return;
    this.flyers.push({ ...f, t: 0, rot: (Math.random() - 0.5) * 0.6 });
  }

  hire(gen: string, n: number) {
    if (!GEN_BY_ID[gen] || GEN_BY_ID[gen].fte <= 0) return;
    for (let i = 0; i < Math.min(n, 3); i++) {
      if (this.walkers.length >= 6) return;
      this.walkers.push({ gen, x: -20 - i * 22, tx: 0, y: 0, seed: this.seed++, t: 0 });
    }
  }

  step(dt: number) {
    this.t += dt;
    for (const f of this.flyers) f.t += dt;
    this.flyers = this.flyers.filter((f) => f.t < f.dur);
    for (const b of this.bubbles) b.age += dt;
    this.bubbles = this.bubbles.filter((b) => b.age < b.life);
    for (const w of this.walkers) w.t += dt;
    this.walkers = this.walkers.filter((w) => w.t < 3.2);
  }

  drawFlyers(g: G, kinds?: Flyer['kind'][]) {
    for (const f of this.flyers) {
      if (kinds && !kinds.includes(f.kind)) continue;
      const p = f.t / f.dur;
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const x = lerp(f.x0, f.x1, e);
      const y = lerp(f.y0, f.y1, e) - Math.sin(p * Math.PI) * f.arc;
      if (f.kind === 'paper' || f.kind === 'note') paperSheet(g, x, y, f.kind === 'note' ? 0.7 : 0.85, f.rot + p * 3);
      else if (f.kind === 'envelope') envelope(g, x, y, 0.9);
      else if (f.kind === 'ordner') ordner(g, x, y, 0.8, Math.floor(f.rot * 10 + 5));
      else emoji(g, x, y, '🚀', 16);
    }
  }
}

function ordner(g: G, x: number, y: number, s: number, c: number) {
  const cols = ['#b3261e', '#1d4f7c', '#2e7d4f', '#c07a12', '#6b3d8a', '#46505e'];
  g.fillStyle = cols[Math.abs(c) % cols.length];
  g.fillRect(x - 3 * s, y - 8 * s, 6 * s, 16 * s);
  g.fillStyle = '#fff';
  g.fillRect(x - 2 * s, y - 5 * s, 4 * s, 3 * s);
}

// Hulp: het aantal eenheden per type, verdeeld over een beperkt aantal zichtbare plekken.
function allocate(s: GameState, ids: string[], slots: number): { id: string; n: number }[] {
  const items = ids.map((id) => ({ id, n: s.gens[id] ?? 0 })).filter((x) => x.n > 0);
  const total = items.reduce((a, x) => a + x.n, 0);
  if (total <= slots) return items;
  // Iedereen minstens 1 plek, de rest naar verhouding
  const out = items.map((x) => ({ id: x.id, n: 1 }));
  let left = slots - out.length;
  const rest = items.map((x, i) => ({ i, w: (x.n - 1) / (total - items.length || 1) }));
  for (const r of rest) {
    const extra = Math.min(items[r.i].n - 1, Math.floor(r.w * left));
    out[r.i].n += extra;
  }
  left = slots - out.reduce((a, x) => a + x.n, 0);
  for (let i = 0; left > 0 && i < out.length; i++, left--) if (out[i].n < items[i].n) out[i].n++;
  return out;
}

export interface Ctx {
  g: G;
  W: number;
  H: number;
  s: GameState;
  r: Rates;
  w: World;
  dt: number;
}

// ── 1. Kantoor ───────────────────────────────────────────────────────
const OFFICE_GENS = GENERATORS.filter((g) => g.produces === 'paraaf' && g.fte > 0).map((g) => g.id).concat(['kwartiermaker']);

/** De papierstapel (log-schaal tussen twee landmarks). Retourneert de hoogte in px. */
function drawPile(c: Ctx, x: number, base: number, max: number): number {
  const { g, s, w } = c;
  const m = pileMeters(s.resLife.paraaf);
  const { reached, next } = landmarkProgress(m);
  const lo = reached?.meters ?? 0.0001;
  const hi = next?.meters ?? lo * 10;
  const f = Math.max(0, Math.min(1, Math.log(Math.max(m, 0.0001) / lo) / Math.log(hi / lo)));
  const pileH = 8 + f * (max - 30);
  if (next) {
    emoji(g, x, base - max + 4, next.icon, 26, 0.35);
    g.setLineDash([3, 3]);
    g.strokeStyle = 'rgba(31,42,58,0.3)';
    g.beginPath();
    g.moveTo(x - 30, base - max + 22);
    g.lineTo(x + 30, base - max + 22);
    g.stroke();
    g.setLineDash([]);
  }
  const sheets = Math.floor(pileH / 2.2);
  for (let i = 0; i < sheets; i++) {
    const sway = Math.sin(i * 0.35 + w.t * 0.8) * (i / sheets) * 3;
    g.fillStyle = i % 3 === 0 ? '#f1ead8' : '#fffdf5';
    g.fillRect(x - 22 + sway + (hash(i) - 0.5) * 3, base - i * 2.2 - 2.2, 44, 2.2);
  }
  g.strokeStyle = 'rgba(0,0,0,0.12)';
  g.strokeRect(x - 23, base - pileH, 46, pileH);
  return pileH;
}

/** Welk type medewerker zit aan bureau d (globaal, van onder naar boven gevuld)? */
function deskOwner(s: GameState): (d: number) => string | null {
  const ranges: { id: string; end: number }[] = [];
  let acc = 0;
  for (const g of GENERATORS) {
    const n = (s.gens[g.id] ?? 0) * g.fte;
    if (n <= 0) continue;
    acc += n;
    ranges.push({ id: g.id, end: acc });
  }
  return (d) => {
    if (d >= acc) return null;
    for (const r of ranges) if (d < r.end) return r.id;
    return null;
  };
}

/** Kantoor vanaf twee verdiepingen: een doorsnede van het gebouw, elke verdieping zichtbaar. */
function drawDoorsnede(c: Ctx) {
  const { g, W, H, s, r, w } = c;
  // lucht
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#a9d3ef');
  sky.addColorStop(1, '#e8f3fa');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const ground = H - 10;
  g.fillStyle = '#7da35c';
  g.fillRect(0, ground, W, 10);

  const bx = 16;
  const bw = W - 190;
  const cap = deskCapacity(s);
  const used = OFFICE_GENS.length ? Math.min(cap, GENERATORS.reduce((a, x) => a + (s.gens[x.id] ?? 0) * x.fte, 0)) : 0;
  const floors = s.floors;
  const dpf = cap / floors; // bureaus per verdieping
  const V = Math.min(floors, 5);
  const top = 30;
  const fh = (ground - top) / V;
  const sc = Math.max(0.38, Math.min(0.85, fh / 62));
  const fit = Math.max(3, Math.floor((bw - 60) / (40 * sc)));
  const perIcon = Math.max(1, Math.ceil(dpf / fit)); // één getekend bureau = zoveel echte
  const owner = deskOwner(s);
  // welke verdiepingen tonen: begane grond + de bovenste V-1
  const shown: number[] = [0];
  for (let f = floors - V + 1; f < floors; f++) if (f > 0) shown.push(f);
  const sinceFloor = w.t - w.floorAt;
  const occupied: { x: number; y: number; s: number }[] = [];

  // dak
  const roofY = ground - V * fh;
  g.fillStyle = '#8a8070';
  g.fillRect(bx - 6, roofY - 8, bw + 12, 8);
  label(g, bx + bw / 2, roofY - 18, `🏢 ${floors} verdiepingen · ${cap.toLocaleString('nl-NL')} bureaus · ${Math.round((used / Math.max(1, cap)) * 100)}% bezet`, { size: 11, align: 'center', bg: 'rgba(255,255,255,0.9)' });

  shown.forEach((f, vi) => {
    let y = ground - (vi + 1) * fh;
    const isNew = f === floors - 1 && sinceFloor < 1.2;
    g.save();
    if (isNew) {
      const p = Math.min(1, sinceFloor / 1.2);
      const e = 1 - Math.pow(1 - p, 3);
      y -= (1 - e) * fh * 1.5;
      g.globalAlpha = 0.3 + 0.7 * e;
    }
    // vloer + wand
    g.fillStyle = f % 2 ? '#efe7d4' : '#e9e0ca';
    g.fillRect(bx, y, bw, fh);
    g.fillStyle = '#b9ab8c';
    g.fillRect(bx, y + fh - 4, bw, 4);
    g.fillStyle = '#9c8f75';
    g.fillRect(bx, y, 3, fh);
    g.fillRect(bx + bw - 3, y, 3, fh);
    // raampjes
    for (let k = 0; k < 4; k++) {
      g.fillStyle = 'rgba(159,208,240,0.55)';
      g.fillRect(bx + 50 + k * ((bw - 80) / 4), y + 4, 26 * sc + 8, Math.max(4, fh * 0.22));
    }
    label(g, bx + 8, y + 10, f === 0 ? 'BG' : `V${f}`, { size: 9, color: '#6b5a3a' });
    // bureaus
    const onFloor = Math.min(fit, Math.ceil(dpf / perIcon));
    const gap = (bw - 50) / Math.max(1, onFloor);
    const deskY = y + fh - 4 - 19 * sc;
    for (let j = 0; j < onFloor; j++) {
      const x = bx + 36 + gap * (j + 0.5);
      const d = Math.floor(f * dpf + j * perIcon);
      const who = d < used ? owner(d) : null;
      if (who) {
        const seed = hash(d * 3.7 + f) * 1000;
        person(g, x, deskY - 10 * sc, { shirt: SHIRT[who] ?? '#777', seed, scale: sc, tie: TIE.has(who), bob: Math.sin(w.t * (6 + hash(d) * 4) + d) * 0.8 });
        occupied.push({ x, y: deskY, s: sc });
      }
      desk(g, x, deskY + 6 * sc, sc, who ? 2 : 0);
    }
    if (perIcon > 1) label(g, bx + bw - 8, y + 10, `elk bureau = ${perIcon.toLocaleString('nl-NL')}`, { size: 8, align: 'right', color: '#6b5a3a', bold: false });
    if (isNew) label(g, bx + bw / 2, y + fh / 2, 'Nieuwe verdieping!', { size: 13, align: 'center', bg: '#f0cf6a' });
    g.restore();
  });
  // verborgen verdiepingen (na de vloeren tekenen, anders valt het label eronder)
  if (floors > V) label(g, bx + bw / 2, ground - fh, `⋮ ${floors - V} verdiepingen ertussen ⋮`, { size: 9, align: 'center', bg: 'rgba(255,255,255,0.95)', bold: false });

  // bouwkraan
  if (sinceFloor < 6) {
    const kx = bx + bw - 30;
    g.strokeStyle = '#e0a526';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(kx, roofY - 8);
    g.lineTo(kx, Math.max(4, roofY - 50));
    g.lineTo(kx - 80, Math.max(4, roofY - 50));
    g.stroke();
  }

  // jij + postbak, buiten op de stoep naast de ingang
  const meX = W - 140;
  const meY = ground - 44;
  const since = w.t - w.stampAt;
  const arm = since < 0.25 ? Math.max(0, 1 - since / 0.12) : 0.15;
  person(g, meX, meY, { shirt: '#1d4f7c', seed: 4242, scale: 1, tie: true, armUp: arm, ...s.settings.avatar });
  desk(g, meX, meY + 12, 1, 3);
  label(g, meX, ground - 2, 'jij (het loket)', { size: 9, align: 'center', color: '#3b2f1e', bold: false });
  const n = s.inbox.items.length;
  for (let i = 0; i < Math.min(n, 20); i++) envelope(g, meX - 34, meY + 18 - i * 2.6, 0.8, n > BACKLOG_FREE ? '#f6d2cc' : '#f3e6c4');
  if (n) label(g, meX - 34, meY - 46, `📥 ${n}`, { size: 10, align: 'center', bg: n > BACKLOG_FREE ? '#f6d2cc' : 'rgba(255,255,255,0.8)' });

  // stapel
  const px = W - 48;
  const pileH = drawPile(c, px, ground, ground - 40);

  // papier vliegt naar de stapel
  const rate = Math.min(16, occupied.length ? 0.8 + Math.log10(1 + r.pps.paraaf) * 1.1 : 0);
  w.emitAcc += rate * c.dt;
  while (w.emitAcc >= 1 && occupied.length) {
    w.emitAcc -= 1;
    const d = occupied[Math.floor(Math.random() * occupied.length)];
    w.fly({ x0: d.x + 8 * d.s, y0: d.y, x1: px + (Math.random() - 0.5) * 16, y1: ground - pileH - 4, dur: 1 + Math.random() * 0.5, arc: 30 + Math.random() * 30, kind: 'paper' });
  }
  if (w.emitAcc > 1) w.emitAcc = 0;

  // nieuwe collega's lopen over de begane grond naar binnen
  for (const wk of w.walkers) {
    const p = Math.min(1, wk.t / 2.6);
    const x = lerp(W - 200, bx + 60 + hash(wk.seed) * (bw - 120), p);
    const y = ground - fh * 0.55 + Math.abs(Math.sin(wk.t * 12)) * -2;
    g.save();
    g.globalAlpha = wk.t > 2.6 ? Math.max(0, 1 - (wk.t - 2.6) / 0.6) : 1;
    person(g, x, y, { shirt: SHIRT[wk.gen] ?? '#777', seed: wk.seed * 31, scale: sc, tie: TIE.has(wk.gen) });
    label(g, x, y - 22 * sc - 6, 'Nieuw!', { size: 9, align: 'center', bg: '#f0cf6a' });
    g.restore();
  }
  w.drawFlyers(g, ['paper']);
}

export function pileGeom(W: number, H: number) {
  return { x: W - 70, base: H - 18, max: H - 70 };
}

export function drawKantoor(c: Ctx) {
  if (c.s.floors >= 2) return drawDoorsnede(c);
  const { g, W, H, s, r, w } = c;
  const wallH = H * 0.5;
  // muur & vloer
  g.fillStyle = '#ece4cf';
  g.fillRect(0, 0, W, wallH);
  g.fillStyle = '#d8cdb2';
  g.fillRect(0, wallH - 6, W, 6);
  const fg = g.createLinearGradient(0, wallH, 0, H);
  fg.addColorStop(0, '#b9ab8c');
  fg.addColorStop(1, '#9f906f');
  g.fillStyle = fg;
  g.fillRect(0, wallH, W, H - wallH);
  g.strokeStyle = 'rgba(0,0,0,0.06)';
  for (let x = -H; x < W; x += 40) {
    g.beginPath();
    g.moveTo(x, H);
    g.lineTo(x + (H - wallH) * 0.6, wallH);
    g.stroke();
  }
  // ramen
  for (let i = 0; i < 3; i++) {
    const wx = 110 + i * ((W - 330) / 3);
    const sky = g.createLinearGradient(0, 18, 0, 80);
    sky.addColorStop(0, '#9fd0f0');
    sky.addColorStop(1, '#d8eefa');
    g.fillStyle = '#cfc4a8';
    g.fillRect(wx - 4, 14, 86, 72);
    g.fillStyle = sky;
    g.fillRect(wx, 18, 78, 64);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    const cx = wx + ((w.t * 4 + i * 30) % 100) - 10;
    g.beginPath();
    g.arc(cx, 40, 8, 0, Math.PI * 2);
    g.arc(cx + 9, 37, 10, 0, Math.PI * 2);
    g.arc(cx + 19, 41, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#cfc4a8';
    g.fillRect(wx + 37, 18, 4, 64);
  }
  // klok (echte tijd)
  const now = new Date();
  const kx = W - 190;
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(kx, 40, 16, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#1f2a3a';
  g.lineWidth = 2;
  g.stroke();
  const hand = (len: number, a: number, wdt: number) => {
    g.lineWidth = wdt;
    g.beginPath();
    g.moveTo(kx, 40);
    g.lineTo(kx + Math.sin(a) * len, 40 - Math.cos(a) * len);
    g.stroke();
  };
  hand(8, ((now.getHours() % 12) + now.getMinutes() / 60) * (Math.PI / 6), 2);
  hand(12, now.getMinutes() * (Math.PI / 30), 1.5);
  // poster
  g.fillStyle = '#1d4f7c';
  g.fillRect(W - 250, 66, 36, 46);
  label(g, W - 232, 82, 'AenW', { size: 9, color: '#fff', align: 'center' });
  label(g, W - 232, 98, 'samen', { size: 7, color: '#f0cf6a', align: 'center', bold: false });
  label(g, W - 232, 106, 'wachten', { size: 7, color: '#f0cf6a', align: 'center', bold: false });

  // deur
  g.fillStyle = '#8a6a48';
  g.fillRect(14, wallH - 92, 46, 92);
  g.fillStyle = '#c9a45c';
  g.beginPath();
  g.arc(52, wallH - 46, 3, 0, Math.PI * 2);
  g.fill();
  label(g, 37, wallH - 100, 'ingang', { size: 9, align: 'center', color: '#6b5a3a', bold: false });

  // postvak bij de deur
  const n = s.inbox.items.length;
  const lvl = MEDIA[mediaLevel(s)];
  const trayX = 72;
  const trayY = wallH + 22;
  g.fillStyle = '#6d5236';
  g.fillRect(trayX - 4, trayY, 40, 44);
  for (let i = 0; i < Math.min(n, 30); i++) envelope(g, trayX + 16 + (hash(i) - 0.5) * 6, trayY - 2 - i * 3, 1, n > BACKLOG_FREE ? '#f6d2cc' : '#f3e6c4');
  label(g, trayX + 16, trayY + 54, `${lvl.icon} ${n}`, { size: 11, align: 'center', bg: n > BACKLOG_FREE ? '#f6d2cc' : 'rgba(255,255,255,0.7)', color: n > BACKLOG_FREE ? '#b3261e' : '#1f2a3a' });

  // bureaus in rijen
  const left = 130;
  const right = W - 230;
  const rows = [
    { y: wallH + 10, s: 0.62 },
    { y: wallH + 52, s: 0.78 },
    { y: wallH + 98, s: 0.95 },
  ];
  const slotsPerRow = rows.map((row) => Math.max(2, Math.floor((right - left) / (56 * row.s))));
  const totalSlots = slotsPerRow.reduce((a, b) => a + b, 0);
  const cap = deskCapacity(s);
  const shownDesks = Math.min(totalSlots, cap);
  const alloc = allocate(s, OFFICE_GENS, shownDesks);
  // Vul van voor naar achter; teken van achter naar voor.
  const rowCount = [0, 0, 0];
  let restDesks = shownDesks;
  for (let ri = 2; ri >= 0; ri--) {
    rowCount[ri] = Math.min(slotsPerRow[ri], restDesks);
    restDesks -= rowCount[ri];
  }
  const seats: { id: string; k: number }[] = [];
  for (const a of alloc) for (let k = 0; k < a.n; k++) seats.push({ id: a.id, k });
  const deskPositions: { x: number; y: number; s: number }[] = [];
  let si = 0;
  rows.forEach((row, ri) => {
    const cols = rowCount[ri];
    const gap = (right - left) / slotsPerRow[ri];
    for (let ci = 0; ci < cols; ci++) {
      const x = left + gap * (ci + 0.5);
      const order = rowCount.slice(ri + 1).reduce((a, b) => a + b, 0) + ci;
      si++;
      const seat = seats[order];
      if (seat) {
        deskPositions.push({ x, y: row.y, s: row.s });
        const seed = hash(si * 13.1) * 1000;
        const typing = Math.sin(w.t * (6 + hash(si) * 4) + si) * 0.8;
        person(g, x, row.y - 10 * row.s, { shirt: SHIRT[seat.id] ?? '#777', seed, scale: row.s, tie: TIE.has(seat.id), bob: typing, glasses: hash(si + 2) > 0.7 });
      }
      desk(g, x, row.y + 10 * row.s, row.s, seat ? 1 + Math.floor(hash(si) * 4) : 0);
    }
  });
  const totalUnits = OFFICE_GENS.reduce((a, id) => a + (s.gens[id] ?? 0), 0);
  label(g, left, wallH - 12, `🪑 ${cap.toLocaleString('nl-NL')} bureaus · ${s.floors} verdieping${s.floors === 1 ? '' : 'en'}`, { size: 10, bg: 'rgba(255,255,255,0.75)' });
  if (totalUnits > seats.length) label(g, right - 4, wallH + 2, `+${(totalUnits - seats.length).toLocaleString('nl-NL')} collega's buiten beeld`, { size: 10, align: 'right', bg: 'rgba(255,255,255,0.75)' });
  if (totalUnits === 0) label(g, (left + right) / 2, wallH + 60, 'Nog niemand in dienst. Neem een stagiair aan!', { size: 13, align: 'center', bg: 'rgba(255,255,255,0.85)' });

  // jij, vooraan
  const meX = W - 165;
  const meY = H - 52;
  const since = w.t - w.stampAt;
  const arm = since < 0.25 ? Math.max(0, 1 - since / 0.12) : 0.15;
  person(g, meX, meY, { shirt: '#1d4f7c', seed: 4242, scale: 1.15, tie: true, armUp: arm, ...s.settings.avatar });
  desk(g, meX, meY + 14, 1.15, 3);
  g.fillStyle = '#fffdf5';
  g.fillRect(meX + 6, meY + 9, 16, 5);
  if (since < 0.4) {
    g.save();
    g.globalAlpha = 1 - since / 0.4;
    g.strokeStyle = '#b3261e';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(meX + 22, meY + 10, 6 + since * 40, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
  label(g, meX, H - 8, 'jij', { size: 10, align: 'center', color: '#3b2f1e' });
  // Kanttekening-AI
  if (r.mods.autoClick > 0) {
    const rx = meX - 46;
    const ry = meY + 2 + Math.sin(w.t * 10) * 2;
    g.fillStyle = '#b8c4d4';
    rrect(g, rx - 9, ry - 8, 18, 16, 4);
    g.fill();
    g.fillStyle = '#3d7a4a';
    g.fillRect(rx - 5, ry - 3, 3, 3);
    g.fillRect(rx + 2, ry - 3, 3, 3);
    g.strokeStyle = '#7a8899';
    g.beginPath();
    g.moveTo(rx, ry - 8);
    g.lineTo(rx, ry - 14);
    g.stroke();
    g.fillStyle = Math.sin(w.t * 8) > 0 ? '#e85d4f' : '#7a8899';
    g.beginPath();
    g.arc(rx, ry - 15, 2, 0, Math.PI * 2);
    g.fill();
    label(g, rx, ry + 16, 'Kanttekening-AI', { size: 8, align: 'center', color: '#3b2f1e', bold: false });
  }

  const pg = pileGeom(W, H);
  const pileH = drawPile(c, pg.x, pg.base, pg.max);

  // papier vliegt van de bureaus naar de stapel
  const rate = Math.min(14, totalUnits > 0 ? 0.6 + Math.log10(1 + r.pps.paraaf) * 1.1 : 0);
  w.emitAcc += rate * c.dt;
  while (w.emitAcc >= 1 && deskPositions.length) {
    w.emitAcc -= 1;
    const d = deskPositions[Math.floor(Math.random() * deskPositions.length)];
    w.fly({ x0: d.x + 8 * d.s, y0: d.y, x1: pg.x + (Math.random() - 0.5) * 20, y1: pg.base - pileH - 4, dur: 0.9 + Math.random() * 0.5, arc: 40 + Math.random() * 40, kind: 'paper' });
  }
  if (w.emitAcc > 1) w.emitAcc = 0;

  // nieuwe collega's lopen binnen
  for (const wk of w.walkers) {
    const p = Math.min(1, wk.t / 2.6);
    const x = lerp(40, left + 40 + hash(wk.seed) * (right - left - 80), p);
    const y = wallH + 30 + Math.abs(Math.sin(wk.t * 12)) * -3;
    g.save();
    g.globalAlpha = wk.t > 2.6 ? Math.max(0, 1 - (wk.t - 2.6) / 0.6) : 1;
    person(g, x, y, { shirt: SHIRT[wk.gen] ?? '#777', seed: wk.seed * 31, scale: 0.85, tie: TIE.has(wk.gen) });
    g.fillStyle = SHIRT[wk.gen] ?? '#777';
    g.fillRect(x - 7, y + 20, 5, 10 + Math.sin(wk.t * 12) * 3);
    g.fillRect(x + 2, y + 20, 5, 10 - Math.sin(wk.t * 12) * 3);
    label(g, x, y - 26, 'Nieuw!', { size: 9, align: 'center', bg: '#f0cf6a' });
    g.restore();
  }
  w.drawFlyers(g, ['paper']);
}

// ── 2. Vergaderzaal ──────────────────────────────────────────────────
const MEETING_GENS = ['werkgroep', 'stuurgroep', 'klankbord', 'vooroverleg', 'programmadirectie', 'idc'];

export function drawVergaderzaal(c: Ctx) {
  const { g, W, H, s, r, w } = c;
  const heidag = s.buffs.some((b) => b.id === 'heidag');
  const wallH = H * 0.42;
  g.fillStyle = heidag ? '#d9c6e6' : '#e3e8ec';
  g.fillRect(0, 0, W, wallH);
  g.fillStyle = heidag ? '#8bb06a' : '#8f9aa6';
  g.fillRect(0, wallH, W, H - wallH);
  if (heidag) label(g, W / 2, 16, '🌿 HEIDAG 🌿 (overleg ×10)', { size: 13, align: 'center', bg: '#fff', color: '#6b3d8a' });

  // whiteboard met post-its
  const wbx = 24;
  g.fillStyle = '#fafafa';
  g.fillRect(wbx, 18, 170, 86);
  g.strokeStyle = '#9aa3ad';
  g.lineWidth = 3;
  g.strokeRect(wbx, 18, 170, 86);
  const posts = Math.min(70, Math.floor(Math.log10(1 + s.resRun.overleg) * 8));
  const pc = ['#fff3a8', '#ffc9de', '#bfe6ff', '#c8f2c2', '#ffd8a8'];
  for (let i = 0; i < posts; i++) {
    g.fillStyle = pc[i % pc.length];
    const px = wbx + 6 + (hash(i * 3.3) * 150);
    const py = 22 + hash(i * 7.1) * 70;
    g.save();
    g.translate(px, py);
    g.rotate((hash(i) - 0.5) * 0.4);
    g.fillRect(0, 0, 14, 14);
    g.restore();
  }
  label(g, wbx + 85, 114, posts ? 'actiepunten' : 'nog geen actiepunten', { size: 9, align: 'center', bold: false, color: '#4a5566' });

  // klok draait mee met het tempo van overleg
  const kx = W - 60;
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(kx, 42, 18, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#1f2a3a';
  g.lineWidth = 2;
  g.stroke();
  const speed = 0.3 + Math.log10(1 + r.pps.overleg) * 0.8;
  const a = w.t * speed;
  g.beginPath();
  g.moveTo(kx, 42);
  g.lineTo(kx + Math.sin(a) * 13, 42 - Math.cos(a) * 13);
  g.moveTo(kx, 42);
  g.lineTo(kx + Math.sin(a / 12) * 8, 42 - Math.cos(a / 12) * 8);
  g.stroke();
  label(g, kx, 72, 'uitgelopen', { size: 9, align: 'center', bold: false, color: '#4a5566' });

  // koffieautomaat
  g.fillStyle = '#3a3f47';
  g.fillRect(W - 120, wallH - 50, 34, 62);
  g.fillStyle = '#c07a12';
  g.fillRect(W - 114, wallH - 42, 22, 12);
  label(g, W - 103, wallH - 56, '☕', { size: 12, align: 'center' });

  // tafel + stoelen
  const tx = W * 0.47;
  const ty = H * 0.7;
  const rx = Math.min(W * 0.28, 260);
  const ry = 34;
  const seatsN = 14;
  const alloc = allocate(s, MEETING_GENS, seatsN + 10);
  const people: string[] = [];
  for (const a2 of alloc) for (let k = 0; k < a2.n; k++) people.push(a2.id);
  const seatPos = Array.from({ length: seatsN }, (_, i) => {
    const ang = (i / seatsN) * Math.PI * 2 - Math.PI / 2;
    return { x: tx + Math.cos(ang) * (rx + 14), y: ty + Math.sin(ang) * (ry + 16), back: Math.sin(ang) < 0 };
  });
  const drawSeat = (i: number) => {
    const p = seatPos[i];
    const who = people[i];
    const sc = p.back ? 0.72 : 0.9;
    g.fillStyle = '#4b5563';
    rrect(g, p.x - 9 * sc, p.y - 12 * sc, 18 * sc, 24 * sc, 4);
    g.fill();
    if (who) person(g, p.x, p.y - 12 * sc, { shirt: SHIRT[who] ?? '#777', seed: 900 + i * 17, scale: sc, tie: TIE.has(who), bob: Math.sin(w.t * 2 + i) * 0.6, talking: w.bubbles.some((b) => b.x === p.x) });
  };
  // staande collega's achterin (overloop)
  for (let i = seatsN; i < people.length; i++) {
    const x = 220 + (i - seatsN) * 34;
    person(g, x, wallH - 6, { shirt: SHIRT[people[i]] ?? '#777', seed: 500 + i, scale: 0.6, tie: TIE.has(people[i]) });
  }
  seatPos.forEach((p, i) => p.back && drawSeat(i));
  g.fillStyle = '#7a5a3a';
  g.beginPath();
  g.ellipse(tx, ty, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#93704c';
  g.beginPath();
  g.ellipse(tx, ty - 3, rx - 4, ry - 4, 0, 0, Math.PI * 2);
  g.fill();
  // spullen op tafel
  for (let i = 0; i < 6; i++) paperSheet(g, tx - rx * 0.6 + i * rx * 0.24, ty - 4 + (hash(i) - 0.5) * 14, 0.8, hash(i * 5) - 0.5);
  if (r.mods.notabeneOn) {
    g.fillStyle = '#2b3240';
    rrect(g, tx - 6, ty - 18, 12, 20, 5);
    g.fill();
    g.fillStyle = Math.sin(w.t * 5) > 0 ? '#e85d4f' : '#6b1d16';
    g.beginPath();
    g.arc(tx + 10, ty - 18, 3, 0, Math.PI * 2);
    g.fill();
    label(g, tx + 16, ty - 18, 'NotaBeter REC', { size: 8, color: '#fff', bg: '#2b3240' });
    // notulen vliegen naar de notulenstapel
    w.envAcc += Math.min(6, 0.5 + Math.log10(1 + r.pps.notulen)) * c.dt;
    while (w.envAcc >= 1) {
      w.envAcc -= 1;
      w.fly({ x0: tx, y0: ty - 20, x1: W - 40, y1: H - 30 - Math.min(80, Math.log10(1 + s.resRun.notulen) * 6), dur: 1.1, arc: 50, kind: 'note' });
    }
    const nh = Math.min(90, Math.log10(1 + s.resRun.notulen) * 6);
    for (let i = 0; i < nh / 2; i++) {
      g.fillStyle = i % 2 ? '#fffdf5' : '#eef2f7';
      g.fillRect(W - 58, H - 16 - i * 2, 36, 2);
    }
    label(g, W - 40, H - 8, 'notulen', { size: 9, align: 'center', bold: false });
  }
  seatPos.forEach((p, i) => !p.back && drawSeat(i));

  // zelfvergaderende stoelen
  const zv = s.gens.zelfvergaderzaal ?? 0;
  if (zv > 0) {
    for (let i = 0; i < Math.min(5, zv); i++) {
      const x = 40 + i * 26;
      const y = H - 30 + Math.sin(w.t * 6 + i) * 3;
      g.fillStyle = '#4b5563';
      rrect(g, x - 8, y - 12, 16, 22, 4);
      g.fill();
    }
    label(g, 92, H - 52, 'de stoelen vergaderen zelf', { size: 9, align: 'center', bg: 'rgba(255,255,255,0.8)', bold: false });
  }

  // tekstballonnen
  const occupied = seatPos.filter((_, i) => people[i]);
  if (occupied.length) {
    const interval = Math.max(0.35, 2.4 - Math.log10(1 + r.pps.overleg) * 0.3);
    w.talkAcc += c.dt;
    if (w.talkAcc >= interval && w.bubbles.length < 4) {
      w.talkAcc = 0;
      const p = occupied[Math.floor(Math.random() * occupied.length)];
      const zvTalk = zv > 0 && Math.random() < 0.3;
      w.bubbles.push({
        x: zvTalk ? 40 + Math.floor(Math.random() * Math.min(5, zv)) * 26 : p.x,
        y: zvTalk ? H - 44 : p.y - (p.back ? 26 : 32),
        text: zvTalk ? '*kraakt instemmend*' : PHRASES[Math.floor(Math.random() * PHRASES.length)],
        age: 0,
        life: 2.2,
      });
    }
  } else {
    label(g, tx, ty - 60, 'Nog geen overleggen. Neem een Werkgroep aan.', { size: 13, align: 'center', bg: 'rgba(255,255,255,0.85)' });
  }
  for (const b of w.bubbles) bubble(g, b.x, b.y, b.text, Math.min(1, (b.life - b.age) * 3, b.age * 6));
  w.drawFlyers(g, ['note']);
}

// ── 3. Het Ministerie (gebouw) ───────────────────────────────────────
export function drawGebouw(c: Ctx) {
  const { g, W, H, s, r, w } = c;
  const outage = s.buffs.some((b) => b.id === 'storing');
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, outage ? '#7d8796' : '#8cc4ea');
  sky.addColorStop(1, '#e5f2fa');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const ground = H - 22;
  g.fillStyle = '#7da35c';
  g.fillRect(0, ground, W, 22);
  g.fillStyle = '#9aa0a6';
  g.fillRect(0, ground + 8, W, 6);

  // MegaSoft-wolk
  const dep = r.dep;
  const bx = W * 0.42;
  const bw = 150;
  const floors = s.floors;
  const maxH = H - 115;
  const fh = Math.max(1.2, Math.min(14, maxH / floors));
  const bh = Math.min(maxH, floors * fh);
  const top = ground - bh;
  if (dep > 0) {
    const cx = W * 0.14;
    const cy = 46;
    const cr = 14 + dep * 0.25;
    g.strokeStyle = outage ? '#b3261e' : 'rgba(60,70,90,0.5)';
    g.lineWidth = 1.5;
    const cables = Math.ceil(dep / 20);
    for (let i = 0; i < cables; i++) {
      g.beginPath();
      g.moveTo(cx + (i - cables / 2) * 8, cy + cr * 0.5);
      g.quadraticCurveTo(cx + 60, top - 30 + i * 4, bx - bw / 2 + 10 + i * 12, top);
      g.stroke();
    }
    g.fillStyle = outage ? '#5b6270' : '#ffffff';
    g.beginPath();
    g.arc(cx - cr * 0.7, cy, cr * 0.7, 0, Math.PI * 2);
    g.arc(cx, cy - cr * 0.4, cr, 0, Math.PI * 2);
    g.arc(cx + cr * 0.8, cy, cr * 0.75, 0, Math.PI * 2);
    g.fill();
    label(g, cx, cy + cr * 0.2, `MegaSoft ${dep}%`, { size: 10, align: 'center', color: outage ? '#fff' : '#46505e' });
    if (outage && Math.sin(w.t * 13) > 0.6) {
      g.strokeStyle = '#f0cf6a';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx, cy + cr);
      g.lineTo(cx - 8, cy + cr + 20);
      g.lineTo(cx + 4, cy + cr + 22);
      g.lineTo(cx - 6, cy + cr + 44);
      g.stroke();
    }
  }

  // bijgebouwen (programmadirecties)
  const annex = Math.min(6, s.gens.programmadirectie ?? 0);
  for (let i = 0; i < annex; i++) {
    const ax = 40 + i * 44;
    const ah = 40 + hash(i) * 30;
    g.fillStyle = '#c9c1ae';
    g.fillRect(ax, ground - ah, 36, ah);
    for (let y = ground - ah + 6; y < ground - 6; y += 10) {
      g.fillStyle = '#f7e6a3';
      g.fillRect(ax + 6, y, 8, 5);
      g.fillRect(ax + 22, y, 8, 5);
    }
  }
  if (annex) label(g, 40 + annex * 22, ground - 84, 'programmadirecties (tijdelijk)', { size: 9, align: 'center', bg: 'rgba(255,255,255,0.8)', bold: false });

  // hoofdgebouw
  g.fillStyle = '#d8cfbb';
  g.fillRect(bx - bw / 2, top, bw, bh);
  g.fillStyle = '#c2b8a2';
  g.fillRect(bx - bw / 2 - 4, top - 4, bw + 8, 5);
  for (let f = 0; f < Math.min(floors, 200); f++) {
    const y = ground - (f + 1) * fh;
    if (fh >= 3) {
      for (let k = 0; k < 7; k++) {
        const lit = hash(f * 7 + k + Math.floor(w.t / 4)) > 0.25;
        g.fillStyle = lit ? '#f7e6a3' : '#7b8a9a';
        g.fillRect(bx - bw / 2 + 8 + k * 20, y + fh * 0.2, 12, fh * 0.55);
      }
    } else if (f % 2 === 0) {
      g.fillStyle = 'rgba(247,230,163,0.7)';
      g.fillRect(bx - bw / 2 + 6, y, bw - 12, fh * 0.6);
    }
  }
  g.fillStyle = '#6d5236';
  g.fillRect(bx - 10, ground - Math.min(fh * 1, 14), 20, Math.min(fh, 14));
  label(g, bx, top - 14, `${floors} verdieping${floors === 1 ? '' : 'en'}`, { size: 11, align: 'center', bg: 'rgba(255,255,255,0.85)' });

  // bouwkraan als er net is bijgebouwd
  if (w.t - w.floorAt < 6) {
    const kx = bx + bw / 2 - 10;
    g.strokeStyle = '#e0a526';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(kx, top);
    g.lineTo(kx, top - 50);
    g.lineTo(kx - 70, top - 50);
    g.stroke();
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(kx - 60, top - 50);
    g.lineTo(kx - 60, top - 20 + Math.sin(w.t * 3) * 6);
    g.stroke();
    g.fillStyle = '#d8cfbb';
    g.fillRect(kx - 72, top - 20 + Math.sin(w.t * 3) * 6, 24, 6);
  }

  // tools op het dak
  if (s.upgrades.t_vliegwiel_0) {
    const vx = bx - 40;
    const vy = top - 22;
    const rot = w.t * (s.upgrades.t_vliegwiel_4 ? 12 : s.upgrades.t_vliegwiel_1 ? 6 : 2);
    g.save();
    g.translate(vx, vy);
    g.rotate(rot);
    g.fillStyle = '#5a6577';
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      g.fillRect(-3, -16, 6, 8);
    }
    g.beginPath();
    g.arc(0, 0, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#d8cfbb';
    g.beginPath();
    g.arc(0, 0, 4, 0, Math.PI * 2);
    g.fill();
    g.restore();
    label(g, vx, vy + 26, 'Tandwiel', { size: 8, align: 'center', bold: false });
  }
  if (s.upgrades.t_stemband_0) {
    const ax = bx + 30;
    g.strokeStyle = '#46505e';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(ax, top);
    g.lineTo(ax, top - 34);
    g.stroke();
    for (let i = 0; i < 3; i++) {
      const ph = (w.t * 0.8 + i / 3) % 1;
      g.strokeStyle = `rgba(29,79,124,${1 - ph})`;
      g.beginPath();
      g.arc(ax, top - 34, 6 + ph * 26, -Math.PI * 0.8, -Math.PI * 0.2);
      g.stroke();
    }
    label(g, ax + 4, top - 44, 'Stemvork', { size: 8, bold: false });
  }
  if (s.upgrades.t_luma_0) {
    const lx = bx + bw / 2 + 12;
    const ly = Math.max(20, top + 10);
    g.fillStyle = '#183a5a';
    g.fillRect(lx, ly, 70, 44);
    for (let i = 0; i < 6; i++) {
      const h = 6 + ((hash(i + Math.floor(w.t)) * 0.4 + i / 8) * 30);
      g.fillStyle = '#7fd0a0';
      g.fillRect(lx + 6 + i * 10, ly + 40 - h, 7, h);
    }
    label(g, lx + 35, ly + 52, 'LAMA', { size: 9, align: 'center' });
  }
  if (dep === 0) {
    g.strokeStyle = '#46505e';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(bx + 60, top);
    g.lineTo(bx + 60, top - 40);
    g.stroke();
    g.fillStyle = '#2e7d4f';
    g.fillRect(bx + 60, top - 40, 30 + Math.sin(w.t * 4) * 2, 16);
    label(g, bx + 98, top - 32, '100% autonoom', { size: 9, bg: '#fff' });
  }

  // de Tweede Kamer
  const kx = W - 110;
  g.fillStyle = '#c8b48e';
  g.fillRect(kx, ground - 70, 90, 70);
  g.fillStyle = '#a8946c';
  g.beginPath();
  g.moveTo(kx - 6, ground - 70);
  g.lineTo(kx + 45, ground - 100);
  g.lineTo(kx + 96, ground - 70);
  g.closePath();
  g.fill();
  for (let i = 0; i < 5; i++) {
    g.fillStyle = '#e8dcc0';
    g.fillRect(kx + 8 + i * 17, ground - 62, 7, 56);
  }
  label(g, kx + 45, ground - 110, 'Tweede Kamer', { size: 10, align: 'center', bg: 'rgba(255,255,255,0.85)' });
  // kamerbrieven vliegen erheen
  w.envAcc += Math.min(8, r.pps.kamerbrief > 0 ? 0.4 + Math.log10(1 + r.pps.kamerbrief) * 0.8 : 0) * c.dt;
  while (w.envAcc >= 1) {
    w.envAcc -= 1;
    w.fly({ x0: bx + bw / 2, y0: top + Math.random() * bh * 0.6, x1: kx + 45, y1: ground - 60, dur: 1.6, arc: 50, kind: 'envelope' });
  }
  w.drawFlyers(g, ['envelope']);
}

// ── 4. Archiefdelta ──────────────────────────────────────────────────
export function drawDelta(c: Ctx) {
  const { g, W, H, s, r, w } = c;
  const horizon = H * 0.34;
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#9cc9e6');
  sky.addColorStop(1, '#e9f3f8');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, horizon);
  // zee links
  const seaW = W * 0.26;
  g.fillStyle = '#3b88b8';
  g.fillRect(0, horizon, seaW + 20, H - horizon);
  for (let i = 0; i < 12; i++) {
    const y = horizon + 10 + i * 14;
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    for (let x = 0; x < seaW; x += 6) g.lineTo(x, y + Math.sin(x / 12 + w.t * 2 + i) * 2);
    g.stroke();
  }
  // bootjes met dossiers
  for (let i = 0; i < 2; i++) {
    const x = ((w.t * 12 + i * 120) % (seaW + 40)) - 20;
    const y = horizon + 40 + i * 70 + Math.sin(w.t * 2 + i) * 2;
    g.fillStyle = '#6d5236';
    g.beginPath();
    g.moveTo(x - 16, y);
    g.lineTo(x + 16, y);
    g.lineTo(x + 11, y + 7);
    g.lineTo(x - 11, y + 7);
    g.closePath();
    g.fill();
    for (let k = 0; k < 4; k++) ordner(g, x - 9 + k * 6, y - 7, 0.6, k + i);
  }
  // dijk van dossiers
  for (let y = horizon; y < H; y += 6) {
    for (let k = 0; k < 3; k++) ordner(g, seaW + 6 + k * 7, y + 6, 0.55, Math.floor(y / 6) + k);
  }
  label(g, seaW + 16, horizon - 10, 'Dijk van Dossiers', { size: 9, align: 'center', bg: 'rgba(255,255,255,0.8)', bold: false });

  // land: polders die vollopen met archiefkasten
  const target = AREAS.find((a) => s.resRun.archief < a.km2) ?? AREAS[AREAS.length - 1];
  const frac = Math.min(1, s.resRun.archief / target.km2);
  const cols = 14;
  const rowsN = 6;
  const landX = seaW + 30;
  const landW = W - landX - 10;
  let idx = 0;
  const filled = Math.floor(frac * cols * rowsN);
  for (let ri = 0; ri < rowsN; ri++) {
    const t0 = ri / rowsN;
    const t1 = (ri + 1) / rowsN;
    const y0 = horizon + (H - horizon) * t0 * t0 * 0.3 + (H - horizon) * t0 * 0.7;
    const y1 = horizon + (H - horizon) * t1 * t1 * 0.3 + (H - horizon) * t1 * 0.7;
    for (let ci = 0; ci < cols; ci++) {
      const x0 = landX + (landW / cols) * ci;
      const tile = idx++;
      g.fillStyle = (ci + ri) % 2 ? '#8fbf6a' : '#7fb05c';
      g.fillRect(x0 + 1, y0 + 1, landW / cols - 2, y1 - y0 - 2);
      if (tile < filled) {
        const kh = (y1 - y0) * 0.7;
        const kw = landW / cols - 10;
        g.fillStyle = '#7b8794';
        g.fillRect(x0 + 5, y1 - kh - 3, kw, kh);
        g.fillStyle = '#a7b2be';
        for (let d = 0; d < 3; d++) g.fillRect(x0 + 7, y1 - kh - 1 + d * (kh / 3), kw - 4, kh / 3 - 2);
      }
      // sloten
      g.fillStyle = '#5aa0c8';
      g.fillRect(x0, y0, 1.5, y1 - y0);
    }
  }
  // molens
  for (let i = 0; i < 2; i++) {
    const mx = landX + landW * (0.3 + i * 0.45);
    const my = horizon - 4;
    g.fillStyle = '#5a4632';
    g.beginPath();
    g.moveTo(mx - 7, my);
    g.lineTo(mx + 7, my);
    g.lineTo(mx + 4, my - 36);
    g.lineTo(mx - 4, my - 36);
    g.closePath();
    g.fill();
    g.save();
    g.translate(mx, my - 36);
    g.rotate(w.t * (0.8 + Math.log10(1 + r.pps.archief + 1) * 0.3));
    g.fillStyle = '#efe7d3';
    for (let k = 0; k < 4; k++) {
      g.rotate(Math.PI / 2);
      g.fillRect(-2, 0, 4, 26);
      g.fillRect(2, 6, 6, 18);
    }
    g.restore();
  }
  // ordners vliegen het land in
  w.envAcc += Math.min(10, r.pps.archief > 0 ? 1 + Math.log10(1 + r.pps.archief * 100) : 0) * c.dt;
  while (w.envAcc >= 1) {
    w.envAcc -= 1;
    const t = Math.min(filled, cols * rowsN - 1);
    w.fly({ x0: W * 0.6, y0: -10, x1: landX + (landW / cols) * ((t % cols) + 0.5), y1: horizon + ((H - horizon) * Math.floor(t / cols)) / rowsN + 10, dur: 1.2, arc: -10, kind: 'ordner' });
  }
  w.drawFlyers(g, ['ordner']);
  label(g, landX + landW / 2, 16, `${target.name}: ${(frac * 100).toLocaleString('nl-NL', { maximumFractionDigits: 2 })}% gearchiveerd`, { size: 12, align: 'center', bg: 'rgba(255,255,255,0.9)' });
}

// ── 5. Kosmos ────────────────────────────────────────────────────────
export function drawKosmos(c: Ctx) {
  const { g, W, H, s, w } = c;
  g.fillStyle = '#0b0d1c';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 140; i++) {
    const tw = 0.5 + Math.sin(w.t * 2 + i) * 0.5;
    g.fillStyle = `rgba(255,255,255,${0.3 + tw * 0.6})`;
    g.fillRect(hash(i) * W, hash(i + 99) * H, hash(i + 5) > 0.9 ? 2 : 1, hash(i + 5) > 0.9 ? 2 : 1);
  }
  // multiversum: spookaardes
  const mv = s.gens.multiversum ?? 0;
  for (let i = 0; i < Math.min(mv, 6); i++) {
    g.fillStyle = 'rgba(120,160,255,0.12)';
    g.beginPath();
    g.arc(W * 0.2 + (i + 1) * 30, H * 0.55 - (i + 1) * 12, 46, 0, Math.PI * 2);
    g.fill();
  }
  // aarde, steeds grijzer van de archiefkasten
  const ex = W * 0.2;
  const ey = H * 0.55;
  const er = 50;
  const earthFrac = Math.min(1, s.resRun.archief / 5.1e8);
  g.fillStyle = '#2a6fb0';
  g.beginPath();
  g.arc(ex, ey, er, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#5aa05a';
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.arc(ex + (hash(i) - 0.5) * 60, ey + (hash(i + 3) - 0.5) * 60, 10 + hash(i + 8) * 12, 0, Math.PI * 2);
    g.fill();
  }
  g.save();
  g.beginPath();
  g.arc(ex, ey, er, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = '#8a929c';
  g.fillRect(ex - er, ey + er - earthFrac * er * 2, er * 2, earthFrac * er * 2);
  g.strokeStyle = '#6b737c';
  for (let y = ey + er - earthFrac * er * 2; y < ey + er; y += 5) {
    g.beginPath();
    g.moveTo(ex - er, y);
    g.lineTo(ex + er, y);
    g.stroke();
  }
  g.restore();
  label(g, ex, ey + er + 14, `Aarde ${(earthFrac * 100).toLocaleString('nl-NL', { maximumFractionDigits: 1 })}% gearchiveerd`, { size: 10, align: 'center', color: '#e8e2ff' });
  // maan met polders
  const ma = w.t * 0.3;
  const mx = ex + Math.cos(ma) * 90;
  const my = ey + Math.sin(ma) * 34;
  g.fillStyle = '#d9d6cc';
  g.beginPath();
  g.arc(mx, my, 14, 0, Math.PI * 2);
  g.fill();
  const mp = Math.min(9, s.gens.maanpolder ?? 0);
  for (let i = 0; i < mp; i++) {
    g.fillStyle = '#7fb05c';
    g.fillRect(mx - 9 + (i % 3) * 6, my - 9 + Math.floor(i / 3) * 6, 5, 5);
  }
  // zon met Dyson-sfeer van ordners
  const sx = W * 0.78;
  const sy = H * 0.45;
  const glow = g.createRadialGradient(sx, sy, 10, sx, sy, 70);
  glow.addColorStop(0, '#fff3b0');
  glow.addColorStop(0.4, '#f0b83c');
  glow.addColorStop(1, 'rgba(240,184,60,0)');
  g.fillStyle = glow;
  g.beginPath();
  g.arc(sx, sy, 70, 0, Math.PI * 2);
  g.fill();
  const ds = Math.min(36, (s.gens.dyson ?? 0) * 3);
  for (let i = 0; i < ds; i++) {
    const a = (i / 36) * Math.PI * 2 + w.t * 0.2;
    g.save();
    g.translate(sx + Math.cos(a) * 52, sy + Math.sin(a) * 52);
    g.rotate(a);
    ordner(g, 0, 0, 0.9, i);
    g.restore();
  }
  if (ds) label(g, sx, sy + 74, 'Dyson-sfeer van Ordners', { size: 10, align: 'center', color: '#f0cf6a' });
  // zwart gat
  if ((s.gens.singulariteit ?? 0) > 0) {
    const hx = W * 0.5;
    const hy = H * 0.22;
    for (let i = 0; i < 5; i++) {
      g.strokeStyle = `rgba(180,120,255,${0.15 + i * 0.12})`;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(hx, hy, 40 - i * 6, 12 - i * 2, w.t * (0.5 + i * 0.2), 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = '#000';
    g.beginPath();
    g.arc(hx, hy, 9, 0, Math.PI * 2);
    g.fill();
    label(g, hx, hy + 24, 'Bureaucratische Singulariteit', { size: 9, align: 'center', color: '#c9b8ff' });
  }
  // raketten met formulieren
  w.envAcc += 1.2 * c.dt;
  while (w.envAcc >= 1) {
    w.envAcc -= 1;
    w.fly({ x0: ex + 40, y0: ey - 20, x1: sx - 50, y1: sy, dur: 2.5, arc: 40, kind: 'rocket' });
  }
  w.drawFlyers(g, ['rocket']);
  // het loket, ergens in de ruimte
  g.fillStyle = '#efe7d3';
  g.fillRect(W * 0.5 - 14, H - 46, 28, 30);
  g.fillStyle = '#1f2a3a';
  g.fillRect(W * 0.5 - 8, H - 38, 16, 10);
  label(g, W * 0.5, H - 8, 'het loket (alleen voor jou)', { size: 9, align: 'center', color: '#e8e2ff', bold: false });
}

export const DRAW = [drawKantoor, drawVergaderzaal, drawGebouw, drawDelta, drawKosmos];
