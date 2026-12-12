import type { Notation } from './types';

// Lange schaal, zoals het in Nederland hoort.
const NL_NAMES = [
  'miljoen', 'miljard', 'biljoen', 'biljard', 'triljoen', 'triljard', 'quadriljoen', 'quadriljard',
  'quintiljoen', 'quintiljard', 'sextiljoen', 'sextiljard', 'septiljoen', 'septiljard', 'octiljoen', 'octiljard',
  'noniljoen', 'noniljard', 'deciljoen', 'deciljard', 'undeciljoen', 'undeciljard', 'duodeciljoen', 'duodeciljard',
  'tredeciljoen', 'tredeciljard', 'quattuordeciljoen', 'quattuordeciljard', 'quindeciljoen', 'quindeciljard',
  'sexdeciljoen', 'sexdeciljard', 'septendeciljoen', 'septendeciljard', 'octodeciljoen', 'octodeciljard',
  'novemdeciljoen', 'novemdeciljard', 'vigintiljoen', 'vigintiljard',
];

const nlNum = (x: number, digits: number) =>
  x.toLocaleString('nl-NL', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Afstand aarde–maan in A4'tjes (0,1 mm per vel). */
const SHEETS_TO_MOON = 384_400_000_000 / 0.1;

export function fmt(x: number, notation: Notation = 'nl', small = false): string {
  if (!Number.isFinite(x)) return x > 0 ? '∞ (in behandeling)' : '—';
  const neg = x < 0;
  const a = Math.abs(x);
  let out: string;
  if (a < 1_000_000) {
    if (a < 10 && small && a !== Math.floor(a)) out = nlNum(a, 1);
    else out = nlNum(Math.floor(a), 0);
  } else if (notation === 'sci') {
    const e = Math.floor(Math.log10(a));
    out = `${nlNum(a / 10 ** e, 2)}e${e}`;
  } else if (notation === 'a4') {
    const moons = a / SHEETS_TO_MOON;
    if (moons < 0.001) {
      const km = (a * 0.1) / 1_000_000;
      out = `${nlNum(km, km < 10 ? 2 : 0)} km A4`;
    } else {
      out = `${fmt(moons, 'nl', true)} × tot de maan`;
    }
  } else {
    const group = Math.floor(Math.log10(a) / 3); // 2 = miljoen
    const idx = group - 2;
    if (idx < NL_NAMES.length) {
      const v = a / 10 ** (group * 3);
      out = `${nlNum(v, v < 10 ? 2 : v < 100 ? 1 : 0)} ${NL_NAMES[idx]}`;
    } else {
      const e = Math.floor(Math.log10(a));
      out = `${nlNum(a / 10 ** e, 2)}e${e}`;
    }
  }
  return neg ? `−${out}` : out;
}

const SHORT_FIRST = ['mln', 'mld', 'bln', 'bld'];
/** Korte variant voor krappe plekken (header): '318 sextln' i.p.v. '318 sextiljoen'. Volledig in de tooltip. */
export function fmtShort(x: number, notation: Notation = 'nl', small = false): string {
  const a = Math.abs(x);
  if (notation !== 'nl' || a < 1_000_000 || !Number.isFinite(x)) return fmt(x, notation, small);
  const group = Math.floor(Math.log10(a) / 3);
  const idx = group - 2;
  if (idx >= NL_NAMES.length) return fmt(x, notation, small);
  const name = NL_NAMES[idx];
  const short = SHORT_FIRST[idx] ?? `${name.replace(/iljoen$|iljard$/, '').slice(0, 5)}${name.endsWith('joen') ? 'ln' : 'ld'}`;
  const v = a / 10 ** (group * 3);
  return `${x < 0 ? '−' : ''}${nlNum(v, v < 10 ? 2 : v < 100 ? 1 : 0)} ${short}`;
}

export function fmtTime(sec: number): string {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}u ${m.toString().padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${s.toString().padStart(2, '0')}s`;
  return `${s}s`;
}

export function fmtArea(km2: number, notation: Notation = 'nl'): string {
  if (km2 < 1) return `${fmt(km2 * 1_000_000, notation)} m²`;
  return `${fmt(km2, notation)} km²`;
}

export function fmtAreaShort(km2: number, notation: Notation = 'nl'): string {
  if (km2 < 1) return `${fmtShort(km2 * 1_000_000, notation)} m²`;
  return `${fmtShort(km2, notation)} km²`;
}
