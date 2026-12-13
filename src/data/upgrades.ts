import type { GameState, UpgradeDef } from '../engine/types';
import { POST_UPGRADES } from './inbox';

const earned = (n: number) => (s: GameState) => s.resRun.paraaf >= n;
const phase = (p: number) => (s: GameState) => s.phase >= p;
const has = (id: string) => (s: GameState) => !!s.upgrades[id];

// ── De Innovatieboom ──────────────────────────────────────────────────
// Elke innovatie vraagt eerst andere innovaties (`requires`), soms uit een andere tak of een tool.
// Je ziet een innovatie pas als je minstens één van de vereisten hebt; de rest blijft een vraagteken.
// Sommige vragen ook een functie (`rank`): daarvoor heb je het mandaat nog niet.

export const INNOVATION_BRANCHES = [
  { id: 'loket', name: 'Het Loket', icon: '🖋️', desc: 'Sterker stempelen' },
  { id: 'personeel', name: 'Personeel', icon: '🧑‍💼', desc: 'Productievere medewerkers' },
  { id: 'organisatie', name: 'Organisatie', icon: '🏢', desc: 'Meer begeleidingsruimte' },
  { id: 'post', name: 'Postkamer', icon: '📬', desc: 'Meer en snellere post' },
  { id: 'overleg', name: 'Overleg & Programma', icon: '☕', desc: 'Overleggen, notulen en Kamerbrieven' },
  { id: 'archief', name: 'Archief & Kosmos', icon: '🌊', desc: 'Archiveren tot aan de sterren' },
] as const;

const P5 = { unlock: phase(5), lockText: 'Vereist fase 5' };

// ── Het Loket ──
const clickUpgrades: UpgradeDef[] = [
  { id: 'k_tweedestempel', branch: 'loket', name: 'Tweede Stempel', desc: 'Stempels 2× zo krachtig.', flavor: 'Eén voor de linkerhand, één voor de linkerhand.', kind: 'klik', cost: { paraaf: 50 }, unlock: (s) => s.stats.clicks >= 10, effects: [{ t: 'click', x: 2 }] },
  { id: 'k_inktkussen', branch: 'loket', requires: ['k_tweedestempel'], name: 'Inktkussen XL', desc: 'Stempels 3× zo krachtig.', flavor: 'Rijksrood. Goedgekeurd door de inktcommissie.', kind: 'klik', cost: { paraaf: 400 }, effects: [{ t: 'click', x: 3 }] },
  { id: 'k_doorslag', branch: 'loket', requires: ['k_inktkussen'], name: 'Doorslagpapier', desc: 'Elke stempel levert ook 2% van je paraafjes/s op.', flavor: 'Eén keer stempelen, drie keer archiveren.', kind: 'klik', cost: { paraaf: 5_000 }, effects: [{ t: 'clickPps', pct: 0.02 }] },
  { id: 'k_dubbel', branch: 'loket', requires: ['k_doorslag'], rank: 2, name: 'Stempel met Dubbele Ontgrendeling', desc: 'Stempels 5× zo krachtig.', flavor: 'Veiligheid voorop. Twee handelingen per handeling.', kind: 'klik', cost: { paraaf: 60_000 }, effects: [{ t: 'click', x: 5 }] },
  { id: 'k_carbon', branch: 'loket', requires: ['k_dubbel', 'i_excel'], name: 'Carbonpapier 2.0', desc: 'Elke stempel levert nog eens 3% van je paraafjes/s op.', flavor: 'Nu ook in de cloud. Een papieren cloud.', kind: 'klik', cost: { paraaf: 3_000_000 }, effects: [{ t: 'clickPps', pct: 0.03 }] },
  { id: 'k_ergo', branch: 'loket', requires: ['k_carbon'], rank: 8, name: 'Ergonomische Stempel (Arbo-goedgekeurd)', desc: 'Stempels 10× zo krachtig.', flavor: 'Met polssteun, nekmassage en een eigen bedrijfsarts.', kind: 'klik', cost: { paraaf: 1e9 }, effects: [{ t: 'click', x: 10 }] },
  { id: 'k_drievoud', branch: 'loket', requires: ['k_ergo', 't_kantlijn_1'], name: 'Formulier in Drievoud', desc: 'Volledig afgestempelde formulieren leveren 3× zo veel bonus op.', flavor: 'Origineel, kopie, en een kopie van de kopie voor het archief.', kind: 'klik', cost: { paraaf: 5e10 }, effects: [{ t: 'formBonus', x: 3 }] },
  { id: 'k_kwantum', branch: 'loket', requires: ['k_drievoud'], ...P5, name: 'Kwantumstempel', desc: 'Elke stempel levert nog eens 5% van je paraafjes/s op.', flavor: 'Stempelt alle formulieren in alle universa tegelijk.', kind: 'klik', cost: { paraaf: 1e17 }, effects: [{ t: 'clickPps', pct: 0.05 }] },
];

// ── Personeel ──
const personeel: UpgradeDef[] = [
  { id: 'i_koffie', branch: 'personeel', name: 'Koffieautomaat op Elke Verdieping', desc: 'Alle productie 1,5×.', flavor: 'Investering in het belangrijkste werkoverleg van de dag.', kind: 'innovatie', cost: { paraaf: 300 }, unlock: (s) => (s.gens.stagiair ?? 0) >= 1, effects: [{ t: 'all', x: 1.5 }] },
  { id: 'i_flexplek', branch: 'personeel', requires: ['i_koffie'], name: 'Flexplekkenbeleid', desc: 'Stagiairs en Juniors 3× zo productief.', flavor: 'Iedereen een vaste flexplek.', kind: 'innovatie', cost: { paraaf: 2_500 }, effects: [{ t: 'gen', id: 'stagiair', x: 3 }, { t: 'gen', id: 'junior', x: 3 }] },
  { id: 'i_postvak', branch: 'personeel', requires: ['i_flexplek', 'p_1'], name: 'Postvakje IN, Postvakje UIT', desc: 'Alle productie 2×.', flavor: 'En een postvakje "IN BEHANDELING". Dat is het grootste.', kind: 'innovatie', cost: { paraaf: 15_000 }, effects: [{ t: 'all', x: 2 }] },
  { id: 'i_excel', branch: 'personeel', requires: ['i_postvak', 'k_doorslag'], name: 'Excel-macro (versie_DEFINITIEF_v3_echt)', desc: 'Fase 1-medewerkers 3× zo productief.', flavor: 'Niemand weet hoe hij werkt. Niemand durft hem aan te raken.', kind: 'innovatie', cost: { paraaf: 150_000 }, effects: [{ t: 'phaseGen', phase: 1, x: 3 }] },
  { id: 'i_synergie2', branch: 'personeel', requires: ['i_excel', 'o_plat'], name: 'Lijn en Staf Verbonden', desc: 'Teamleiders +2% per Senior; Seniors +2% per Junior.', flavor: 'Een organogram met meer lijntjes dan vakjes.', kind: 'innovatie', cost: { paraaf: 3_000_000 }, effects: [{ t: 'syn', id: 'teamleider', per: 'senior', pct: 0.02 }, { t: 'syn', id: 'senior', per: 'junior', pct: 0.02 }] },
  { id: 'i_lean', branch: 'personeel', requires: ['i_synergie2', 'i_agendatetris'], name: 'Lean-traject (14 maanden)', desc: 'Medewerkers 20% goedkoper.', flavor: 'Alle verspilling eruit. Behalve het traject zelf.', kind: 'innovatie', cost: { paraaf: 1e8, overleg: 20_000 }, effects: [{ t: 'cost', x: 0.8 }] },
  { id: 'i_agile', branch: 'personeel', requires: ['i_lean', 'o_loopbaan'], rank: 11, name: 'Agile-Waterval Hybride', desc: 'Fase 2- en 3-medewerkers 3× zo productief.', flavor: 'Sprints van twee jaar, met een stand-up van drie uur.', kind: 'innovatie', cost: { paraaf: 5e9, overleg: 500_000 }, effects: [{ t: 'phaseGen', phase: 2, x: 3 }, { t: 'phaseGen', phase: 3, x: 3 }] },
];

// ── Organisatie: meer begeleidingsruimte in de hiërarchie ──
const organisatie: UpgradeDef[] = [
  { id: 'o_assistent', branch: 'organisatie', rank: 1, name: 'Managementassistent', desc: 'Jij begeleidt 2 mensen extra direct.', flavor: 'Beheert je agenda, je mail en stiekem ook de afdeling.', kind: 'innovatie', cost: { paraaf: 1_000 }, effects: [{ t: 'spanYou', add: 2 }] },
  { id: 'o_plat', branch: 'organisatie', requires: ['o_assistent'], rank: 3, name: 'Platte Organisatie', desc: 'Elke leidinggevende begeleidt 1 persoon meer.', flavor: 'We schrappen een managementlaag. En richten twee coördinatielagen op.', kind: 'innovatie', cost: { paraaf: 30_000 }, effects: [{ t: 'span', add: 1 }] },
  { id: 'o_zelfsturend', branch: 'organisatie', requires: ['o_plat', 'i_flexplek'], rank: 5, name: 'Zelfsturende Teams', desc: 'Elke leidinggevende begeleidt 2 personen meer.', flavor: 'De teams sturen zichzelf. De teamleider stuurt een mail dat ze dat goed doen.', kind: 'innovatie', cost: { paraaf: 1_000_000 }, effects: [{ t: 'span', add: 2 }] },
  { id: 'o_matrix', branch: 'organisatie', requires: ['o_zelfsturend', 'i_synergie1'], rank: 8, name: 'Matrixorganisatie', desc: 'Alle begeleidingsruimte ×2. Iedereen heeft voortaan twee leidinggevenden.', flavor: 'Lijn én project. Dus ook twee functioneringsgesprekken per jaar.', kind: 'innovatie', cost: { paraaf: 5e7 }, effects: [{ t: 'spanMult', x: 2 }] },
  { id: 'o_loopbaan', branch: 'organisatie', requires: ['o_matrix'], rank: 8, name: 'Loopbaanpad met Versnelde Doorgroei', desc: 'Functie-eisen voor doorgroeien 30% lager (paraafjes én resultaten).', flavor: 'Elke maand een nieuwe titel, elk jaar dezelfde stoel.', kind: 'innovatie', cost: { paraaf: 2e8 }, effects: [{ t: 'rankCost', x: 0.7 }] },
  { id: 'o_agile', branch: 'organisatie', requires: ['o_loopbaan', 't_vliegwiel_0'], name: 'Agile Werken (Tribes, Squads & Chapters)', desc: 'Alle begeleidingsruimte ×3.', flavor: 'De tribe heeft een stand-up over de retro van de refinement.', kind: 'innovatie', cost: { paraaf: 3e12, kamerbrief: 5_000 }, effects: [{ t: 'spanMult', x: 3 }] },
  { id: 'o_holacratie', branch: 'organisatie', requires: ['o_agile'], rank: 14, name: 'Holacratie', desc: 'Alle begeleidingsruimte ×5. Niemand is de baas, dus iedereen kan onder iedereen.', flavor: 'Je rol is "Cirkel-Verbinder (lead link)". Het staat op je mok.', kind: 'innovatie', cost: { paraaf: 1e16, archief: 10 }, effects: [{ t: 'spanMult', x: 5 }] },
  { id: 'o_kwantum', branch: 'organisatie', requires: ['o_holacratie'], ...P5, name: 'Kwantum-organogram', desc: 'Alle begeleidingsruimte ×1000. Iedereen rapporteert aan iedereen, tegelijk.', flavor: 'Het organogram verandert zodra je ernaar kijkt. Daarom kijkt niemand.', kind: 'innovatie', cost: { paraaf: 1e21, archief: 1e5 }, effects: [{ t: 'spanMult', x: 1000 }] },
];

// ── Overleg & Programma ──
const overleg: UpgradeDef[] = [
  { id: 'i_agendatetris', branch: 'overleg', rank: 3, name: 'Agenda-Tetris', desc: 'Overleggen 2× zo snel.', flavor: 'Vrijdagmiddag 16:45 is ook gewoon een tijdslot.', kind: 'innovatie', cost: { paraaf: 200_000, overleg: 100 }, effects: [{ t: 'res', res: 'overleg', x: 2 }] },
  { id: 'i_synergie1', branch: 'overleg', requires: ['i_agendatetris'], rank: 5, name: 'Integraal Samenwerken', desc: 'Stuurgroepen +3% per Werkgroep.', flavor: 'Iedereen werkt integraal met iedereen samen, integraal.', kind: 'innovatie', cost: { paraaf: 2_000_000, overleg: 1_000 }, effects: [{ t: 'syn', id: 'stuurgroep', per: 'werkgroep', pct: 0.03 }] },
  { id: 'i_vergeff', branch: 'overleg', requires: ['i_synergie1', 't_notabene_0'], name: 'Vergadering over Vergaderefficiëntie', desc: 'Overleggen 3× zo snel. Paraafjes 1,5×.', flavor: 'Conclusie: er moet vaker vergaderd worden over vergaderen.', kind: 'innovatie', cost: { paraaf: 3e7, overleg: 20_000 }, effects: [{ t: 'res', res: 'overleg', x: 3 }, { t: 'res', res: 'paraaf', x: 1.5 }] },
  { id: 'i_blockchain', branch: 'overleg', requires: ['i_vergeff', 'i_agile'], name: 'Blockchain-paraaf', desc: 'Alle productie 2×.', flavor: 'Elke paraaf onveranderlijk vastgelegd. Ook de foute. Vooral de foute.', kind: 'innovatie', cost: { paraaf: 5e11, kamerbrief: 2_000 }, effects: [{ t: 'all', x: 2 }] },
  { id: 'i_synergie3', branch: 'overleg', requires: ['i_vergeff'], rank: 12, name: 'Programmatisch Werken', desc: "Programmadirecties +3% per Kwartiermaker. IDC's +2% per Programmadirectie.", flavor: 'Het programma programmeert het programma.', kind: 'innovatie', cost: { paraaf: 1e11, kamerbrief: 500 }, effects: [{ t: 'syn', id: 'programmadirectie', per: 'kwartiermaker', pct: 0.03 }, { t: 'syn', id: 'idc', per: 'programmadirectie', pct: 0.02 }] },
  { id: 'i_beslisnota', branch: 'overleg', requires: ['i_synergie3', 't_luma_0'], rank: 13, name: 'Beslisnota met Beslisnota', desc: 'Kamerbrieven 2× zo snel.', flavor: 'Om te besluiten óf er besloten moet worden.', kind: 'innovatie', cost: { paraaf: 2e12, kamerbrief: 10_000 }, effects: [{ t: 'res', res: 'kamerbrief', x: 2 }] },
  { id: 'i_strategisch', branch: 'overleg', requires: ['i_blockchain', 'i_beslisnota'], name: 'Strategische Heroriëntatie', desc: 'Paraafjes 3×.', flavor: 'We gaan dezelfde kant op, maar dan strategisch.', kind: 'innovatie', cost: { paraaf: 5e13, kamerbrief: 50_000 }, effects: [{ t: 'res', res: 'paraaf', x: 3 }] },
];

// ── Archief & Kosmos ──
const archief: UpgradeDef[] = [
  { id: 'i_rijdend', branch: 'archief', rank: 14, name: 'Rijdende Archiefkasten met Cruise Control', desc: 'Archief 2× zo snel.', flavor: 'Rijden zelfstandig naar het juiste dossier. Soms naar Zeeland.', kind: 'innovatie', cost: { paraaf: 1e15, archief: 2 }, effects: [{ t: 'res', res: 'archief', x: 2 }] },
  { id: 'i_gemaal', branch: 'archief', requires: ['i_rijdend', 'i_strategisch'], name: 'Papiergemaal "Ir. D.F. Woudagemaal II"', desc: 'Archief 3× zo snel. Alle productie 1,5×.', flavor: 'Pompt dagelijks 4 miljoen ordners per uur de polder in.', kind: 'innovatie', cost: { paraaf: 5e16, archief: 100 }, effects: [{ t: 'res', res: 'archief', x: 3 }, { t: 'all', x: 1.5 }] },
  { id: 'i_synergie4', branch: 'archief', requires: ['i_gemaal'], name: 'Integraal Waterstaatkundig Archiefbeheer', desc: 'Dijken +3% per Archiefpolder. Deltawerken +2% per Dijk.', flavor: 'Alles hangt met alles samen. Vooral de ordners.', kind: 'innovatie', cost: { paraaf: 2e17, archief: 500 }, effects: [{ t: 'syn', id: 'dossierdijk', per: 'archiefpolder', pct: 0.03 }, { t: 'syn', id: 'deltawerk', per: 'dossierdijk', pct: 0.02 }] },
  { id: 'i_nederlandvol', branch: 'archief', requires: ['i_synergie4'], ...P5, name: 'Nationaal Programma Ruimte voor Archief', desc: 'Alle productie 3×.', flavor: 'Nederland is af. Nu de rest.', kind: 'innovatie', cost: { paraaf: 1e19, archief: 41_543 }, effects: [{ t: 'all', x: 3 }] },
  { id: 'i_lichtsnelheid', branch: 'archief', requires: ['i_nederlandvol', 'a_4'], name: 'Formulieren met Lichtsnelheid', desc: 'Fase 5-medewerkers 5× zo productief.', flavor: 'De relativistische tijdsdilatatie geeft ons wat extra ruimte op de termijnen.', kind: 'innovatie', cost: { paraaf: 1e24, archief: 1e6 }, effects: [{ t: 'phaseGen', phase: 5, x: 5 }] },
  { id: 'i_tijdruimte', branch: 'archief', requires: ['i_lichtsnelheid'], name: 'Ruimtelijke Ordening (letterlijk)', desc: 'Archief 10×. Paraafjes 5×.', flavor: 'Bestemmingsplan voor de Melkweg. Inspraakavond in de Andromedanevel.', kind: 'innovatie', cost: { paraaf: 1e30, archief: 1e9 }, effects: [{ t: 'res', res: 'archief', x: 10 }, { t: 'res', res: 'paraaf', x: 5 }] },
];

// ── Tools — met een knipoog naar onze eigen tools ─────────────────────
export const TOOL_LINES = [
  { id: 'notabene', name: 'NotaBeter', tagline: 'Notulen uit geluidsopnames', icon: '🎙️', phase: 2 },
  { id: 'kantlijn', name: 'Kanttekening', tagline: 'Samen schrijven, met AI in de marge', icon: '🖊️', phase: 2 },
  { id: 'stemband', name: 'Stemvork', tagline: 'Live transcriptie van debatten', icon: '🗣️', phase: 3 },
  { id: 'luma', name: 'LAMA', tagline: 'Dataplatform & dashboards', icon: '🦙', phase: 3 },
  { id: 'vliegwiel', name: 'Tandwiel', tagline: 'Zelf tools bouwen, zonder aanbesteding', icon: '⚙️', phase: 3 },
] as const;

const tool = (line: string, tier: number, u: Omit<UpgradeDef, 'kind' | 'line' | 'id' | 'requires'> & { id?: string }): UpgradeDef => ({
  id: `t_${line}_${tier}`,
  kind: 'tool',
  line,
  requires: tier > 0 ? [`t_${line}_${tier - 1}`] : [],
  ...u,
});

const toolUpgrades: UpgradeDef[] = [
  // NotaBeter
  tool('notabene', 0, { name: 'NotaBeter', desc: 'Zet overleg automatisch om in notulen (10% van overleg/s). Notulen versnellen overleg.', flavor: 'Luistert mee. Schrijft mee. Vat samen: "Er is overlegd."', cost: { overleg: 300 }, unlock: phase(2), effects: [{ t: 'notabene', x: 1 }] }),
  tool('notabene', 1, { name: 'NotaBeter notuleert ook de stiltes', desc: 'Notulen 3×.', flavor: '"[14:02–14:19: stilte. Instemmend, zo lijkt het.]"', cost: { overleg: 5_000, notulen: 200 }, effects: [{ t: 'notabene', x: 3 }] }),
  tool('notabene', 2, { name: 'NotaBeter notuleert het overleg over de notulen', desc: 'Notulen 3×. Overleg 2×.', flavor: 'Vaststelling van de notulen van de vaststelling van de notulen.', cost: { overleg: 100_000, notulen: 5_000 }, effects: [{ t: 'notabene', x: 3 }, { t: 'res', res: 'overleg', x: 2 }] }),
  tool('notabene', 3, { name: 'Notulen van Notulen', desc: 'Notulen versterken zichzelf (recursief).', flavor: 'Het verslag heeft nu een verslag. Dat verslag ook.', cost: { overleg: 5e6, notulen: 200_000 }, effects: [{ t: 'notulenRecursion' }] }),
  tool('notabene', 4, { name: 'NotaBeter notuleert overleggen die nog moeten plaatsvinden', desc: 'Notulen 10×. Offline-voortgang tot 4 uur.', flavor: 'Scheelt een hoop vergaderen. Hoewel… we vergaderen er toch maar even over.', cost: { overleg: 1e9, notulen: 5e7 }, effects: [{ t: 'notabene', x: 10 }, { t: 'offline', hours: 4 }] }),

  // Kanttekening
  tool('kantlijn', 0, { name: 'Kanttekening', desc: 'Een AI-collega zet 2 stempels per seconde in de kantlijn.', flavor: 'Samen aan één document. Iedereen tegelijk. In de marge.', cost: { paraaf: 200_000, overleg: 200 }, unlock: phase(2), effects: [{ t: 'autoClick', perSec: 2 }] }),
  tool('kantlijn', 1, { name: 'Opmerking op Opmerking', desc: 'Stempels 3×. AI-collega +3 stempels/s.', flavor: '"Eens met de opmerking van de opmerking hierboven."', cost: { paraaf: 5_000_000, overleg: 5_000 }, effects: [{ t: 'click', x: 3 }, { t: 'autoClick', perSec: 3 }] }),
  tool('kantlijn', 2, { name: 'Kanttekening breder dan het document', desc: 'Stempels leveren extra 3% van paraafjes/s op.', flavor: 'Het document is nu een voetnoot van de opmerkingen.', cost: { paraaf: 1e9, notulen: 5_000 }, effects: [{ t: 'clickPps', pct: 0.03 }] }),
  tool('kantlijn', 3, { name: 'Het document bestaat alleen nog uit kantlijn', desc: 'AI-collega +10 stempels/s. Stempels 5×.', flavor: 'Puur commentaar. Eindelijk geen afleiding meer door inhoud.', cost: { paraaf: 1e13, kamerbrief: 20_000 }, effects: [{ t: 'autoClick', perSec: 10 }, { t: 'click', x: 5 }] }),
  tool('kantlijn', 4, { name: 'Kanttekening heeft een eigen Kanttekening', desc: 'Stempels leveren extra 10% van paraafjes/s op.', flavor: 'De AI geeft feedback op zijn eigen feedback. En is het er grotendeels mee eens.', cost: { paraaf: 1e18, archief: 1_000 }, effects: [{ t: 'clickPps', pct: 0.1 }] }),

  // Stemvork
  tool('stemband', 0, { name: 'Stemvork', desc: 'Spontane Kamervragen verschijnen 50% vaker en duren langer.', flavor: 'Live transcriptie van het debat. De vraag staat er al voordat het Kamerlid uitgesproken is.', cost: { kamerbrief: 100 }, unlock: phase(3), effects: [{ t: 'eventFreq', x: 1.5 }] }),
  tool('stemband', 1, { name: 'Stemvork vangt Kamervragen automatisch op', desc: 'Spontane Kamervragen worden automatisch beantwoord.', flavor: 'Antwoord gereed binnen 3 seconden. Termijn: 3 weken. We wachten dus nog even.', cost: { kamerbrief: 2_000, notulen: 50_000 }, effects: [{ t: 'eventAuto' }] }),
  tool('stemband', 2, { name: 'Stemvork transcribeert het gemompel in de wandelgangen', desc: 'Event-bonussen 2× zo sterk.', flavor: '"…zei hij echt dat de motie…" — volledig doorzoekbaar.', cost: { kamerbrief: 50_000 }, effects: [{ t: 'eventPower', x: 2 }] }),
  tool('stemband', 3, { name: 'Stemvork transcribeert debatten vóórdat ze plaatsvinden', desc: 'Kamerbrieven 5×. Events 2× zo vaak.', flavor: 'Het verslag is af. Het debat kan nu eigenlijk vervallen.', cost: { kamerbrief: 2e6, archief: 50 }, effects: [{ t: 'res', res: 'kamerbrief', x: 5 }, { t: 'eventFreq', x: 2 }] }),
  tool('stemband', 4, { name: 'Stemvork transcribeert de gedachten van het Kamerlid', desc: 'Alle productie 5×.', flavor: 'Opvallend veel gedachten over de lunch.', cost: { kamerbrief: 1e9, archief: 1e6 }, effects: [{ t: 'all', x: 5 }] }),

  // LAMA
  tool('luma', 0, { name: 'LAMA', desc: 'Opent het LAMA-dashboard. Alle productie +1% per gekochte upgrade (dashboard).', flavor: 'Datagedreven werken. Eindelijk zien we hoeveel we stempelen.', cost: { kamerbrief: 250 }, unlock: phase(3), effects: [{ t: 'tabLuma' }, { t: 'luma', add: 1 }] }),
  tool('luma', 1, { name: 'Dashboard over het Aantal Dashboards', desc: 'Dashboard-bonus 2×.', flavor: 'KPI: aantal KPI\'s. Doel: meer.', cost: { kamerbrief: 5_000, overleg: 1e6 }, effects: [{ t: 'luma', add: 1 }] }),
  tool('luma', 2, { name: 'Datagedreven Besluit om Meer Data te Verzamelen', desc: 'Kamerbrieven 3×. Dashboard-bonus +1.', flavor: 'De data wees uit dat er te weinig data was. Helder.', cost: { kamerbrief: 100_000 }, effects: [{ t: 'res', res: 'kamerbrief', x: 3 }, { t: 'luma', add: 1 }] }),
  tool('luma', 3, { name: 'Realtime Dashboard van de Archiefdelta', desc: 'Archief 3×. Resource-bonussen 1,5× sterker.', flavor: 'Je kunt nu live zien hoe Nederland onder de ordners verdwijnt. Groene pijltjes!', cost: { kamerbrief: 5e6, archief: 200 }, effects: [{ t: 'res', res: 'archief', x: 3 }, { t: 'resBoost', x: 1.5 }] }),
  tool('luma', 4, { name: 'Het Dashboard dat Zichzelf Bekijkt', desc: 'Dashboard-bonus +3.', flavor: 'Bezoekersaantallen: oneindig. Allemaal van zichzelf.', cost: { kamerbrief: 5e8, archief: 1e5 }, effects: [{ t: 'luma', add: 3 }] }),

  // Tandwiel
  tool('vliegwiel', 0, { name: 'Tandwiel', desc: 'Wervingen, aanbestedingen en compliance-trajecten duren 75% korter.', flavor: 'Zelf bouwen in weken in plaats van inkopen in jaren. De inkoopafdeling is er nog stil van.', cost: { kamerbrief: 150, paraaf: 1e9 }, unlock: phase(3), effects: [{ t: 'tender', x: 0.25 }] }),
  tool('vliegwiel', 1, { name: 'Tandwiel draait op toeren', desc: 'Vacatures en aanbestedingen starten vanzelf en duren nog eens 80% korter.', flavor: 'De bezwaartermijn loopt nog, maar het vliegwiel draait gewoon door.', cost: { kamerbrief: 3_000 }, effects: [{ t: 'tenderAuto' }, { t: 'tender', x: 0.2 }] }),
  tool('vliegwiel', 2, { name: 'Tandwiel bouwt zelf medewerkers', desc: 'Tandwiel werft zelf medewerkers in jouw lagen, van een eigen budget (25% van je productie, extra). Kost jou niets.', flavor: 'Een tool die tools bouwt die medewerkers bouwen. HR is geïnformeerd (via een tool).', cost: { kamerbrief: 40_000, notulen: 1e6 }, effects: [{ t: 'autobuy', what: 'gens' }] }),
  tool('vliegwiel', 3, { name: 'Tandwiel Innovatielab', desc: 'Innovaties in de Innovatieboom 25% goedkoper. Alle productie 2×.', flavor: 'Van idee naar livegang in 0,3 seconden. Inclusief DPIA.', cost: { kamerbrief: 1e6, archief: 20 }, effects: [{ t: 'upgradeCost', kind: 'innovatie', x: 0.75 }, { t: 'all', x: 2 }] }),
  tool('vliegwiel', 4, { name: 'Tandwiel levert stroom aan het ministerie', desc: 'Alle productie 3×. Medewerkers 25% goedkoper.', flavor: 'Het draait zo hard dat het hele gebouw er op loopt. Groene energie, eigen beheer.', cost: { kamerbrief: 1e8, archief: 5e4 }, effects: [{ t: 'all', x: 3 }, { t: 'cost', x: 0.75 }] }),
];

// ── Digitale autonomie ────────────────────────────────────────────────
const auto = (tier: number, u: Omit<UpgradeDef, 'kind' | 'line' | 'id' | 'requires'>): UpgradeDef => ({
  id: `a_${tier}`,
  kind: 'autonomie',
  line: 'autonomie',
  requires: tier > 0 ? [`a_${tier - 1}`] : [],
  ...u,
});

const autonomie: UpgradeDef[] = [
  auto(0, { name: 'Server in de Kelder', desc: 'Afhankelijkheid −15%.', flavor: 'Naast de fietsenstalling. Draait op een verlengsnoer uit de kantine.', cost: { paraaf: 50_000 }, unlock: earned(10_000), effects: [{ t: 'dep', add: -15 }] }),
  auto(1, { name: 'Open-source Kantoorpakket', desc: 'Afhankelijkheid −15%. Overleg +50%.', flavor: 'De knoppen zitten net ergens anders. Daar is een werkgroep voor.', cost: { paraaf: 2_000_000, overleg: 2_000 }, unlock: phase(2), effects: [{ t: 'dep', add: -15 }, { t: 'res', res: 'overleg', x: 1.5 }] }),
  auto(2, { name: 'Rijks-Polder-Cloud', desc: 'Afhankelijkheid −20%. Geen storingen meer.', flavor: 'Op eigen bodem, onder zeeniveau, met uitzicht op een koe.', cost: { paraaf: 5e9, notulen: 20_000 }, unlock: phase(3), effects: [{ t: 'dep', add: -20 }, { t: 'noOutage' }] }),
  auto(3, { name: 'Eigen Glasvezel onder de Afsluitdijk', desc: 'Afhankelijkheid −20%. Kamerbrieven 2×.', flavor: 'Latency: 0,2 ms. Uitzicht: IJsselmeer.', cost: { paraaf: 1e13, kamerbrief: 30_000 }, unlock: phase(3), effects: [{ t: 'dep', add: -20 }, { t: 'res', res: 'kamerbrief', x: 2 }] }),
  auto(4, { name: 'Soeverein Rijksinternet', desc: 'Afhankelijkheid −15%. Alle productie 2×.', flavor: 'Alle websites zijn nu .rijk. Er zijn drie websites.', cost: { paraaf: 1e17, archief: 300 }, unlock: phase(4), effects: [{ t: 'dep', add: -15 }, { t: 'all', x: 2 }] }),
  auto(5, { name: 'Het Ministerie als Autonome Micronatie', desc: 'Afhankelijkheid −10%. Alle productie 3×.', flavor: 'Eigen paspoort, eigen volkslied (instrumentaal, het is nog in consultatie).', cost: { paraaf: 1e22, archief: 1e6 }, unlock: phase(5), effects: [{ t: 'dep', add: -10 }, { t: 'all', x: 3 }] }),
  auto(6, { name: 'Eigen Natuurwetten', desc: 'Afhankelijkheid −5% (= volledig autonoom). Alle productie 5×.', flavor: 'Zwaartekracht is nu een beleidskeuze. Terugwerkende kracht ook.', cost: { paraaf: 1e28, archief: 1e9 }, unlock: phase(5), effects: [{ t: 'dep', add: -5 }, { t: 'all', x: 5 }] }),
];

// ── Finale ────────────────────────────────────────────────────────────
export const FINALE_ID = 'finale';
const finale: UpgradeDef[] = [
  {
    id: FINALE_ID,
    name: 'Het Ultieme Formulier',
    desc: 'Dien het formulier in dat alle formulieren overbodig maakt.',
    flavor: 'Vooraf invullen in drievoud. Graag met paraaf van alle betrokkenen in alle universa.',
    kind: 'finale',
    cost: { paraaf: 1e46, archief: 5.1e10 },
    unlock: (s) => s.phase >= 5 && s.kabinetten >= 1,
    effects: [],
  },
];

// Verborgen: verdiend door het inwerkprogramma van je eerste stagiair (postvak), niet te koop.
const verdiend: UpgradeDef[] = [
  { id: 'x_inwerk', name: 'Inwerkprogramma Stagiairs', desc: 'Stagiairs zijn 3× zo productief.', flavor: 'Koffieautomaat, printercode, en waar de stempels liggen.', kind: 'klik', cost: {}, unlock: () => false, effects: [{ t: 'gen', id: 'stagiair', x: 3 }] },
];

// Diepere stappen in de boom zijn investeringen: daar spaar je voor (de startpunten blijven goedkoop).
// De eerste stappen (tot ~20.000) blijven goedkoop: het begin moet vlot lopen.
const TREE_COST = 3;
for (const u of [...clickUpgrades, ...personeel, ...organisatie, ...overleg, ...archief, ...POST_UPGRADES]) {
  if (u.requires?.length && u.cost.paraaf && u.cost.paraaf >= 20_000) u.cost = { ...u.cost, paraaf: u.cost.paraaf * TREE_COST };
}

export const UPGRADES: UpgradeDef[] = [...clickUpgrades, ...personeel, ...organisatie, ...overleg, ...archief, ...POST_UPGRADES, ...toolUpgrades, ...autonomie, ...finale, ...verdiend];
export const UPGRADE_BY_ID: Record<string, UpgradeDef> = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

export { has };
