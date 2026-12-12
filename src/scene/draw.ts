// Teken-hulpjes voor de scène. Platte vectorstijl, geen externe plaatjes.
import type { HairStyle } from '../engine/types';
export type G = CanvasRenderingContext2D;

export const SKIN = ['#f1c9a5', '#e0ac7e', '#c68856', '#8d5a3b', '#5e3b26', '#f7d9bf'];
export const HAIR = ['#2b1d14', '#5a3a22', '#a0662f', '#d9b46a', '#7a7a7a', '#1b1b1b', '#b3442b'];

/** Deterministische pseudo-random op basis van een index. */
export function hash(n: number): number {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function rrect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export interface PersonOpts {
  shirt: string;
  seed: number;
  scale: number;
  tie?: boolean;
  bob?: number; // verticale beweging
  armUp?: number; // 0..1 stempelarm
  talking?: boolean;
  glasses?: boolean;
  /** Vaste looks (voor jouw eigen poppetje); anders uit de seed. */
  skin?: number;
  hair?: number;
  style?: HairStyle;
}

const STYLES: HairStyle[] = ['kort', 'kort', 'lang', 'krul', 'knot', 'kaal', 'kuif'];
export function styleFor(seed: number): HairStyle {
  return STYLES[Math.floor(hash(seed + 3) * STYLES.length)];
}

/** Een ambtenaar (bovenlijf). (x, y) = midden van de schouders. */
export function person(g: G, x: number, y: number, o: PersonOpts) {
  const s = o.scale;
  const skin = SKIN[o.skin ?? Math.floor(hash(o.seed) * SKIN.length)];
  const hair = HAIR[o.hair ?? Math.floor(hash(o.seed + 7) * HAIR.length)];
  const style = o.style ?? styleFor(o.seed);
  const by = y + (o.bob ?? 0) * s;
  // lang haar valt achter de schouders (eerst tekenen, achter de romp)
  const hy = by - 9 * s;
  if (style === 'lang') {
    g.fillStyle = hair;
    g.beginPath();
    g.moveTo(x - 8.5 * s, hy - 2 * s);
    g.quadraticCurveTo(x - 11 * s, hy + 9 * s, x - 9 * s, hy + 14 * s);
    g.lineTo(x + 9 * s, hy + 14 * s);
    g.quadraticCurveTo(x + 11 * s, hy + 9 * s, x + 8.5 * s, hy - 2 * s);
    g.closePath();
    g.fill();
  }
  // romp
  g.fillStyle = o.shirt;
  rrect(g, x - 11 * s, by, 22 * s, 22 * s, 7 * s);
  g.fill();
  if (o.tie) {
    g.fillStyle = '#b3261e';
    g.beginPath();
    g.moveTo(x, by + 2 * s);
    g.lineTo(x + 2.5 * s, by + 12 * s);
    g.lineTo(x, by + 15 * s);
    g.lineTo(x - 2.5 * s, by + 12 * s);
    g.closePath();
    g.fill();
  }
  // arm (stempelarm)
  if (o.armUp !== undefined) {
    const a = o.armUp;
    g.strokeStyle = o.shirt;
    g.lineWidth = 5 * s;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + 9 * s, by + 5 * s);
    g.lineTo(x + 18 * s, by + (14 - a * 18) * s);
    g.stroke();
    g.fillStyle = '#7a3b1e';
    rrect(g, x + 15 * s, by + (10 - a * 18) * s, 7 * s, 6 * s, 1.5 * s);
    g.fill();
  }
  // hoofd
  if (style === 'knot') {
    g.fillStyle = hair;
    g.beginPath();
    g.arc(x, hy - 9.5 * s, 4 * s, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = skin;
  g.beginPath();
  g.arc(x, hy, 8 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = hair;
  if (style === 'kaal') {
    // alleen wat zijhaar
    g.fillRect(x - 8 * s, hy - 2 * s, 2 * s, 4 * s);
    g.fillRect(x + 6 * s, hy - 2 * s, 2 * s, 4 * s);
  } else if (style === 'krul') {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (1.0 + i / 6);
      g.beginPath();
      g.arc(x + Math.cos(a) * 7.5 * s, hy - 1 * s + Math.sin(a) * 7.5 * s, 3.2 * s, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    g.beginPath();
    g.arc(x, hy - 2 * s, 8.3 * s, Math.PI * 1.05, Math.PI * 1.95);
    g.fill();
    if (style === 'lang' || style === 'knot') {
      // pony met scheiding, zodat het als haar leest
      g.beginPath();
      g.moveTo(x - 8 * s, hy - 3 * s);
      g.quadraticCurveTo(x - 4 * s, hy - 1 * s, x + 1 * s, hy - 6 * s);
      g.lineTo(x - 2 * s, hy - 8 * s);
      g.closePath();
      g.fill();
    }
    if (style === 'kuif') {
      g.beginPath();
      g.ellipse(x + 2 * s, hy - 8.5 * s, 6 * s, 3 * s, -0.3, 0, Math.PI * 2);
      g.fill();
    }
  }
  // ogen
  g.fillStyle = '#1f2a3a';
  g.fillRect(x - 3.5 * s, hy, 1.6 * s, 1.6 * s);
  g.fillRect(x + 2 * s, hy, 1.6 * s, 1.6 * s);
  if (o.glasses) {
    g.strokeStyle = '#1f2a3a';
    g.lineWidth = 0.8 * s;
    g.strokeRect(x - 5 * s, hy - 1.5 * s, 4.2 * s, 3.5 * s);
    g.strokeRect(x + 0.8 * s, hy - 1.5 * s, 4.2 * s, 3.5 * s);
  }
  if (o.talking) {
    g.fillStyle = '#7a2e22';
    g.beginPath();
    g.ellipse(x, hy + 4 * s, 2 * s, 1.4 * s, 0, 0, Math.PI * 2);
    g.fill();
  }
}

/** Een bureau met beeldscherm en wat papier. (x, y) = midden van het blad. */
export function desk(g: G, x: number, y: number, s: number, papers = 2) {
  g.fillStyle = '#8a6a48';
  g.fillRect(x - 22 * s, y, 44 * s, 5 * s);
  g.fillStyle = '#a07e58';
  g.fillRect(x - 20 * s, y + 5 * s, 40 * s, 14 * s);
  g.fillStyle = '#6d5236';
  g.fillRect(x - 18 * s, y + 19 * s, 3 * s, 6 * s);
  g.fillRect(x + 15 * s, y + 19 * s, 3 * s, 6 * s);
  // monitor
  g.fillStyle = '#2b3240';
  g.fillRect(x - 15 * s, y - 13 * s, 13 * s, 10 * s);
  g.fillStyle = '#7fb3d8';
  g.fillRect(x - 14 * s, y - 12 * s, 11 * s, 8 * s);
  g.fillStyle = '#2b3240';
  g.fillRect(x - 9.5 * s, y - 3 * s, 2 * s, 3 * s);
  // papier
  for (let i = 0; i < Math.min(papers, 6); i++) {
    g.fillStyle = i % 2 ? '#fffdf5' : '#f1ead8';
    g.fillRect(x + 4 * s, y - (i + 1) * 1.4 * s, 12 * s, 1.4 * s);
  }
}

export function paperSheet(g: G, x: number, y: number, s: number, rot: number) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = '#fffdf5';
  g.fillRect(-5 * s, -6.5 * s, 10 * s, 13 * s);
  g.strokeStyle = '#c8bc9f';
  g.lineWidth = 0.6;
  g.strokeRect(-5 * s, -6.5 * s, 10 * s, 13 * s);
  g.fillStyle = '#9aa7b8';
  for (let i = 0; i < 3; i++) g.fillRect(-3.5 * s, (-4 + i * 3) * s, 7 * s, 0.8 * s);
  g.restore();
}

export function envelope(g: G, x: number, y: number, s: number, color = '#f3e6c4') {
  g.fillStyle = color;
  g.fillRect(x - 7 * s, y - 4.5 * s, 14 * s, 9 * s);
  g.strokeStyle = '#a8956a';
  g.lineWidth = 0.8;
  g.strokeRect(x - 7 * s, y - 4.5 * s, 14 * s, 9 * s);
  g.beginPath();
  g.moveTo(x - 7 * s, y - 4.5 * s);
  g.lineTo(x, y + 1 * s);
  g.lineTo(x + 7 * s, y - 4.5 * s);
  g.stroke();
}

/** Tekstballon. (x, y) = punt waar de ballon naar wijst. */
export function bubble(g: G, x: number, y: number, text: string, alpha: number, size = 11) {
  g.save();
  g.globalAlpha = alpha;
  g.font = `600 ${size}px system-ui, sans-serif`;
  const w = g.measureText(text).width + 12;
  const h = size + 9;
  const bx = Math.max(4, Math.min(g.canvas.width / (window.devicePixelRatio || 1) - w - 4, x - w / 2));
  const by = y - h - 8;
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#1f2a3a';
  g.lineWidth = 1.2;
  rrect(g, bx, by, w, h, 6);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(x - 4, by + h - 0.5);
  g.lineTo(x, y - 2);
  g.lineTo(x + 4, by + h - 0.5);
  g.fill();
  g.stroke();
  g.fillStyle = '#1f2a3a';
  g.textBaseline = 'middle';
  g.fillText(text, bx + 6, by + h / 2 + 0.5);
  g.restore();
}

export function label(g: G, x: number, y: number, text: string, opts: { size?: number; color?: string; bg?: string; align?: CanvasTextAlign; bold?: boolean } = {}) {
  const size = opts.size ?? 12;
  g.save();
  g.font = `${opts.bold === false ? 500 : 700} ${size}px system-ui, sans-serif`;
  g.textAlign = opts.align ?? 'left';
  g.textBaseline = 'middle';
  if (opts.bg) {
    const w = g.measureText(text).width + 10;
    const lx = opts.align === 'center' ? x - w / 2 : opts.align === 'right' ? x - w : x;
    g.fillStyle = opts.bg;
    rrect(g, lx - (opts.align === 'center' || opts.align === 'right' ? 0 : 5), y - size / 2 - 4, w, size + 8, 4);
    g.fill();
  }
  g.fillStyle = opts.color ?? '#1f2a3a';
  g.fillText(text, x, y);
  g.restore();
}

export function emoji(g: G, x: number, y: number, e: string, size: number, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(e, x, y);
  g.restore();
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
