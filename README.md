# 14-dagenbrief Generator

Lokale Windows-app voor een fysiotherapiepraktijk om een 14-dagenbrief te maken en als `.docx` op te slaan.

## Wat de app doet

- Vraagt alleen om naam klant, adres klant, factuurnummer en openstaand bedrag.
- Rekent automatisch de buitengerechtelijke incassokosten uit volgens de wettelijke staffel.
- Telt daarna 21% btw over de incassokosten op, conform de gekozen praktijkregel.
- Toont direct een rekenoverzicht en live brief-preview.
- Bevat een instellingenvenster om praktijkgegevens en brieftekst aan te passen.
- Laadt standaard demo-invoer zodat de tool direct te testen is.
- Ondersteunt zowel Nederlandse als Engelstalige placeholders in de brieftekst.
- Begrijpt ook enkele accolades zoals `{factuurnummer}` naast `{{factuurnummer}}`.
- Slaat de brief op als echt Word-document.

## Praktijkconfig aanpassen

Bij de eerste start kopieert de app de praktijkconfig naar de gebruikersmap van Windows. Vanuit de app kun je via `Instellingen` de praktijkgegevens en brieftekst aanpassen, of via `Open configmap` direct naar die locatie springen.

De standaardconfig bevat voorbeeldgegevens en moet voor echt gebruik worden aangepast.

## Ontwikkelen

Gebruik in PowerShell `npm.cmd` in plaats van `npm`, omdat PowerShell script execution kan blokkeren.

```powershell
npm.cmd install
npm.cmd start
```

## Testen

```powershell
npm.cmd test
```

## Windows build maken

```powershell
npm.cmd run dist
```

De build wordt weggeschreven naar `dist/`.
