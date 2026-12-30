# SiteOps Control Center

Ein KI-gestützt entwickeltes, eigenständiges Portfolio-Projekt von **Ulugbek Kobulov**: ein B2B-Workspace für Webagenturen und Freelancer, die Kundenwebsites, Wartung, Bugs, Features und projektbezogene Aufwände verwalten.

## Funktionen

- Dashboard mit manuellen Website-Zuständen, Aufgabenstatus, Fälligkeit und erfasstem Zeitaufwand
- Kunden- und Websiteverwaltung: Anlegen und Bearbeiten, Technologie, URL, Wartungstermin
- Aufgabenverwaltung: Kategorien, Priorität, Status, Fälligkeit, Zeitaufwand und Notizen
- Suche und Filter, kundenspezifische CSV-Berichte mit Schutz vor Formelinjektion
- Responsive Oberfläche mit semantischen Formularen, Tastaturfokus und Statusmeldungen
- Browser-Demo mit localStorage; optional lokale HTTP-API mit SQLite-Persistenz, Eingabeprüfung und optimistischer Versionskontrolle
- Automatisierte Domain- und API-Tests, Typecheck und Produktionsbuild in CI

Alle Daten in der öffentlichen Demo sind fiktiv. Die Zustandsanzeigen sind manuell gepflegt, keine echten Monitoring- oder Kundenkennzahlen. Die API ist absichtlich nur an localhost gebunden; sie besitzt keine produktionsreife Mehrbenutzerauthentifizierung, Rollenverwaltung oder Netzwerkhärtung. Nicht mit realen Kundendaten öffentlich betreiben. Das Projekt ist ein funktionsfähiger MVP, kein bestehender kommerzieller Kundenauftrag.

## Entwicklungsumgebung

Node.js 24 oder neuer.

```sh
npm ci
npm test
npm run typecheck
npm run dev
```

Die Browser-Demo funktioniert ohne Backend. Für den lokalen SQLite-Modus in einem zweiten Terminal:

```sh
npm run api
```

Anschließend im lokalen Frontend „Lokale API verbinden“ wählen. Die API lauscht auf `127.0.0.1:8787`. Sie nutzt `siteops.sqlite` (nicht versioniert); für eine separate Instanz kann `SITEOPS_DB` gesetzt werden.

## Architektur

`src/lib/domain.ts` – gemeinsame Typen, Validierung, Kennzahlen, CSV-Export; `src/components/Workspace.tsx` – React-Workspace; `server/index.ts` – Node-HTTP-API und SQLite; `tests/` – Domain- und API-Integrationstests. Astro baut eine statische, clientseitig interaktive Demo.

## Nächste Ausbaustufen

Authentifizierung und mandantenbezogene Rollen, atomare Einzeldatensatz-API, Audit-Trail, geplante Monitoring-Checks mit SSRF-Schutz, automatisierte Browser- und Accessibility-Tests. Diese Funktionen sind noch nicht implementiert.
