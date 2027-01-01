# Lumora frontend- en integratieaudit — 1 januari 2027

**Scope:** de Lumora-frontend op main, de geïmporteerde Anatavio-cursussets, de interactieve model- en quizbridges, bestanden/backup/delen, studieflows, toegankelijkheid, mobiele en desktoplayout en resourcegebruik. Backend-authenticatie, de Cloudflare-database, SEO en de anatomische brondata/renderengine van Anatavio worden afzonderlijk gecontroleerd. De broncodebasis voor deze audit was `158e885d1cb90a431fd450984010b0281431d873`.

Dit is een broncodeaudit met concrete wijzigingen, geen claim van uitgevoerde handmatige browser-, account- of prestatietests. Op verzoek van de eigenaar worden deze tests aan de eigenaar overgelaten.

## 1. Bevindingen en uitgevoerde correcties

| Prioriteit | Onderdeel | Bevinding | Correctie |
|---|---|---|---|
| P0 | Studiekeuzes en quiz | Een eerdere regressie gebruikte de single-element selector bij groepen knoppen; hoofdstukken en antwoorden waren daardoor niet selecteerbaar. | Alle handlers gecontroleerd op single/multiple-element selectie. Hoofdstuk-, niveau-, antwoord- en afbeeldingenhandlers gebruiken groepsselectie waar nodig. Dezelfde controle geldt voor de native atlasquiz. |
| P1 | Backuprestore | Bij volledig herstellen kregen alle sets en kaarten nieuwe IDs. Dit kon bestaande verwijzingen, cloudconflicten, 3D-bronkoppelingen en opgeslagen voortgang verstoren. | Volledig herstel behoudt geldige, unieke IDs. Gewone import maakt bewust nieuwe IDs. Dubbele IDs in backups worden niet stilzwijgend als betrouwbare voortgang gekoppeld; er is een expliciete herstelmelding. |
| P1 | Beschadigde lokale data | Een onvolledig of ongeldig opgeslagen record kon pas tijdens renderen een uitzondering veroorzaken. Het recovery-scherm kon dan een lege vervangingsbackup aanbieden. | Kritieke vorm en IDs worden bij het laden gecontroleerd. Onleesbare brondata worden niet overschreven; de originele exportbytes blijven downloadbaar. De normale herstelroute blijft expliciet. |
| P1 | Flashcardhervatting | Een gewijzigde of aangevulde selectie (bijvoorbeeld nieuwe hoofdstukmetadata) maakte de oude kaartvolgorde in één keer ongeldig. | De eerdere volgorde en doorlopen kaarten worden waar mogelijk behouden, verdwenen kaarten worden overgeslagen en nieuwe kaarten worden achteraan toegevoegd. Hoofdstuk-, niveau- en favorietenscopes blijven afzonderlijk. |
| P1 | Native atlasquiz | Snelle dubbele tikken konden meerdere opdrachten richting de iframe sturen. Bij uitblijvende reactie bleef de modelverbinding onbeperkt pollen. | Een opdracht wordt vergrendeld totdat de bridge een nieuwe toestand meldt; bij timeout kan de gebruiker opnieuw proberen. De verbinding stopt met pollen na succes/timeout en heeft een duidelijke herverbindenknop. |
| P1 | Schrijfmodus | De optie om een getypt antwoord alsnog correct te markeren kon na een foute beoordeling nieuw aangemaakte planningsvelden laten staan. | De oorspronkelijke planningsvelden worden exact hersteld vóór een correcte beoordeling. |
| P1 | Delen | De JSON-fallback van Delen exporteerde een volledig setobject inclusief persoonlijke herhaaldata, favorieten en mapnaam. | Delen gebruikt één opgeschoond kaartinhoudsformaat, zowel voor link als JSON-fallback. De volledige persoonlijke data blijven alleen beschikbaar via bewuste backup/export. Een aparte korte bronlink deelt uitsluitend de oorspronkelijke Anatavio-cursus, niet persoonlijke wijzigingen. |
| P1 | Directe Anatavio-import | Een geplakte directe Anatavio-link werd als gewone tekst verwerkt; originele bron-ID kon bij een rechtstreeks JSON-deck verloren gaan. | De importeerwizard herkent directe links en leest dezelfde bronmetadata via de beveiligde data-only bridge voor preview. Een expliciete import blijft nodig in de wizard. Directe klikken vanuit Anatavio blijven automatisch importeren. |
| P2 | Grote cursussets | De setdetailpagina renderde alle kaartregels tegelijk, ook bij sets met meer dan duizend kaarten. | Kaarten worden in pagina’s van 40 weergegeven. Hoofdstukselectie, niveau, statistieken, export en studeerpool blijven op de volledige selectie werken. |
| P2 | Bibliotheek zoeken | Bij elk teken werd de volledige startpagina opnieuw opgebouwd en de cursor/focus herzet. | Alleen de resultaten en filterstatus worden bijgewerkt; zoekfocus, toetsenbord en cursor blijven staan. Zoeken werkt ook op map en beschrijving. |
| P2 | Importpreview | Een groot tekstbestand kon vóór de rijlimiet veel records alloceren; iedere wijziging liet de preview dezelfde duplicate-analyse tweemaal doen. | Parserbegrenzing vindt tijdens het lezen plaats, detectiemonsters stoppen vroeg en de preview hergebruikt de berekende analyse. |
| P2 | Eigen backups | Een leesbare JSON-backup met grote afbeeldingen of extra witruimte kon groter zijn dan de algemene 5 MB-importlimiet. | JSON-bestanden kunnen tot 12 MB lokaal worden gelezen; tekst en gecomprimeerde links houden hun 5 MB-grens. De werkelijke browser-/cloudopslaglimiet wordt niet omzeild. |
| P2 | Match | Identieke of overlappende termen/definities konden ononderscheidbare tegels veroorzaken en correcte pogingen onterecht afkeuren. | De speelpool bevat onderscheiden tegelwaarden. Is de pool te klein, dan wordt dat verklaard in plaats van een onbruikbare ronde te starten. |
| P2 | Test | Waar/onwaar-afleiders konden dezelfde definitie bevatten; een onvolledige test werd zonder waarschuwing beoordeeld. Iedere beoordeling schreef het hele accountbestand apart. | Onderscheidende afleiders, expliciete keuze voor onbeantwoorde vragen, en één gebundelde opslag per test. |
| P2 | Toetsenbord | Een reguliere expressie op tagnamen kon andere elementen onbedoeld uitsluiten. Sneltoetsen konden achter een geopend hoofdstukdialoog actief blijven. | Sneltoetsen respecteren interactieve invoer, dialogen, modifiers en reeds afgehandelde events. |
| P2 | Bewegingsreductie | Confetti werd ook aangemaakt bij een voorkeur voor minder animatie. | De JavaScript-generator wordt overgeslagen bij die voorkeur. |
| P2 | Blast | De spelpositie werd op een vaste timerinterval bijgewerkt en gebruikte een oude canvasgrootte na rotatie. | Positie gebruikt begrensde verstreken tijd en de huidige afmetingen; in een verborgen tab staat het spel stil. |
| P2 | 3D-kaarten | De hergebruikte iframe kon bij een verborgen kaart of tab blijven renderen, en bij themawissel een afwijkend thema houden. Meting van de positie gebeurde ook bij iedere scrollevent. | De parent stuurt zichtbaarheid en thema via het beperkte domeingebonden bridgeprotocol, vraagt bij hervatting opnieuw passende positie op, en bundelt positiemetingen per animatieframe. |
| P2 | Native atlasquiz | Bij een hint of retry werd een bestaand getypt antwoord door de heropbouw van de vraag verloren; de spierfunctiemodus kon een ongerelateerde laag/regio tonen. | Invoer blijft behouden zolang dezelfde vraag openstaat. Spierfuncties tonen de spierlaag en respecteren de gekozen regio. Centreer stuurt een specifiek reset-framecommando naar Anatavio. |
| P3 | Toegankelijkheid | Filterstatus, paginering, modeltimeout en recovery boden niet steeds duidelijke focus of leesbare status. | Statusmeldingen en knoppen krijgen passende labels, zichtbare focus, touchvriendelijke afmetingen, en focus wordt teruggebracht naar relevante inhoud bij paginawisseling. |
| P3 | Export op mobiel | Gecreëerde downloadlinks werden zeer snel ingetrokken of niet in het document geplaatst; een grote clipboardfallback opende een enorm tekstprompt. | Links worden tijdelijk in het document gezet en later opgeruimd. Grote gekopieerde sets kunnen als TSV gedownload worden wanneer clipboardtoegang ontbreekt. |

## 2. Cursusintegratie en gebruikersvoortgang

- Een gecombineerde HC3–14-set blijft één set met dezelfde kaartIDs. Hoofdstukken zijn een filter, geen kopie van gegevens. Een kaart kan in meerdere hoofdstukken voorkomen (inclusief HC14-herhaling) zonder dubbele herhaalvoortgang.
- Een oude gecombineerde set krijgt onmiddellijk herkenbare hoofdstukmetadata uit het compacte, reeds bestaande cursusregister. De actuele bronverwijzingen worden via Anatavio in de achtergrond opgehaald. Er wordt uitsluitend metadata toegevoegd; de door gebruikers aangepaste begrippen en definities blijven behouden.
- Visuele naamherkenning is de standaard. Hardere of tekstuele begrippen blijven bereikbaar via **Alle begrippen**. De interactieve viewer toont slechts één huidig model tegelijk; de leerinterface bevat geen lokale anatomische modelkopieën.
- De quizmodi van een gewone set blijven beschikbaar. Voor cursussets gebruiken Learn, Write en de korte toets dezelfde naamherkenningslogica. De luistermodus en spreekknoppen zijn verwijderd zoals gevraagd.
- De reguliere en geselecteerde flashcardvolgorde worden apart opgeslagen. SRS-planning, favorieten, afbeeldingen en hoofdstukkeuze blijven kaart- of setgebonden. Bij een hoofdstukwissel tijdens een niet-hervatbare quiz wordt de lopende vraagreeks vervangen; reeds beoordeelde kaarten blijven bewaard.
- Een gast kan studeren zonder account. De bestaande, vrijwillige accountkeuze verschijnt vóór het studeren. De frontend verandert geen authenticatiegegevens of databaseconfiguratie in deze commit.

## 3. Bridge- en veiligheidsgrenzen

De parent accepteert kaart- en quizberichten uitsluitend van de verwachte Anatavio-origin én het overeenkomende iframe-window. Modelset, structuur- en landmarkIDs worden gevalideerd; willekeurige externe iframe-URLs worden niet uit bestanden overgenomen. De gegevensbridge gebruikt alleen metadata, zonder een tweede WebGL-renderer te starten. De actuele modellen en landmarks blijven eigendom van de Anatavio-hosting.

De nieuwe visibility/theme- en frameberichten zijn aanvullingen op het bestaande protocol; de Anatavio-bron moet de bijbehorende implementatie publiceren. Oudere builds kunnen de aanvullende berichten negeren. Model- en verbindingstimeouts tonen een herstelpad zonder bestaande voortgang te wissen. Indien het model niet beschikbaar is, blijven tekstkaarten en de anatomische omschrijving bruikbaar.

## 4. Prestatie en hosting

De audit verlaagt aantoonbaar de hoeveelheid gelijktijdige DOM-inhoud (maximaal 40 zichtbare kaartregels in een setdetail), het aantal modelverbindingspolls en het aantal synchrone opslagbewerkingen voor een toets. Dit zijn structurele verbeteringen; we rapporteren geen gemeten milliseconden of Lighthouse-score zonder browserbenchmark.

Het lokale fallbackregister voor hoofdstukken bevat uitsluitend terminologie/hoofdstukmetadata en geen meshes of afbeeldingen. Het is bewust klein gehouden. Eigen foto’s blijven aparte afbeeldingsgegevens; ze worden niet standaard via de inhoudslink gedeeld. Een volledige export/backup is de geschikte methode om foto's mee te nemen.

## 5. Resterende aandachtspunten

1. **Browser- en cloudopslaglimieten:** een zeer grote verzameling kan nog altijd de lokale quota of de Cloudflare-stategrens bereiken. Een versiegericht IndexedDB/card-store opslagontwerp en gesegmenteerde cloudsynchronisatie verdienen een afzonderlijke migratie. De frontend meldt mislukte opslag en wist geen bestaande data. Het toestaan van een groter JSON-bestand is geen versoepeling van de opslaggrens.
2. **Offline 3D:** de modelsessies zijn afhankelijk van de Anatavio-host. Tekstkaarten kunnen lokaal blijven werken en de viewer toont een fout-/cluefallback, maar volledige offline WebGL-beschikbaarheid wordt hier niet beloofd.
3. **Accountmigratie:** gast-naar-account en conflicten tussen apparaten worden door de account-/backendlaag bepaald. De frontend behoudt de oorspronkelijke route en stabiele IDs, maar een combinatie van twee bestaande accounts vergt de expliciete migratiestroom.
4. **Codeopdeling:** `app.js` bevat nog een historisch compacte globale applicatielaag. Een volgende structurele refactor kan de opslag-, selectie-, render- en quizfuncties in afzonderlijke modules onderbrengen met regressietests. Een grote herschrijving is niet in deze audit geforceerd om gebruikersdata en bestaande modes te beschermen.
5. **Aanbevolen gebruikerscontrole:** mobiel met echte touch/pinch, desktop toetsenbord, één en meerdere HC-selecties, quiz antwoord/hint/retry, heropenen na modeltimeout, en backup/restore op een kopie. Ook de visuele kwaliteit en de correcte landmarklocaties moeten met open modellen gevalideerd worden. Niet handmatig uitgevoerd op verzoek van de eigenaar.

## 6. Verificatie

- De relevante frontend- en bridgesource op main is uitgebreid geïnspecteerd, inclusief de concrete selectors, toestandswisselingen en import/exportformaten.
- Alle gewijzigde JavaScriptbestanden zijn op syntactische geldigheid geparseerd, zonder de webapp uit te voeren.
- De oorspronkelijke single-selector-forEach-regressie is stelselmatig nagelopen. De quiz- en hoofdstukknoppen gebruiken de juiste eventbinding.
- De bron van de hoofdstukmetadata is vergeleken met de Anatavio data-only exportcontracten. De backend, SEO en de renderengine hebben aparte audits/commits.
- De Cloudflare workflow valideert en publiceert de statische bundel per commit. Raadpleeg de bijbehorende workflowstatus voor de daadwerkelijke uitrol; een geslaagde build is geen volledige end-to-end browsertest.
