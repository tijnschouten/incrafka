import type { GeneratorDef } from '../engine/types';

// Latere fases groeien steiler in prijs: anders loopt het eindspel té snel uit de klauwen.
const GROWTH: Record<number, number> = { 1: 1.18, 2: 1.22, 3: 1.22, 4: 1.22, 5: 1.25 };
// Overleggen e.d. vallen buiten de lijn (geen begeleidingslimiet): die worden sneller duurder.
const FREE_GROWTH = 1.3;
const g = (d: Omit<GeneratorDef, 'growth'> & { growth?: number }): GeneratorDef => ({ growth: d.produces === 'overleg' || d.produces === 'kamerbrief' ? FREE_GROWTH : GROWTH[d.phase], ...d });

// De Archiefdelta: land is schaars. Polders kunnen alleen achter een dijk, dijken alleen achter Deltawerken.
// Zo kies je tussen uitbreiden (dijken, deltawerken) en vullen (polders, en fabrieken die ze sneller vullen).
export const POLDER_BASE = 5;
export const POLDERS_PER_DIJK = 3;
export const DIJK_BASE = 3;
export const DIJKEN_PER_DELTA = 2;
export const FABRIEK_BOOST = 0.2;
export const MAAN_BASE = 10;
export const MAAN_PER_OVERLEG = 5;

export const GENERATORS: GeneratorDef[] = [
  // ── Fase 1: Het Loket ──────────────────────────────────────────────
  g({ id: 'stagiair', fte: 1, name: 'Stagiair', plural: 'Stagiairs', icon: '🧑‍🎓', phase: 1, produces: 'paraaf', baseCost: 15, baseProd: 0.1, tender: 0,
    desc: 'Leert het vak. Zet voorzichtig een paraafje, vraagt daarna of het goed was.' }),
  g({ id: 'junior', fte: 1, name: 'Junior beleidsmedewerker', plural: 'Junior beleidsmedewerkers', icon: '🧑‍💼', phase: 1, produces: 'paraaf', baseCost: 100, baseProd: 1, tender: 0,
    desc: 'Enthousiast, gedreven, en heeft al drie mappen op de gedeelde schijf aangemaakt.' }),
  g({ id: 'nietmachine', fte: 1, name: 'Nietmachine-operator', plural: 'Nietmachine-operators', icon: '📎', phase: 1, produces: 'paraaf', baseCost: 1_100, baseProd: 8, tender: 8,
    desc: 'Gecertificeerd niveau 3. Nietjes altijd linksboven, onder een hoek van 45°.' }),
  g({ id: 'senior', fte: 1, name: 'Senior beleidsmedewerker', plural: 'Senior beleidsmedewerkers', icon: '👩‍💼', phase: 1, produces: 'paraaf', baseCost: 12_000, baseProd: 47, tender: 15,
    desc: 'Weet precies welk formulier bij welk formulier hoort. Heeft dat ook vastgelegd. In een formulier.' }),
  g({ id: 'teamleider', fte: 1, name: 'Teamleider', plural: 'Teamleiders', icon: '🗂️', phase: 1, produces: 'paraaf', baseCost: 130_000, baseProd: 260, tender: 20,
    desc: 'Zet de paraaf onder de paraaf. Verbindend leiderschap in optima forma.' }),

  // ── Fase 2: Het Overleg ────────────────────────────────────────────
  g({ id: 'werkgroep', fte: 3, name: 'Werkgroep', plural: 'Werkgroepen', icon: '👥', phase: 2, produces: 'overleg', baseCost: 25_000, baseProd: 1, tender: 25,
    desc: 'Komt wekelijks bijeen. Agenda: de agenda.' }),
  g({ id: 'afdeling', fte: 4, name: 'Afdeling Paraafzaken', plural: 'Afdelingen Paraafzaken', icon: '🏢', phase: 2, produces: 'paraaf', baseCost: 1_400_000, baseProd: 1_400, tender: 30,
    desc: 'Een volledige afdeling, met eigen koffiepot, toegewijd aan het vak.' }),
  g({ id: 'stuurgroep', fte: 4, name: 'Stuurgroep', plural: 'Stuurgroepen', icon: '🧭', phase: 2, produces: 'overleg', baseCost: 400_000, baseProd: 6, tender: 30,
    desc: 'Stuurt de werkgroep. Wordt zelf gestuurd door de agenda van de voorzitter.' }),
  g({ id: 'klankbord', fte: 6, name: 'Klankbordgroep voor de Stuurgroep', plural: 'Klankbordgroepen', icon: '🔊', phase: 2, produces: 'overleg', baseCost: 5_000_000, baseProd: 35, tender: 40,
    desc: 'Geeft gevraagd en ongevraagd advies. Vooral ongevraagd.' }),
  g({ id: 'directie', fte: 12, name: 'Directie Stempelbeleid', plural: 'Directies Stempelbeleid', icon: '🏛️', phase: 2, produces: 'paraaf', baseCost: 20_000_000, baseProd: 7_800, tender: 40,
    desc: 'Bepaalt de kaders waarbinnen gestempeld mag worden. Dat zijn ruime kaders.' }),
  g({ id: 'vooroverleg', fte: 8, name: 'Vooroverleg voor het Overleg', plural: 'Vooroverleggen', icon: '☕', phase: 2, produces: 'overleg', baseCost: 60_000_000, baseProd: 200, tender: 50,
    desc: 'Zodat er tijdens het overleg niets meer overlegd hoeft te worden. Dat gebeurt dan alsnog.' }),

  // ── Fase 3: Het Programma ──────────────────────────────────────────
  g({ id: 'dg', fte: 30, name: 'Directoraat-Generaal Formulieren', plural: "DG's Formulieren", icon: '🏯', phase: 3, produces: 'paraaf', baseCost: 330_000_000, baseProd: 44_000, tender: 60,
    desc: 'Generaal in de zin van: over álles gaat een formulier.' }),
  g({ id: 'kwartiermaker', fte: 1, name: 'Kwartiermaker', plural: 'Kwartiermakers', icon: '🚩', phase: 3, produces: 'kamerbrief', baseCost: 1_000_000_000, baseProd: 1, tender: 60,
    desc: 'Richt een programma in. Richt daarna een programma in om het programma in te richten.' }),
  g({ id: 'uitvoering', fte: 80, name: 'Uitvoeringsorganisatie', plural: 'Uitvoeringsorganisaties', icon: '🏭', phase: 3, produces: 'paraaf', baseCost: 5_100_000_000, baseProd: 260_000, tender: 70,
    desc: 'Voert uit. Met verve. Op basis van een uitvoeringstoets van de uitvoeringstoets.' }),
  g({ id: 'programmadirectie', fte: 10, name: 'Programmadirectie', plural: 'Programmadirecties', icon: '📋', phase: 3, produces: 'kamerbrief', baseCost: 15_000_000_000, baseProd: 6, tender: 75,
    desc: 'Tijdelijk ingesteld voor een periode van onbepaalde tijd.' }),
  g({ id: 'agentschap', fte: 200, name: 'Agentschap voor Agentschappen', plural: 'Agentschappen', icon: '🕴️', phase: 3, produces: 'paraaf', baseCost: 75_000_000_000, baseProd: 1_600_000, tender: 80,
    desc: 'Coördineert alle agentschappen, inclusief zichzelf.' }),
  g({ id: 'idc', fte: 20, name: 'Interdepartementale Commissie', plural: 'Interdepartementale Commissies', icon: '🤝', phase: 3, produces: 'kamerbrief', baseCost: 200_000_000_000, baseProd: 35, tender: 90,
    desc: 'Alle departementen aan tafel. Over de tafel wordt nog overlegd.' }),
  g({ id: 'zelfvergaderzaal', fte: 0, name: 'Zelfvergaderende Vergaderzaal', plural: 'Zelfvergaderende Vergaderzalen', icon: '🪑', phase: 3, produces: 'kamerbrief', baseCost: 3_000_000_000_000, baseProd: 200, tender: 100,
    desc: 'De stoelen zijn zo gewend aan overleggen dat ze het nu zelf doen. Efficiënt!' }),

  // ── Fase 4: De Archiefdelta ────────────────────────────────────────
  g({ id: 'loket', fte: 400, name: 'Digitaal Loket (bij voorkeur op papier)', plural: 'Digitale Loketten', icon: '🖥️', phase: 4, produces: 'paraaf', baseCost: 1e12, baseProd: 1e7, tender: 100,
    desc: 'Volledig digitaal. Wel even uitprinten, ondertekenen, inscannen en per post opsturen.' }),
  g({ id: 'archiefpolder', fte: 0, name: 'Archiefpolder', plural: 'Archiefpolders', icon: '🌾', phase: 4, produces: 'archief', costRes: 'archief', baseCost: 0.1, baseProd: 0.001, tender: 110, land: { by: 'dossierdijk', base: POLDER_BASE, per: POLDERS_PER_DIJK },
    desc: 'Drooggelegd land, volgezet met rijdende archiefkasten. Typisch Hollandse oplossing.' }),
  g({ id: 'terugwerkend', fte: 800, name: 'Afdeling Terugwerkende Kracht', plural: 'Afdelingen Terugwerkende Kracht', icon: '⏳', phase: 4, produces: 'paraaf', baseCost: 1.4e13, baseProd: 6.5e7, tender: 110,
    desc: 'Parafeert formulieren die gisteren al afgehandeld hadden moeten zijn. Met succes.' }),
  g({ id: 'dossierdijk', fte: 0, name: 'Dijk van Dossiers', plural: 'Dijken van Dossiers', icon: '🧱', phase: 4, produces: 'archief', costRes: 'archief', baseCost: 2, baseProd: 0.012, tender: 120, land: { by: 'deltawerk', base: DIJK_BASE, per: DIJKEN_PER_DELTA },
    desc: 'Opgebouwd uit ordners met afgehandelde zaken. Houdt het water én de wachtrij tegen.' }),
  g({ id: 'formulierfabriek', fte: 0, name: 'Formulierfabriek', plural: 'Formulierfabrieken', icon: '🏗️', phase: 4, produces: 'archief', costRes: 'archief', baseCost: 40, baseProd: 0, tender: 130, boosts: { ids: ['archiefpolder', 'dossierdijk', 'deltawerk', 'maanpolder', 'zonnestelsel'], pct: FABRIEK_BOOST },
    desc: 'Produceert formulieren om de productie van formulieren aan te vragen. Daarmee loopt al je archief sneller vol.' }),
  g({ id: 'deltawerk', fte: 0, name: 'Deltawerken voor Papierstromen', plural: 'Deltawerken', icon: '🌊', phase: 4, produces: 'archief', costRes: 'archief', baseCost: 800, baseProd: 2, tender: 140,
    desc: 'Beheerst de papierstroom met sluizen, stuwen en een ingenieus systeem van postvakjes.' }),

  // ── Fase 5: Bureaucratische Singulariteit ─────────────────────────
  g({ id: 'kwantum', fte: 0, name: 'Kwantumparafeerder', plural: 'Kwantumparafeerders', icon: '⚛️', phase: 5, produces: 'paraaf', baseCost: 1e19, baseProd: 1e11, tender: 150,
    desc: 'Parafeert in superpositie: tegelijk goedgekeurd én in behandeling.' }),
  g({ id: 'maanpolder', fte: 0, name: 'Inpoldering van de Maan', plural: 'Maanpolders', icon: '🌕', phase: 5, produces: 'archief', costRes: 'archief', baseCost: 50_000, baseProd: 80, tender: 160, land: { by: 'zonnestelsel', base: MAAN_BASE, per: MAAN_PER_OVERLEG },
    desc: 'Eerst een dijk om de Zee der Stilte. Daarna een gemaal. Daarna archiefkasten.' }),
  g({ id: 'dyson', fte: 0, name: 'Dyson-sfeer van Ordners', plural: 'Dyson-sferen', icon: '☀️', phase: 5, produces: 'paraaf', baseCost: 1e23, baseProd: 1e13, tender: 170,
    desc: 'Vangt alle zonne-energie op om de printers draaiende te houden. Rug-etiketten op alfabet.' }),
  g({ id: 'zonnestelsel', fte: 0, name: 'Interplanetair Afstemmingsoverleg', plural: 'Interplanetaire Overleggen', icon: '🪐', phase: 5, produces: 'archief', costRes: 'archief', baseCost: 1e7, baseProd: 1e4, tender: 180,
    desc: 'Mars, Jupiter en Saturnus aan tafel. Pluto mag weer meedoen, als toehoorder.' }),
  g({ id: 'singulariteit', fte: 0, name: 'Bureaucratische Singulariteit', plural: 'Singulariteiten', icon: '🕳️', phase: 5, produces: 'paraaf', baseCost: 1e29, baseProd: 1e16, tender: 200,
    desc: 'Een formulier zo compleet dat zelfs licht er niet meer onderuit komt.' }),
  g({ id: 'multiversum', fte: 0, name: 'Multiversum-brede Stuurgroep', plural: 'Multiversum-stuurgroepen', icon: '🌌', phase: 5, produces: 'paraaf', baseCost: 1e34, baseProd: 1e19, tender: 240,
    desc: 'In elk parallel universum hetzelfde overleg. In één ervan is de koffie lekker.' }),
];

export const GEN_BY_ID: Record<string, GeneratorDef> = Object.fromEntries(GENERATORS.map((d) => [d.id, d]));
