// Namen voor het inzoombare organogram. Allemaal verzonnen; vast per onderdeel (zelfde nummer = zelfde naam).

const DG = ['Formulieren en Bijlagen', 'Termijnen en Verlengingen', 'Ruimte voor Wachttijden', 'Paraafbeleid', 'Stempelzaken', 'Kenmerken en Referenties', 'Integrale Afstemming', 'Toekomstbestendige Procedures', 'Papierstromen', 'Bezwaar en Beroep', 'Nadere Regels', 'Interne Externe Zaken', 'Lopende Zaken', 'Overige Zaken'];
const DIRECTIE = ['Stempelbeleid', 'Bijlagenbeheer', 'Kenmerkregistratie', 'Wachtrijmanagement', 'Inktvoorziening', 'Paraafkwaliteit', 'Nietjesstrategie', 'Formulierontwerp', 'Doorlooptijden', 'Afstemming en Coördinatie', 'Coördinatie van Afstemming', 'Kaders en Kaderstelling'];
const AFDELING = ['Paraafzaken', 'Bijlagen', 'Doorslagen', 'Kantlijnen', 'Ontvangstbevestigingen', 'Herinneringen', 'Tweede Herinneringen', 'Kopieën'];
const REGIO = ['Noord', 'Zuid', 'Oost', 'West', 'Midden', 'Buitenland', 'Overig', 'Nader te Bepalen'];
const TEAM = ['De Stempelaars', 'Inkt & Co', 'De Paraafjes', 'Team Nietje', 'Team Termijn', 'De Bijlagen', 'Kopje Koffie', 'Team Later', 'De Kantlijn', 'Team Agendapunt', 'De Doorslag', 'Team Even Afstemmen'];
const UITVOERING = ['Dienst Uitvoering Aanvragen (DUA)', 'Centraal Formulierenbureau (CFB)', 'Uitvoeringsinstituut Paraafjes (UIP)', 'Dienst Termijnverlenging (DTV)', 'Landelijk Loket voor Loketten (LLL)', 'Nationaal Nietjesfonds (NNF)', 'Uitvoeringsorganisatie Uitvoering (UOU)', 'Dienst Doorsturen (DDS)'];
const AGENTSCHAP = ['Agentschap Aanvragen', 'Agentschap Wachtrijen', 'Agentschap Stempelinkt', 'Agentschap Archiefkasten', 'Agentschap Formulierlogistiek', 'Agentschap Termijnbewaking', 'Agentschap voor Agentschappen'];
const LOKET = ['Loket Aanvragen (24/7, ma–vr 9–17 uur)', 'Mijn Wachtrij', 'Aanvraagportaal 3.0 (bèta)', 'Formulierwijzer', 'Loket voor Vragen over het Loket', 'Digitaal Loket (op papier)'];
const TWK = ['tot 1848', 'tot gisteren', 'tot vóór de aanvraag', 'tot de vorige reorganisatie', 'tot nader order', 'tot het begin der tijden'];

const VOORNAAM = ['Ellen', 'Mohammed', 'Sanne', 'Pieter', 'Fatima', 'Joost', 'Anouk', 'Kees', 'Yara', 'Bram', 'Ingrid', 'Daan', 'Noor', 'Wim', 'Lotte', 'Ahmed', 'Marieke', 'Ruben', 'Esther', 'Thijs', 'Priya', 'Gert-Jan', 'Mila', 'Hans'];
const ACHTERNAAM = ['de Vries', 'Jansen', 'Bakker', 'Visser', 'Smit', 'Meijer', 'de Boer', 'Mulder', 'de Groot', 'Bos', 'Vos', 'Peters', 'Hendriks', 'van Dijk', 'Dekker', 'Brouwer', 'Yilmaz', 'van den Berg'];
const WEETJE = [
  'zit sinds de vorige reorganisatie bij het raam',
  'heeft de sleutel van de supply-kast',
  'werkt aan een notitie over notities',
  'is op cursus Effectief Vergaderen (dag 4 van 3)',
  'beheert de koffiepot',
  'heeft een parafeerbeleid voor het parafeerbeleid',
  'is er op dinsdag, wisselend',
  'heeft een vraag over de vorige vraag',
  'zit in drie werkgroepen en één klankbordgroep',
  'is ambassadeur van het nieuwe werken (thuis)',
  'heeft een ergonomische stempel',
  'weet waar de nietjes liggen',
  'heeft een agendaverzoek voor een agendaverzoek',
  'staat op cc bij alles',
];

const ROMEIN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
/** Kies uit een lijst; is de lijst op, dan komt er een volgnummer achter (II, III, ... en daarna gewoon cijfers). */
function pick(list: string[], i: number): string {
  const round = Math.floor(i / list.length);
  return list[i % list.length] + (ROMEIN[round] ?? ` ${round + 1}`);
}

/** Mensen hebben een naam; de volgorde husselt een beetje zodat buren niet op elkaar lijken. */
export function personName(i: number, salt: number): string {
  return `${VOORNAAM[(i * 7 + salt) % VOORNAAM.length]} ${ACHTERNAAM[(i * 11 + salt * 3) % ACHTERNAAM.length]}`;
}
export function personFact(i: number, salt: number): string {
  return WEETJE[(i * 5 + salt) % WEETJE.length];
}

const PEOPLE: Record<string, number> = { teamleider: 1, senior: 2, junior: 3, stagiair: 4, nietmachine: 5 };
export const isPerson = (type: string) => type in PEOPLE && type !== 'teamleider';

/** Naam van onderdeel nummer i van een soort. */
export function unitName(type: string, i: number): string {
  switch (type) {
    case 'dg':
      return `DG ${pick(DG, i)}`;
    case 'directie':
      return `Directie ${pick(DIRECTIE, i)}`;
    case 'afdeling': {
      const per = AFDELING.length * REGIO.length;
      const round = Math.floor(i / per);
      const k = i % per;
      return `Afdeling ${AFDELING[k % AFDELING.length]} ${REGIO[Math.floor(k / AFDELING.length)]}${ROMEIN[round] ?? ` ${round + 1}`}`;
    }
    case 'teamleider':
      return `Team ${Math.floor(i / 26) + 1}${String.fromCharCode(65 + (i % 26))} · ${TEAM[i % TEAM.length]}`;
    case 'uitvoering':
      return pick(UITVOERING, i);
    case 'agentschap':
      return pick(AGENTSCHAP, i);
    case 'loket':
      return pick(LOKET, i);
    case 'terugwerkend':
      return `Afdeling Terugwerkende Kracht ${pick(TWK, i)}`;
    default:
      return personName(i, PEOPLE[type] ?? 0);
  }
}

/** Korte soortnaam onder een vakje (de lange functienaam staat al in de naam zelf). */
const KIND: Record<string, string> = {
  dg: 'directoraat-generaal',
  directie: 'directie',
  afdeling: 'afdeling',
  teamleider: 'team',
  uitvoering: 'uitvoeringsorganisatie',
  agentschap: 'agentschap',
  loket: 'digitaal loket',
  terugwerkend: 'afdeling',
};
export const unitKind = (type: string) => KIND[type];
