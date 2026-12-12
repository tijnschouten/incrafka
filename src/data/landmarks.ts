// De papierstapel: elk paraafje is één A4'tje van 0,1 mm. Hoe hoog is jouw stapel?
export const SHEET_M = 0.0001;

export interface Landmark {
  id: string;
  name: string;
  meters: number;
  icon: string;
}

export const LANDMARKS: Landmark[] = [
  { id: 'l_bureau', name: 'een bureau', meters: 0.75, icon: '🪑' },
  { id: 'l_stagiair', name: 'een stagiair', meters: 1.8, icon: '🧍' },
  { id: 'l_grachtenpand', name: 'een grachtenpand', meters: 15, icon: '🏠' },
  { id: 'l_dom', name: 'de Domtoren', meters: 112, icon: '⛪' },
  { id: 'l_euromast', name: 'de Euromast', meters: 185, icon: '🗼' },
  { id: 'l_vaalserberg', name: 'de Vaalserberg', meters: 322, icon: '⛰️' },
  { id: 'l_everest', name: 'de Mount Everest', meters: 8_849, icon: '🏔️' },
  { id: 'l_iss', name: 'het ISS', meters: 408_000, icon: '🛰️' },
  { id: 'l_maan', name: 'de Maan', meters: 384_400_000, icon: '🌕' },
  { id: 'l_zon', name: 'de Zon', meters: 1.496e11, icon: '☀️' },
  { id: 'l_pluto', name: 'Pluto', meters: 5.9e12, icon: '🪐' },
  { id: 'l_proxima', name: 'Proxima Centauri', meters: 4.0e16, icon: '✨' },
  { id: 'l_melkweg', name: 'de overkant van de Melkweg', meters: 9.5e20, icon: '🌌' },
  { id: 'l_heelal', name: 'de rand van het heelal', meters: 4.4e26, icon: '🔭' },
];

export function pileMeters(paraaf: number) {
  return paraaf * SHEET_M;
}

export function fmtMeters(m: number): string {
  const nl = (x: number, d = 1) => x.toLocaleString('nl-NL', { maximumFractionDigits: d });
  if (m < 0.01) return `${nl(m * 1000, 1)} mm`;
  if (m < 1) return `${nl(m * 100, 0)} cm`;
  if (m < 1000) return `${nl(m, 1)} m`;
  if (m < 1e9) return `${nl(m / 1000, 0)} km`;
  if (m < 9.46e15) return `${nl(m / 1.496e11, 2)} AE`;
  return `${(m / 9.46e15).toLocaleString('nl-NL', { maximumSignificantDigits: 3 })} lichtjaar`;
}

/** Hoogste bereikte landmark + de volgende. */
export function landmarkProgress(m: number) {
  let reached: Landmark | null = null;
  for (const l of LANDMARKS) if (m >= l.meters) reached = l;
  const next = LANDMARKS.find((l) => l.meters > m) ?? null;
  return { reached, next };
}
