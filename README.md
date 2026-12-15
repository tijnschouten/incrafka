# Incrafka

Een kafkaëske incremental game voor het eindejaar: je bent ambtenaar bij het (fictieve) **Ministerie van Aanvragen en Wachttijden** en zet paraafjes. Steeds efficiënter. Tot het archief het zonnestelsel bedekt.

**▶ Speel het op [incrafka.nl](https://incrafka.nl)**

## Ontwikkelen

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # engine-tests (vitest)
npm run simulate     # headless balans-simulatie (bot speelt het spel)
```

Handig tijdens het testen:
- `?speed=20`: het spel loopt 20× zo snel
- 🛠-knop linksonder (altijd in `npm run dev`, in de build alleen met `?debug`): laat de testbot vooruitspelen (+5 min, of tot fase 2–5). Extra debugknoppen in Instellingen.
- `npm run simulate -- --dump 30 --out save.json`: save na 30 minuten bot-spel, laadbaar via Instellingen → Importeren (na base64) of localStorage

## Bouwen en hosten

```bash
npm run build
```

Kopieer de inhoud van `dist/` naar de map waar het moet komen, bijvoorbeeld `incrafka/` → `https://jouw-site.nl/incrafka/`.

Deze repo deployt bij elke push naar `main` automatisch naar GitHub Pages op [incrafka.nl](https://incrafka.nl) (zie `.github/workflows/deploy.yml`).

- Alle paden zijn relatief (`base: './'`), dus het werkt onder elk subpad zonder rebuild. Wil je toch een absoluut pad: `VITE_BASE=/incrafka/ npm run build`.
- Geen router en geen server-rewrites nodig: tabbladen gebruiken alleen `#hash`.
- Geen backend, cookies, service worker of externe requests (fonts/CDN/analytics). De voortgang staat alleen in `localStorage` onder `incrafka:save:v1`.

## Structuur

- `src/data/`: alle content (medewerkers, upgrades, tools, skill tree, prestige, events, ticker, jubilea)
- `src/engine/`: pure spellogica (formules, tick, acties, opslaan, notatie), los van React en getest
- `src/ui/`: React-componenten
- `scripts/simulate.ts`: balanscheck

Toon: een liefdevolle parodie. Het werk wordt trots aangeprezen, nooit weggezet als zinloos.
