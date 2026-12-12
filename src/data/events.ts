import type { GameState } from '../engine/types';

export interface EventDef {
  id: string;
  title: string;
  text: string;
  button: string;
  weight: number;
  good: boolean;
  /** Mag dit event nu verschijnen? */
  when: (s: GameState, dep: number) => boolean;
}

export const EVENTS: EventDef[] = [
  { id: 'kamervraag', title: 'Spontane Kamervraag!', text: 'Er is een Kamervraag gesteld. Snel, de beantwoording!', button: 'Beantwoorden (×7, 30 s)', weight: 5, good: true, when: () => true },
  { id: 'woo', title: 'Woo-verzoek binnengekomen', text: 'Een burger wil weten hoeveel paraafjes we zetten. Transparantie!', button: 'Openbaar maken', weight: 3, good: true, when: (s) => s.resRun.paraaf > 1_000 },
  { id: 'formulier', title: 'Zoekgeraakt formulier teruggevonden', text: 'Het lag achter de printer. Sinds 2009. Nog steeds geldig!', button: 'Alsnog afstempelen', weight: 3, good: true, when: () => true },
  { id: 'heidag', title: 'Heidag!', text: 'Op de hei, met flip-overs en een facilitator. De energie is voelbaar.', button: 'Post-its plakken (overleg ×10)', weight: 2, good: true, when: (s) => s.phase >= 2 },
  { id: 'kerst', title: 'Het Kerstpakket is er!', text: 'Met een duurzame theedoek, chocolade en een bonnetje voor nog een kerstpakket.', button: 'Uitpakken (×3, 60 s)', weight: 2, good: true, when: () => true },
  { id: 'gerucht', title: 'Gerucht: er komt een reorganisatie', text: 'Bij de koffieautomaat gaat het nergens anders over. Alle teams hebben al een nieuwe naam.', button: 'Bijpraten bij de koffie', weight: 1, good: true, when: (s) => s.phase >= 2 },
  { id: 'storing', title: 'MegaSoft-storing', text: 'Datacenter in een ver continent onbereikbaar. Productie gehalveerd. Een ticket aanmaken kan altijd.', button: 'Ticket aanmaken', weight: 3, good: false, when: (_s, dep) => dep > 40 },
  { id: 'voorwaarden', title: 'Gebruiksvoorwaarden gewijzigd', text: 'MegaSoft heeft de voorwaarden aangepast (pagina 1 van 214). Er is één knop.', button: 'Akkoord', weight: 2, good: false, when: (_s, dep) => dep > 60 },
];

export const EVENT_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
