<div align="center">

<img src="https://raw.githubusercontent.com/CodeAura/SpotiParty/main/brand/png/feestdisplay-banner.png" alt="FeestDisplay" width="480">

**Het nummer dat speelt, groot in beeld: met meelopende songtekst, de komende nummers en een QR-code waarmee je
vrienden meedoen met je Spotify Jam, het volgende nummer kiezen, muziekbingo spelen en meedoen met de muziekquiz.**

## [Website](https://feestdisplay.nl/#) · [📖 Handleiding](https://spotiparty.gitbook.io/spotiparty/)

Alles over installeren, de Hub, de feestspellen en problemen oplossen staat in de
**[handleiding op GitBook](https://spotiparty.gitbook.io/spotiparty/)**.

Voor je **Android TV**, je **PC**, een **Raspberry Pi** en je **Home Assistant**-dashboard, allemaal bestuurd vanuit
één **Hub**.

[![Nieuwste release](https://img.shields.io/github/v/release/CodeAura/SpotiParty?label=nieuwste%20versie)](../../releases/latest)

<img src="https://raw.githubusercontent.com/CodeAura/SpotiParty/main/docs/images/web-wide.png" alt="FeestDisplay: de hoes van het nummer als glas over de wazige achtergrond, de meelopende songtekst, de komende nummers en de Jam-QR-code" width="860">

</div>

---

> [!TIP]
> **SpotiParty heet nu FeestDisplay.** Dezelfde app, met een nieuwe naam, een nieuw logo en een eigen site:
> [feestdisplay.nl](https://feestdisplay.nl). Je instellingen blijven bewaard en de apps werken zichzelf bij.
>
> **Nieuw in 5.0.0: DJ Mode.** Draait er een DJ, dan volgen de schermen VirtualDJ of rekordbox. Zie
> [DJ Mode](docs/hub/dj-mode.md) en [Wat is er nieuw](#-wat-is-er-nieuw).

**Home Assistant?** 

[![Open je Home Assistant en voeg FeestDisplay toe aan HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=CodeAura&repository=SpotiParty&category=plugin)

## Inhoud

- [Wat het doet](#-wat-het-doet)
- [Wat is er nieuw](#-wat-is-er-nieuw)
- [Hoe het in elkaar zit](#-hoe-het-in-elkaar-zit)
- [Snel aan de slag](#-snel-aan-de-slag)
- [De FeestDisplay Hub](#%EF%B8%8F-de-feestdisplay-hub)
- [Spotify koppelen aan de Hub](#-spotify-koppelen-aan-de-hub)
- [Feestspellen](#-feestspellen)
- [Webapp op de PC](#-webapp-op-de-pc)
- [Raspberry Pi](#-raspberry-pi)
- [Installeren op de tv](#-installeren-op-de-tv)
- [Home Assistant](#-home-assistant)
- [Een Spotify Jam starten](#-een-spotify-jam-starten)
- [Opties en sneltoetsen](#%EF%B8%8F-opties-en-sneltoetsen)
- [Problemen oplossen](#-problemen-oplossen)
- [Privacy](#-privacy)
- [Voor ontwikkelaars](#-voor-ontwikkelaars)

---

## ✨ Wat het doet

<img src="https://raw.githubusercontent.com/CodeAura/SpotiParty/main/docs/images/web-wide-explained.png" alt="Uitleg van het scherm: 1 wat er speelt, 2 de songtekst, 3 de komende nummers, 4 de QR-code" width="860">

| | |
|---|---|
| **1. Wat er speelt** | De hoes, titel, artiest en voortgang. De hoes ligt wazig over de hele achtergrond en de balk krijgt de kleur van de hoes. Bij elk nieuw nummer draait de hoes in beeld; staat de muziek op pauze, dan wordt het nummer gedimd. |
| **2. Songtekst** | De regel die gezongen wordt staat groot in het midden en loopt in de maat mee. De teksten komen van [lrclib.net](https://lrclib.net): gratis en zonder account. |
| **3. Hierna** | De **komende 1, 3 of 5 nummers** uit de wachtrij van je Spotify-account; hoeveel kies je in het Hub-dashboard. Loopt er een stemming over het volgende nummer, dan staat hier tijdelijk de stemkaart. |
| **4. QR-code** | Vrienden scannen de code met hun camera en zetten hun eigen nummers in de Jam-wachtrij. Staan de feestspellen aan, dan leidt de code naar de **gastenpagina**, en zegt de kaart precies wat scannen doet. |

Daarnaast zet je vanuit het **Hub-dashboard** meldingen, een pauze-aftelklok en een QR-code voor je gasten-wifi op
al je schermen tegelijk, en verschijnen goedgekeurde **berichtjes van gasten** in een balkje boven de songtekst. Alles
wat over het scherm heen komt, is van glas over dezelfde wazige hoes.

---

## 🆕 Wat is er nieuw

| Versie | Wat er veranderde |
|---|---|
| **[5.0.0](../../releases/tag/v5.0.0)** (nieuwste) | **SpotiParty heet nu FeestDisplay**, met een nieuw logo en een eigen site. **DJ Mode:** de schermen volgen VirtualDJ of rekordbox, en de Hub vraagt voor het feest waar de muziek vandaan komt. Verzoeknummers werken ook zonder Spotify, op een eigen **DJ-pagina** met stemmen, berichten en de toonsoort van elk nummer. Zie [DJ Mode](docs/hub/dj-mode.md). |
| [4.6.0](../../releases/tag/v4.6.0) | De Hub stuurt **events naar Home Assistant** (een nieuw nummer, een melding, de Party Break, bingo, de winnaar) voor je eigen automatiseringen. |
| [4.5.2](../../releases/tag/v4.5.2) | Als host stuur je zelf een bericht naar de schermen, zonder goedkeuring. Berichten en foto's van de host tonen de naam van de host in plaats van de naam van de Hub. |
| [4.5.1](../../releases/tag/v4.5.1) | De tijd van de Party Break is een schatting en start nooit vanzelf: jij start hem met Laatste nummer of Nu Party Break. De schuif is terug. De schermen zeggen even "Party Break ingesteld om", en pas in de laatste 15 minuten weer iets. |
| [4.5.0](../../releases/tag/v4.5.0) | De grote pauze heet nu **Party Break** en begint nooit vanzelf: jij start hem, of kiest een begintijd die je tot dan kunt aanpassen. Op de schermen staan de begintijd, de minuten die nog over zijn en de reden. |
| [4.4.0](../../releases/tag/v4.4.0) | De Party Break krijgt een afronding zoals afsluiten: de schermen tellen af (standaard 15 minuten), dan komt het laatste nummer voor de pauze, daarna Feest gepauzeerd. |
| [4.3.0](../../releases/tag/v4.3.0) | Bij Schermen ruimt Offline vergeten alle schermen op die niet meer aan staan. Het bedankscherm zegt "Bedankt namens" de host. |
| [4.2.0](../../releases/tag/v4.2.0) | Vul in het Hub-dashboard de naam van de host in: gasten zien dan "Feest bij" met die naam op de gastenpagina en in het fotoalbum. |
| [4.1.1](../../releases/tag/v4.1.1) | Op het overzicht van het Hub-dashboard bedien je de muziek (vorige, afspelen/pauze, volgende) en zie je meteen de schermen. |
| [4.1.0](../../releases/tag/v4.1.0) | Het Hub-dashboard heeft pagina's met een zijbalk en een overzicht met grafieken (gasten, gedraaide nummers, artiesten, punten). De slideshow toont elke foto in 4:3 op glas. Dashboard, gastenpagina en schermen hebben een rustiger ontwerp. |
| [4.0.1](../../releases/tag/v4.0.1) | De slideshow van het fotoalbum toont bij elke foto de dag en de tijd waarop hij in het album kwam. |
| **[4.0.0](../../releases/tag/v4.0.0)** | **FeestDisplay 4:** gasten vragen zonder Spotify-account een nummer aan (jij keurt goed), twee nieuwe spellen (**Raad het jaar** en de **Snelle ronde** met een buzzer), **Dit nummer opslaan in Spotify** op de gastenpagina, het **fotoalbum per dag** met een slideshow van één dag, en een **back-up** van je Hub in één bestand. Zie [Feestspellen](docs/hub/feestspellen.md) en [Hub-dashboard](docs/hub/hub-dashboard.md). |
| [3.21.0](../../releases/tag/v3.21.0) | **Afsluiten en grote pauze:** rond het feest af met een bedankscherm op alle schermen (de winnaar, de cijfers van de avond en QR-codes naar de foto's en de afspeellijst), rustig of direct, met het laatste nummer gekozen door de gasten. Of zet het feest langer stil met "Feest gepauzeerd", tot jij het weer aanzet. Zie [Afsluiten en grote pauze](docs/hub/hub-dashboard.md#afsluiten-en-party-break). |
| [3.20.3](../../releases/tag/v3.20.3) | **Bijwerken weer via git:** een Hub op een Linux-server, in Docker, op Proxmox of op een Raspberry Pi werkt zich weer bij met git, zoals vóór 3.20.1. Een Hub op 3.20.1 of 3.20.2 stapt vanzelf over. |
| [3.20.2](../../releases/tag/v3.20.2) | **Onderhoud:** de website en de logo-bestanden staan niet meer in deze repository. In de apps en de Hub verandert er niets. |
| [3.20.1](../../releases/tag/v3.20.1) | **Bijwerken zonder git:** een Hub op een Linux-server, in Docker, op Proxmox of op een Raspberry Pi haalt updates nu als één klein bestand (`spotiparty-hub.tar.gz`) bij de release op. Installeren gaat ook zo, zie [Linux-server](docs/hub/linux-server.md). |
| [3.20.0](../../releases/tag/v3.20.0) | **Hub-kaart voor Home Assistant:** bedien de Hub vanuit Home Assistant, in de kleuren van het Hub-dashboard: muziek, meldingen, pauzes, spellen, slideshow en lampen. De kaart is beveiligd met de PIN van je Hub. Zie [Extra's](docs/home-assistant/extras.md). |
| [3.19.1](../../releases/tag/v3.19.1) | **Slideshow bij pauze:** het fotoalbum komt alleen nog in beeld als de muziek gepauzeerd is of tijdens een pauze, of als je in het dashboard op Slideshow nu tonen klikt. Ook als je Spotify alleen op het scherm hebt gekoppeld. Nieuw bij de lampen: Trage lampen, voor ledstrips die achterlopen. |
| [3.19.0](../../releases/tag/v3.19.0) | **Karaoke:** zet in het Hub-dashboard onder Scherm & songtekst Karaoke aan, dan licht elk woord van de songtekst even op in de kleur van de hoes als het gezongen wordt. |
| [3.18.10](../../releases/tag/v3.18.10) | **Scrollbalk bij de lampen:** heb je veel lampen, dan zie je in de lijst bij Welke lampen doen mee? een duidelijke scrollbalk. |
| [3.18.9](../../releases/tag/v3.18.9) | **Geen groepen bij de lampen:** Lampen ophalen toont alleen nog losse lampen; groepen, Hue-kamers en zones staan er niet meer tussen. Klik na het bijwerken één keer op Lampen ophalen. |
| [3.18.8](../../releases/tag/v3.18.8) | **Hierna past op de tv:** met 4 of 5 nummers in Hierna (en de bingo eronder) wordt de hoes iets kleiner, zodat alles op het scherm past en niets meer onder of boven wegvalt. |
| [3.18.7](../../releases/tag/v3.18.7) | **Koel wit bij witte hoezen:** bij een witte hoes geven de lampen echt koel wit: RGBW-lampen alleen hun witte led, Hue-lampen 6500 K, RGB-lampen zo dicht mogelijk bij wit. Klik na het bijwerken één keer op Lampen ophalen. |
| [3.18.6](../../releases/tag/v3.18.6) | **Wit bij zwarte hoezen:** bij een zwarte, witte of grijze hoes worden de voortgangsbalk, de golven en de andere accenten op het scherm zacht wit, net als de lampen. |
| [3.18.5](../../releases/tag/v3.18.5) | **De echte kleur van de hoes:** schermen en lampen nemen de belangrijkste duidelijke kleur van de hoes in plaats van het gemiddelde, dus geen paars meer bij een rood-blauwe hoes. Bij een zwarte, witte of grijze hoes geven de lampen zacht wit licht. Het update-venster verschijnt alleen nog als er echt een nieuwere versie is en is altijd te sluiten. |
| [3.18.4](../../releases/tag/v3.18.4) | **Vollere lampkleuren:** de lampen krijgen een diepere versie van de kleur van de hoes, in dezelfde kleurtoon, in plaats van een flets pasteltintje. |
| [3.18.3](../../releases/tag/v3.18.3) | **Alleen lampen met kleur:** bij Lampen ophalen toont de Hub alleen lampen die kleur kunnen geven (RGB of RGBW, ook Hue); witte lampen doen niet meer mee. |
| [3.18.2](../../releases/tag/v3.18.2) | **Lampen kiezen:** in het dashboard kies je de lampen uit een dropdown met vinkjes; dicht zie je welke meedoen, en bij veel lampen zoek je op naam. |
| [3.18.1](../../releases/tag/v3.18.1) | **Lampen knipperen bij meldingen:** staan je lampen via Home Assistant aan, dan knipperen ze 2 keer bij een melding op het scherm, en 8 seconden lang bij een melding op Belangrijk. |
| [3.18.0](../../releases/tag/v3.18.0) | **Lampen via Home Assistant:** je lampen krijgen de kleur van de albumhoes, dimmen bij een pauze en knipperen bij bingo, de winnaar en middernacht. Met **Uit** staan ze weer zoals ervoor. |
| **[3.17.0](../../releases/tag/v3.17.0)** | **Update beschikbaar als venster:** staat er voor een Hub op een server een nieuwe versie klaar, dan verschijnt er een venster over het dashboard met **Bijwerken** of **Later**. Zelf kijken kan onder **Hub → Controleren op updates**. |
| [3.16.0](../../releases/tag/v3.16.0) | **Een logischer dashboard:** Feest is opgesplitst in **Spellen**, **Berichten & foto's**, **Scherm & songtekst** en **Skip-stemmen**, elk met een eigen link in de kop. **Updates** staat helemaal bovenaan. De rondleiding is bijgewerkt. |
| [3.15.0](../../releases/tag/v3.15.0) | **Decoratie als eigen onderdeel:** in het Hub-dashboard staat de decoratie nu apart, met **Voorbeeld** om hem in het dashboard te bekijken. Het dashboard opent met dezelfde intro als de schermen, en de rondleiding legt de decoratie uit. |
| [3.14.0](../../releases/tag/v3.14.0) | **Aftellen naar middernacht:** op oudejaarsavond telt elk scherm om 23:59 groot af naar het nieuwe jaar, gelijk op alle schermen. Om 00:00 staat er "Gelukkig nieuwjaar!" met het jaartal en extra vuurwerk. |
| [3.13.0](../../releases/tag/v3.13.0) | **Golven en feestdagen:** zonder songtekst bewegen er golven in de kleur van de hoes. Nieuwe decoraties voor **Koningsdag**, **carnaval**, **Halloween** en een **verjaardag**, vanzelf op de feestdagen of zelf te kiezen. Het lampjessnoer loopt nu over de hele breedte. |
| [3.12.1](../../releases/tag/v3.12.1) | **Bingo onder Hierna:** op het scherm staat de muziekbingo nu als balkje onder Hierna, met hoeveel nummers er gespeeld zijn en hoeveel gasten meedoen. |
| [3.12.0](../../releases/tag/v3.12.0) | **Kerst en oud & nieuw:** sneeuw, lampjes en een kerstmuts, of vuurwerk en een feesthoedje op de schermen en de gastenpagina. Vanzelf rond de feestdagen, of kies het zelf in het dashboard. |
| [3.11.21](../../releases/tag/v3.11.21) | **Foto's spiegelen:** een selfie komt soms andersom uit dan je telefoon hem liet zien. Met de knop Spiegelen draai je de foto om voordat hij verstuurd wordt, op de gastenpagina en in het dashboard. |
| [3.11.20](../../releases/tag/v3.11.20) | **Foto's van de host:** in het Hub-dashboard voeg je zelf foto's toe aan het fotoalbum, met uitsnede in 4:3 en een berichtje erbij. Ze komen ook als bericht op de schermen, met de naam van de Hub en "(Host)", die er met een animatie in springt. |
| [3.11.19](../../releases/tag/v3.11.19) | **Foto's bij berichten:** gasten kiezen zelf de uitsnede (slepen en zoomen); elke foto is 4:3. Op een breed scherm staat de foto los rechts boven de QR-code, met de naam in de foto in de kleur van de hoes en de tekst eronder. |
| [3.11.18](../../releases/tag/v3.11.18) | **Alleen nieuwe foto's:** bij een bericht opent "Foto maken" de camera; een oude foto uit de fotorol kan niet meer mee. |
| [3.11.17](../../releases/tag/v3.11.17) | **Songtekst in de maat:** de regels komen niet meer te vroeg en springen niet meer heen en weer; ook op een tv met trage wifi loopt de tekst gelijk met het nummer. |
| [3.11.16](../../releases/tag/v3.11.16) | **Spotify blijft gekoppeld:** de Hub ontkoppelde soms zelf je account, en bij een drukte- of storingsmelding van Spotify dacht hij dat er niets speelde. Nu blijft het nummer op de schermen staan, wacht de Hub als Spotify daarom vraagt en zie je de melding in het dashboard. |
| [3.11.15](../../releases/tag/v3.11.15) | **Foto's downloaden via de gastenpagina:** geen QR-code meer in de slideshow; zolang die aanstaat, staat op de gastenpagina een knop om alle foto's te bekijken en te downloaden. |
| [3.11.14](../../releases/tag/v3.11.14) | **Sneller op de tv:** de Android TV-app levert de animaties (GSAP) zelf mee, en alle schermen bewaren die bestanden een dag in plaats van ze elke keer op te halen. |
| [3.11.13](../../releases/tag/v3.11.13) | **Schermen starten altijd:** de Hub weigerde soms een bestand als een scherm opstartte, waardoor het bleef hangen. Ook: berichten passen op een staand scherm, en de songtekst kleurt niet meer mee. |
| [3.11.12](../../releases/tag/v3.11.12) | **Spotify koppelen opgeruimd:** het vinkje om via de FeestDisplay-site terug te komen is weg; inloggen gaat weer alleen met het 127.0.0.1-adres. |
| [3.11.11](../../releases/tag/v3.11.11) | **Spotify koppelen op een server zoals vroeger:** weer met het 127.0.0.1-adres en plakken; zonder plakken is een vinkje. De beveiligingsheaders uit 3.9.1 zijn weg. |
| [3.11.10](../../releases/tag/v3.11.10) | **Sneller netwerk in de Proxmox-installer:** het wachten is gesplitst in IP-adres en internet, met een teller, en een DNS die niet antwoordt wordt na 10 seconden vervangen. |
| [3.11.9](../../releases/tag/v3.11.9) | **Proxmox-installer met vensters:** kies Standaard of Eigen instellingen (zoals een vast IP-adres) in vensters, en zie elke stap met een groen vinkje voorbijkomen. |
| [3.11.8](../../releases/tag/v3.11.8) | **Betere Proxmox-installer en updater:** de installer vraagt een vast IP-adres of DHCP en installeert sudo; de server-updater werkt ook als je de map zelf kloonde, en een fout zegt welk commando misging. |
| [3.11.7](../../releases/tag/v3.11.7) | **Spotify koppelen zonder plakken:** op een server of vanaf je telefoon stuurt een pagina van de FeestDisplay-site je na het inloggen vanzelf terug naar je Hub. |
| [3.11.6](../../releases/tag/v3.11.6) | **Bijwerken in Docker:** een kleine updater-container naast de Hub; werk bij vanuit het dashboard, of elke nacht vanzelf. |
| [3.11.5](../../releases/tag/v3.11.5) | **Bijwerken vanuit het dashboard:** op een Linux-server en in Proxmox zie je onder Hub je versie en de nieuwste, en werk je met één knop bij. |
| [3.11.4](../../releases/tag/v3.11.4) | **Instellingen zoals voor 3.9.1:** de Hub bewaart zijn instellingen en de Spotify-login weer zoals in 3.9.0, zonder de afgeschermde bestandsrechten. |
| [3.11.3](../../releases/tag/v3.11.3) | **Songteksten lopen weer mee:** heeft lrclib een versie zonder tijden bovenaan, dan zoekt FeestDisplay verder naar een versie mét tijden. |
| [3.11.2](../../releases/tag/v3.11.2) | **Levendigere songteksten:** de regel die gezongen wordt kleurt van links naar rechts mee, springt erin met een gloed, en de vorige regel vervaagt. |
| [3.11.1](../../releases/tag/v3.11.1) | **Bedienen na een pauze, ook na een herstart:** de Hub vraagt Spotify welke apparaten er zijn en maakt er een wakker, ook als hij opnieuw opstartte terwijl de muziek op pauze stond. |
| [3.11.0](../../releases/tag/v3.11.0) | **Feest-dashboard:** een dashboard met de avond in cijfers, stemmen om over te slaan automatisch (meer dan de helft van de gasten), een tussenstand, een pill op het scherm als er iets nieuws op de gastenpagina staat, songteksten die per regel meeglijden, en de Hub-knoppen werken weer na een lange pauze. |
| [3.10.7](../../releases/tag/v3.10.7) | **Zet muziek aan is terug:** speelt er nog niets, dan zegt het scherm weer "Zet muziek aan in Spotify"; de slideshow komt alleen bij een echte pauze. |
| [3.10.6](../../releases/tag/v3.10.6) | **Slideshow blijft bij een lange pauze:** staat de muziek een paar minuten stil, dan blijven de foto's in beeld in plaats van het pauzescherm. |
| [3.10.5](../../releases/tag/v3.10.5) | **Hoes zoals eerst:** de hoes die uit Hierna vloog is teruggedraaid; een nieuw nummer zwaait weer in zoals in 3.10.3. |
| [3.10.4](../../releases/tag/v3.10.4) | **Hoes uit Hierna:** begint het volgende nummer, dan vliegt zijn ronde hoes uit Hierna omhoog en wordt hij de grote hoes. |
| [3.10.3](../../releases/tag/v3.10.3) | **Vanavond aan:** de gastenpagina toont bovenaan chips met alles wat aanstaat en wat er nu gebeurt; wat op jou wacht, licht op. |
| [3.10.2](../../releases/tag/v3.10.2) | **Foto's uit is echt uit:** staan foto's uit in de Hub, dan komt de slideshow niet in beeld (een pauze toont alleen het pauzeteken) en verdwijnt "Bekijk je foto's" van de gastenpagina. |
| [3.10.1](../../releases/tag/v3.10.1) | **Slideshow duidelijker:** pauzeert de host de muziek, dan zegt de slideshow dat bovenaan. De naam en het bericht staan nu helemaal zichtbaar onder de foto. |
| [3.10.0](../../releases/tag/v3.10.0) | **Fotoalbum als slideshow:** het fotoalbum als slideshow op de schermen (altijd, of als de muziek stilstaat), met een QR-code om alle foto's te downloaden. Gasten zien alleen hun eigen foto's, foto's sturen kan uit, berichten hebben een wachtrij en Hierna toont de hoezen. |
| [3.9.1](../../releases/tag/v3.9.1) | **Veiliger:** de instellingen van de Hub (PIN en Spotify-login) zijn alleen nog leesbaar voor jouw gebruiker, een verkeerde PIN blokkeert steeds langer, en het dashboard en de gastenpagina sturen extra beveiligingsheaders mee. |
| [3.9.0](../../releases/tag/v3.9.0) | **Linux-app en feestupdate:** FeestDisplay als AppImage voor Fedora, Bazzite en SteamOS (Steam Deck). Gasten sturen foto's mee (met fotoalbum), berichten kunnen zonder goedkeuring, een groot pauzeteken, songteksten uit te zetten, en de quiz verklapt niets meer. |
| [3.8.1](../../releases/tag/v3.8.1) | **Intro op de gastenpagina:** wie de QR-code scant, ziet eerst kort het logo en de maker, net als op het scherm. |
| [3.8.0](../../releases/tag/v3.8.0) | **Songtekst later tonen:** loopt de tekst voor op wat je hoort, zet hem dan in het Hub-dashboard bij **Feest** 0,5 tot 3 seconden later, voor alle schermen tegelijk. |
| [3.7.3](../../releases/tag/v3.7.3) | **Opgelost:** songteksten liepen soms een paar seconden voor. Het scherm kiest nu de versie van de tekst die precies bij de lengte van het nummer past. |
| [3.7.2](../../releases/tag/v3.7.2) | **Opgelost:** op een Android TV ontbrak de vage cover op de achtergrond, waardoor de kleurtoon anders was dan in de webapp. Nu ziet de tv er hetzelfde uit. |
| [3.7.1](../../releases/tag/v3.7.1) | **Opgelost:** een tv bleef soms zonder songtekst bij een nummer dat de webapp wel had. Het scherm onthoudt "niet gevonden" niet meer voorgoed en probeert het later opnieuw. |
| [3.7.0](../../releases/tag/v3.7.0) | **Wat is er nieuw:** na een update toont het Hub-dashboard één keer kort wat er veranderd is. Niet bij het eerste gebruik, en uit te zetten in de popup of bij **Hub**. |
| [3.6.9](../../releases/tag/v3.6.9) | **De Hub onthoudt je Jam-link weer**, ook na een herstart, zolang hij werkt. Hij test de link bij het starten en elke 10 minuten, en haalt hem weg als hij niet meer werkt of als er een ander Spotify-account speelt. |
| [3.6.8](../../releases/tag/v3.6.8) | **Opgelost:** *Nog geen Jam-link* stond in het dashboard ook als er wel een link was. Nu alleen als het veld leeg is. |
| [3.6.7](../../releases/tag/v3.6.7) | **Opgelost:** een nieuwe Jam-link werd soms geweigerd met *Die Jam-link werkt niet (meer)*. De Hub weigert nu alleen nog links die nergens meer heen gaan. |
| [3.6.6](../../releases/tag/v3.6.6) | **CodeAura** is weer de uitgever van de Windows-installer en de eigenaar in de licentie; het opstartscherm blijft *door Mike den Hertog*. |
| [3.6.5](../../releases/tag/v3.6.5) | **De maker op zijn plek:** het opstartscherm zegt *door Mike den Hertog*, en de Windows-installer noemt hem als uitgever. |
| [3.6.4](../../releases/tag/v3.6.4) | **De Jam-link blijft kloppen.** De Hub onthoudt hem niet meer (elk feest een nieuwe Jam), controleert hem bij het opslaan en elke 10 minuten, en haalt hem weg als hij niet meer werkt of als er een ander Spotify-account gaat spelen. Zonder link knippert de kaart **Spotify Jam** in het dashboard, met de uitleg waarom. |
| [3.6.3](../../releases/tag/v3.6.3) | **Een nieuwe gastenpagina.** Het logo bovenaan, een welkomstkaart met wat je vanavond kunt doen en een knop *Doe mee*, daarna een kaartje met je naam, punten en plek. *Nu speelt* groter, kopjes met icoontjes, de groene stijl van de rest. |
| [3.6.2](../../releases/tag/v3.6.2) | **Rondleiding:** de knop *Volgende* viel buiten het uitlegkaartje. De stappen staan nu op een eigen regel boven de knoppen, en het kaartje past altijd in het venster. |
| [3.6.1](../../releases/tag/v3.6.1) | **Eerst de Hub instellen.** Bij de eerste start van de Windows- of Mac-app is **Hub instellen** de hoofdknop: daar kies je je PIN. Pas daarna kan het feestscherm open, ook via de menubalk, de taakbalk of het Dock. |
| [3.6.0](../../releases/tag/v3.6.0) | **Een Hub die je wegwijs maakt.** De eerste keer een **rondleiding** door het dashboard (met *Tutorial overslaan*, en *Uitleg* om hem terug te zien), **Aan de slag** met wat er nog moet gebeuren, snelle links in de kop. **Je eigen PIN:** een nieuwe Hub vraagt bij de eerste keer om een PIN, twee keer ingevuld; oudere Hubs vragen één keer om een eigen PIN. **[Hub op Proxmox](docs/hub/proxmox.md)** met één commando. Het speel-icoon bij de accounts staat weer recht. |
| [3.5.1](../../releases/tag/v3.5.1) | **Het Hub-dashboard op een PC:** geen lege vlakken meer naast de lange kaart Feest. Op een breed scherm staan Muziek, Jam en Melding naast elkaar, daaronder Feest (twee kolommen breed) naast Pauze, Wifi en Hub. Op een tablet twee kolommen, op een telefoon één. |
| [3.5.0](../../releases/tag/v3.5.0) | **Een nieuw FeestDisplay-venster** voor Windows en Mac: wat er speelt met de hoes, een voortgangsbalk en knoppen voor vorige, afspelen/pauzeren, volgende en volume; het adres en de PIN van de Hub met **Kopieer**, en hoeveel schermen online zijn; updates in een eigen kaart. Het feestscherm opent niet meer vanzelf bij het starten: dat doe je met **Scherm openen**. |
| [3.4.0](../../releases/tag/v3.4.0) | **FeestDisplay in de menubalk en de taakbalk.** Zolang de Mac- of Windows-app draait, staat er een FeestDisplay-icoon in de menubalk (Mac) of bij de klok (Windows). Daar zie je wat er speelt, bedien je de muziek (vorige, afspelen/pauzeren, volgende, volume) en open je het scherm, het dashboard of het FeestDisplay-venster. |
| [3.3.0](../../releases/tag/v3.3.0) | **Branding update: een nieuw logo en nieuwe kleuren.** Een S met een stip, in groen, op de site, het feestscherm, de Hub, de gastenpagina, de Home Assistant-kaart en de Windows-, Mac- en Android TV-apps. Updates van de desktop-app tonen een voortgangsbalk bij het downloaden en een venster bij het installeren; op Windows zie je het installatieprogramma. Het Mac-installatievenster heeft het logo. |
| [3.2.1](../../releases/tag/v3.2.1) | **Windows werkt zichzelf nu echt bij.** De updater van 2.7.0 t/m 3.2.0 kon de setup niet starten, en zolang er een update klaarstond sloot FeestDisplay bij het starten meteen weer af. Installeer 3.2.1 één keer met de hand; daarna gaan updates vanzelf. Na een update bij het starten openen de Windows- en Mac-app ook het feestscherm weer. |
| [3.2.0](../../releases/tag/v3.2.0) | **Meteen volledig scherm:** de Windows- en Mac-app openen het feestscherm over de hele monitor (met Edge, Chrome of Brave). In een andere browser vraagt een grote knop om één klik of F. |
| [3.1.1](../../releases/tag/v3.1.1) | De Windows- en Mac-app starten de Hub ook als poort 8770 na een update nog even bezet is; blijft hij bezet, dan zegt het venster door welk programma. |
| [3.1.0](../../releases/tag/v3.1.0) | **Opstartscherm:** het feestscherm begint met het FeestDisplay-logo, de naam en de maker, en vervaagt dan in het scherm. Overslaan kan met `?splash=0`. |
| [3.0.1](../../releases/tag/v3.0.1) | **Stem het volgende nummer** duurt nu **60 seconden**, met een aftelklok op het scherm en op de telefoon. |
| [3.0.0](../../releases/tag/v3.0.0) | **Een gloednieuwe FeestDisplay.** Nieuwe feestspellen: **Stem het volgende nummer** (de winnaar gaat in de wachtrij), **Muziekbingo** met een eigen kaart op elke telefoon, **berichten van gasten** in een balkje boven de songtekst en de **stand van de avond** met een winnaar op alle schermen. Kies een **afspeellijst** voor de spellen in het dashboard. |
| [2.10.2](../../releases/tag/v2.10.2) | **Mac:** de app bereikt Spotify en GitHub weer. Had je 2.10.0 of 2.10.1 op de Mac, installeer deze versie dan één keer met de hand. |
| [2.10.1](../../releases/tag/v2.10.1) | De Hub wisselt nooit meer zelf van Spotify-account: alleen jij kiest het actieve account. |
| [2.10.0](../../releases/tag/v2.10.0) | **Account-wisselaar:** koppel tot vijf Spotify-accounts aan de Hub en kies in het dashboard met één tik welk account actief is. |
| [2.9.0](../../releases/tag/v2.9.0) | **Hub op een server werkt zichzelf bij**, elke nacht, en je kiest de PIN bij de eerste start. **Mac-installer:** de `.dmg` opent als venster om FeestDisplay naar Apps te slepen. **Smalle schermen** (Home Assistant-kaart, tablet, telefoon) passen beter. |
| [2.8.0](../../releases/tag/v2.8.0) | **Nieuwe look:** meldingen, de pauze, de quiz en *Hierna* zijn glas over de wazige hoes; iconen in plaats van emoji; een animatie bij elk nieuw nummer. **Hub op een Linux-server** met systemd of Docker, en het scherm op `http://<hub>:8770/scherm/`. **De tv-app toont hetzelfde scherm als de webapp**, rechtstreeks van de Hub. |
| [2.7.1](../../releases/tag/v2.7.1) | **Ook de Mac-app werkt zichzelf bij**, net als op Windows: downloaden op de achtergrond, installeren bij de volgende start of met **Nu bijwerken**. De Mac-app (Apple silicon) staat vanaf nu bij elke release. |
| [2.7.0](../../releases/tag/v2.7.0) | **Automatische updates op Windows.** FeestDisplay kijkt bij het starten en daarna elke 6 uur of er een nieuwe versie is, downloadt die op de achtergrond en installeert hem bij de volgende start, of meteen met **Nu bijwerken**. Je instellingen blijven bewaard. Het versienummer staat in de titel van het FeestDisplay-venster. |
| [2.6.0](../../releases/tag/v2.6.0) | **Feestspellen:** komende nummers op het scherm, 👎 stemmen om over te slaan, 🎤 *Raad het nummer* en de gastenpagina op `http://<hub>:8770/gast`. |
| [2.5.1](../../releases/tag/v2.5.1) | Kan een scherm de Hub niet bereiken, dan staat er bovenin een rode melding **⚠️ Hub niet verbonden**, met de reden erbij. |
| [2.5.0](../../releases/tag/v2.5.0) | Spotify koppel je **alleen nog in de Hub**. Alle schermen tonen het nummer van dat account; de schermen hebben geen eigen Spotify-login meer. |
| [2.4.2](../../releases/tag/v2.4.2) | FeestDisplay staat in **HACS** als dashboardkaart voor Home Assistant. |

Alle versies en downloads vind je bij [Releases](../../releases).

---

## 🧭 Hoe het in elkaar zit

<img src="https://raw.githubusercontent.com/CodeAura/SpotiParty/main/docs/images/overview.svg" alt="De Hub in het midden: hij leest je Spotify-account en stuurt alle schermen aan (Android TV, PC, Raspberry Pi, Home Assistant); jij bedient hem via het dashboard, gasten via de gastenpagina" width="860">

De **Hub** is het hart: een klein programma op je PC of Raspberry Pi met een admin-dashboard op poort **8770**. Daar
koppel je één keer je Spotify-account en de link van je Jam, en alle schermen in huis volgen dat.

| | 💻 PC (Windows of Mac) | 🍓 Raspberry Pi | 📺 Android TV | 🏠 Home Assistant |
|---|---|---|---|---|
| **Rol** | Scherm **en** Hub | Scherm en/of Hub | Scherm | Scherm (kaart) |
| **Toont** | Je Spotify-account, via de Hub | Je Spotify-account, via de Hub | Wat er op de tv speelt, of het account van de Hub | Elke `media_player`, of het account van de Hub |
| **Nodig** | `FeestDisplay-Setup-<versie>.exe`, of de `.dmg` op een Mac met Apple silicon | Raspberry Pi OS (64-bit) met desktop | ADB en een PC om te bouwen | Home Assistant, liefst met HACS |
| **Updates** | Vanzelf (Windows vanaf 2.7.0, Mac vanaf 2.7.1) | `sudo ./pi/install.sh` opnieuw | Opnieuw bouwen en installeren | Via HACS |
| **Tijd** | ± 5 min | ± 10 min | ± 20 min | ± 5 min |

---

## 🚀 Snel aan de slag

1. **Installeer de Hub.** Het makkelijkst met de Windows- of Mac-app (zie [Webapp op de PC](#-webapp-op-de-pc)) of op een
   [Raspberry Pi](#-raspberry-pi).
2. **Kies je PIN.** Klik in het FeestDisplay-venster op **Hub instellen**: in het dashboard kies je een PIN en vul je
   hem nog een keer in. Daarna kun je het scherm openen. Daarna open je het dashboard ook op je telefoon, op `http://<adres-van-die-pc>:8770`.
3. **Kies waar de muziek vandaan komt:** Spotify, VirtualDJ of rekordbox. Voor een DJ lees je verder bij
   [DJ Mode](docs/hub/dj-mode.md); anders ga je door met stap 4.
4. **Koppel Spotify** bij **🎵 Muziek bedienen** (zie [Spotify koppelen aan de Hub](#-spotify-koppelen-aan-de-hub)).
5. **Plak je Jam-link** bij **🎶 Spotify Jam** en kies **Op alle schermen**.
6. **Zet er schermen bij:** een [tv](#-installeren-op-de-tv), een [Home Assistant-kaart](#-home-assistant) of een tweede
   pc. Ze melden zich vanzelf in het dashboard onder **📺 Schermen**.

---

## 🎛️ De FeestDisplay Hub

De desktop-app en de Raspberry Pi starten de Hub vanzelf. Open daarna `http://<adres-van-die-computer>:8770`. De eerste
keer kies je daar een PIN (twee keer invullen); bij de desktop-app doe je dat op de computer zelf, via **Dashboard** in
het FeestDisplay-venster. Er draait één Hub per netwerk: start je de app op een tweede pc, dan wordt die een scherm van de eerste Hub.

**Op een server die altijd aan staat?** De Hub draait ook zonder scherm op Linux, met systemd of Docker:
`sudo ./server/install.sh` of `cd server && docker compose up -d --build`. Het feestscherm staat dan op
`http://<server>:8770/scherm/`, voor elke browser of smart-tv. Zie [Hub op een Linux-server](docs/hub/linux-server.md).

**Linux, zoals Fedora, Bazzite of een Steam Deck (SteamOS)?** Download `FeestDisplay-linux-x86_64.AppImage` bij de release:
dezelfde app als op Windows en Mac, zonder installatie. Zie [Linux (Fedora, SteamOS, Bazzite)](docs/pc/linux.md).

**Proxmox?** Plak dit in de shell van je Proxmox-host: het maakt een container met de Hub erin. Zie
[Hub op Proxmox](docs/hub/proxmox.md).

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/CodeAura/SpotiParty/main/server/proxmox.sh)"
```

<img src="https://raw.githubusercontent.com/CodeAura/SpotiParty/main/docs/images/hub-dashboard.png" alt="Het Hub-dashboard: vier schermen online, Muziek bedienen met de account-wisselaar (Mike en Sanne), en de Spotify Jam met QR-code" width="860">

| Onderdeel in het dashboard | Wat het doet |
|---|---|
| **📺 Schermen** | Alle FeestDisplay-schermen in huis, met wat er speelt. Groen is online. **Aanwijzen** zet de naam groot op dat scherm; **Naam** geeft het een eigen naam. |
| **🎵 Muziek bedienen** | Spotify koppelen, en daarna vorige, afspelen/pauze, volgende en het volume, op welk apparaat je account ook speelt. Koppel tot vijf accounts en kies zelf met één tik welk account actief is. |
| **🎶 Spotify Jam** | Eén Jam-link voor alle schermen, met een voorbeeld van de QR-code. |
| **🎉 Feest** | Hoeveel komende nummers de schermen tonen, de Skip-stemmen en *Raad het nummer*. Zie [Feestspellen](#-feestspellen). |
| **💬 Melding** | Een bericht ("De pizza's zijn er! 🍕") groot op de schermen die je kiest, in de stijl Gewoon, Feest of Belangrijk. |
| **⏸️ Korte pauze** | Een aftelklok van 5 tot 30 minuten, of zelf gekozen. Als je wilt, pauzeert de Hub ook de muziek en zet hem na afloop weer aan. |
| **📶 Gasten-wifi** | Een QR-code naast de Jam-code, zodat gasten met één scan op je gastennetwerk zitten. |
| **⚙️ Hub** | De naam van de Hub en een eigen PIN. |

> [!WARNING]
> **Windows** vraagt de eerste keer of FeestDisplay op het netwerk mag. Kies **Privénetwerken**, anders kunnen de tv en
> je telefoon de Hub niet bereiken. Zet poort 8770 **niet** open in je router: de Hub hoort alleen in je eigen netwerk.

Alles wat iets verandert, vraagt de PIN. Na vijf foute pogingen wacht de Hub een minuut. Meer in
[docs/hub](docs/hub/hub-dashboard.md).

---

## 🔑 Spotify koppelen aan de Hub

Sinds versie 2.5.0 koppel je Spotify **op één plek: de Hub**. Daarvoor heb je een eigen, gratis Spotify-app nodig.
Spotify vraagt dit om te weten welke app je login gebruikt.

<img src="https://raw.githubusercontent.com/CodeAura/SpotiParty/main/docs/images/spotify-app.svg" alt="Schematisch: het formulier Create app met Redirect URI en Web API gemarkeerd" width="860">

1. Ga naar **[developer.spotify.com/dashboard](https://developer.spotify.com/dashboard)**, log in met je eigen
   Spotify-account en kies **Create app**.
2. Vul een naam en een omschrijving in, wat je maar wilt.
3. Zet bij **Redirect URIs** precies dit adres:

   ```
   http://127.0.0.1:8770/spotify/callback
   ```

   Log je in vanaf je telefoon, of draait de Hub op een server? Zet dan ook `https://feestdisplay.nl/callback.html` erbij.

   Het dashboard toont het ook bij **🎵 Muziek bedienen**. Gebruik `127.0.0.1`, niet `localhost`: dat weigert Spotify.
4. Vink **Web API** aan en kies **Save**.
5. Kopieer de **Client ID** (32 tekens met cijfers en de letters a tot en met f), plak hem in het dashboard en klik
   **Inloggen bij Spotify**.
6. Opent je browser daarna `127.0.0.1` en lukt dat niet? Kopieer dan het hele adres uit de adresbalk, plak het in het
   dashboard en klik **Koppelen**.

> [!IMPORTANT]
> Sinds februari 2026 gelden strengere regels voor apps in *Development Mode*: de eigenaar van de app heeft
> **Spotify Premium** nodig, je mag **één** Client ID hebben en er mogen maximaal **vijf** accounts inloggen (onder
> **User Management**). Bron: [Spotify for Developers, migratiegids februari 2026](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide).
> Gasten die alleen via de Jam nummers toevoegen, hoeven niets: zij gebruiken hun eigen Spotify.

---

## 🎉 Feestspellen

Alles stel je in het Hub-dashboard in, bij **🎉 Spellen**, **💬 Berichten & foto's**, **📺 Scherm & songtekst** en **👎 Skip-stemmen**. Ze werken op de Windows- en Mac-app, de Android TV-app,
de Raspberry Pi en de Home Assistant-kaart.

<img src="https://raw.githubusercontent.com/CodeAura/SpotiParty/main/docs/images/party-games.png" alt="Feestspellen: op het scherm de stemkaart voor het volgende nummer onder de nummerinfo, een berichtje van een gast boven de songtekst en de muziekbingo; daaronder de winnaar van de avond met de top 5; op de telefoon de gastenpagina met naam en punten, stemmen en de bingokaart" width="860">

| | |
|---|---|
| **Komende nummers** | De schermen tonen de volgende **1, 3 of 5** nummers uit de wachtrij van je Spotify-account, of geen. |
| **👎 Stemmen om over te slaan** | Gasten scannen de QR-code en tikken op **Skip**. Bij genoeg stemmen (instelbaar, standaard 3) slaat de Hub het nummer over. Het scherm toont hoeveel stemmen er zijn. |
| **🎤 Raad het nummer** | Bij elk nieuw nummer blijven titel, hoes en songtekst **15 seconden** verborgen. Gasten raden op hun telefoon: snel de titel goed levert tot **100 punten** op, de artiest goed de helft, met maximaal **3 pogingen** per nummer. Daarna verschijnen het antwoord en de **top 5**. |
| **Stem het volgende nummer** | Gasten kiezen op hun telefoon uit drie nummers uit een afspeellijst. Er wordt **60 seconden** gestemd; zolang staat de stemkaart met een aftelklok op de plek van *Hierna*. Daarna zet de Hub de winnaar in de wachtrij en is *Hierna* terug. Goed gekozen: **10 punten**. |
| **Muziekbingo** | Elke gast krijgt op zijn telefoon een kaart met 16 titels uit een afspeellijst. Wat speelt, kleurt groen; wie een volle rij, kolom of diagonaal heeft, tikt op **Bingo!** en staat groot op het scherm (**150, 100, 50 punten**). |
| **Berichten van gasten** | Gasten sturen een kort berichtje; jij keurt het goed en het staat even in een balkje boven de songtekst. |
| **Stand van de avond** | De punten van alle spellen bij elkaar. Aan het eind zet je de winnaar met de top 5 groot op alle schermen. |

Gasten doen mee via de **gastenpagina** op `http://<hub-ip>:8770/gast`: de Jam-link en alle spellen in één. Staat er een
spel aan, dan leidt de QR-code op de schermen daarheen. Uitleg per spel: [Feestspellen](docs/hub/feestspellen.md).

> [!NOTE]
> Gasten moeten op **hetzelfde netwerk** zitten als de Hub. Een afgeschermd gasten-wifi kan de gastenpagina niet
> bereiken.

---

## 💻 Webapp op de PC

### Windows-app (aanbevolen)

Download bij de nieuwste [**Release (4.6.0)**](../../releases/latest):

| Bestand | Installeren |
|---|---|
| [`SpotiParty-Setup-4.6.0.exe`](../../releases/download/v4.6.0/SpotiParty-Setup-4.6.0.exe) | Voor **Windows 10/11** (64-bit). Dubbelklik en volg de stappen. FeestDisplay komt in het Startmenu en, als je dat aanvinkt, op je bureaublad. Er zijn geen beheerdersrechten nodig. Verwijderen gaat via **Instellingen → Apps**. |

FeestDisplay start de Hub en opent het FeestDisplay-venster: wat er speelt, het adres en de **PIN** van het dashboard, en
de knoppen **Scherm openen** en **Dashboard**. Met **Scherm openen** komt het feestscherm in een eigen venster, zonder
tabbladen. Sluit je het FeestDisplay-venster, dan stopt FeestDisplay.

> [!WARNING]
> De app is niet bij Microsoft geregistreerd. Daarom toont Windows bij de **eerste** start *"Windows heeft uw pc
> beschermd"*. Klik **Meer informatie** en dan **Toch uitvoeren**.

**Updaten gaat vanzelf** (vanaf 2.7.0). Staat er een nieuwe versie klaar, dan zie je dat in het FeestDisplay-venster.
De update wordt geïnstalleerd bij de volgende start, of meteen met **Nu bijwerken**; de schermen stoppen dan even.
Kom je van 2.6.0 of ouder, draai dan één keer met de hand de nieuwe setup.

### Mac en Linux

Voor een **Mac** staan `FeestDisplay-macos-apple-silicon.dmg` en `FeestDisplay-macos-intel.dmg` bij de nieuwste release:
open hem en sleep **FeestDisplay** naar **Apps**. Vanaf 2.7.1 werkt ook de Mac-app zichzelf bij.

Voor **Linux** (Fedora, Bazzite, SteamOS op de Steam Deck, Ubuntu, Arch, ...) staat
`FeestDisplay-linux-x86_64.AppImage` bij de release: één bestand, zonder installatie en zonder sudo. Maak het uitvoerbaar
(`chmod +x`, of in je bestandsbeheer: Eigenschappen → Uitvoeren als programma) en dubbelklik. Het is dezelfde app als op
Windows en Mac, met de Hub erin, en werkt zichzelf bij. Zie [Linux (Fedora, SteamOS, Bazzite)](docs/pc/linux.md).

### Starten met Python

Heb je [Python 3](https://www.python.org/downloads/)? Start dan de app met Hub:

```bash
python desktop/feestdisplay_app.py
```

Of alleen het scherm (op Windows kan dat ook met een dubbelklik op `web/start.cmd`):

```bash
python web/serve.py
```

Het scherm draait op `http://127.0.0.1:8769/index.html`. Dat luistert alleen op je eigen pc; niemand anders in het
netwerk kan erbij. Draait de Hub op een andere computer, vul dan het adres in bij ⚙ → **FeestDisplay Hub**.

### Instellen

<img src="https://raw.githubusercontent.com/CodeAura/SpotiParty/main/docs/images/web-settings.png" alt="Het instellingenscherm van een FeestDisplay-scherm: Spotify via de Hub, de Jam-link en het adres van de Hub" width="420">

Open de instellingen met **S**, of met de ⚙ die verschijnt zodra je de muis beweegt. Kies bij **Wat speelt er?**
*Spotify via de Hub* of een *Home Assistant media player*. Spotify en de Jam-link stel je in het Hub-dashboard in;
op het scherm zelf geef je hooguit het adres van de Hub en een naam voor dit scherm.

Druk op **F** voor volledig scherm. De muisaanwijzer verdwijnt vanzelf na 2,5 seconde. Sluit je de pc op een tweede
scherm of beamer aan, dan heb je zo een feestscherm.

---

## 🍓 Raspberry Pi

Een Raspberry Pi 4 of 5 aan een tv of beamer is een prima vast feestscherm, en kan meteen de Hub zijn. Je hebt
**Raspberry Pi OS (64-bit) met desktop** nodig, Bookworm of nieuwer, met automatisch inloggen aan.

```bash
git clone https://github.com/CodeAura/SpotiParty.git FeestDisplay
cd FeestDisplay
sudo ./pi/install.sh
sudo reboot
```

| Wat je wilt | Commando |
|---|---|
| Scherm + Hub (standaard) | `sudo ./pi/install.sh` |
| Alleen een scherm, Hub elders | `sudo ./pi/install.sh --hub 192.168.1.20` |
| Alleen de Hub (Pi zonder scherm) | `sudo ./pi/install.sh --no-screen` |
| Een eigen naam in het dashboard | `sudo ./pi/install.sh --name "Keuken"` |
| Verwijderen | `sudo ./pi/install.sh --uninstall` |

Bijwerken: `git pull` en `sudo ./pi/install.sh` opnieuw; je instellingen blijven bewaard. Meer in
[docs/raspberry-pi](docs/raspberry-pi/README.md).

---

## 📺 Installeren op de tv

Dit werkt op Android TV en Google TV met Android 8 of nieuwer, zoals Chromecast met Google TV, Sony, Philips,
TCL, Hisense en NVIDIA Shield. Je installeert één app: **FeestDisplay**. Die toont hetzelfde scherm als de webapp,
rechtstreeks van je Hub (`http://<hub>:8770/scherm/`). Werkt de Hub zichzelf bij, dan heeft de tv meteen de nieuwe
versie: de app zelf hoef je daarvoor niet opnieuw te installeren.

<img src="https://raw.githubusercontent.com/CodeAura/SpotiParty/main/docs/images/tv-install.svg" alt="Vijf stappen: debuggen aan, bouwen, installeren, toegang geven, openen en verbinden met de Hub" width="860">

### Stap 1: Debuggen aanzetten op de tv

1. Ga naar **Instellingen → Systeem → Over** en klik **7 keer** op **Android TV OS-build**. Je ziet daarna
   *"Je bent nu ontwikkelaar"*.
2. Zet in **Instellingen → Systeem → Ontwikkelaarsopties** de optie **USB-foutopsporing** aan, of
   **Netwerkfoutopsporing** als je tv die heeft.
3. Noteer het IP-adres van de tv. Dat vind je onder **Instellingen → Netwerk en internet → je wifi-netwerk**.

### Stap 2: De apps bouwen op je PC

Je hebt **JDK 17** en de **Android SDK** (platform 34) nodig. Installeer je
[Android Studio](https://developer.android.com/studio), dan krijg je beide.

```bash
git clone https://github.com/CodeAura/SpotiParty.git FeestDisplay
cd FeestDisplay/android/feestdisplay
./gradlew assembleRelease
cd ../..
```

Op Windows schrijf je `gradlew.bat assembleRelease` in plaats van `./gradlew assembleRelease`.

### Stap 3: Installeren

```bash
adb connect 192.168.1.50
```

Vervang `192.168.1.50` door het IP-adres van je tv. Op de tv verschijnt **"USB-foutopsporing toestaan?"**: kies
**Toestaan**. Installeer daarna de app:

```bash
adb install -r android/feestdisplay/app/build/outputs/apk/release/app-release.apk
```

Had je de oude **Lyrics**-app nog? Die is niet meer nodig: `adb uninstall io.github.cleanyourtv.lyrics`.

### Stap 4: Toegang geven

FeestDisplay moet kunnen zien wat er speelt. Dat heet in Android **Meldingstoegang**. FeestDisplay leest daarbij
geen enkele melding.

**Via de instellingen van de tv:** ga naar **Instellingen → Apps → Speciale app-toegang**.

| Instelling | | Waarvoor |
|---|---|---|
| **Meldingstoegang** → FeestDisplay | ✅ verplicht | Zien welk nummer er speelt |
| **Weergeven vóór andere apps** → FeestDisplay | ⭕ optioneel | FeestDisplay mag vanzelf openen zodra Spotify begint te spelen |

**Of via ADB:** sommige tv's verstoppen deze schermen. Het eerste commando geeft Meldingstoegang:

```bash
adb shell cmd notification allow_listener io.github.cleanyourtv.partymode/io.github.cleanyourtv.partymode.PartyListener
```

Het tweede commando is optioneel:

```bash
adb shell appops set io.github.cleanyourtv.partymode SYSTEM_ALERT_WINDOW allow
```

> [!TIP]
> Ben je klaar, zet **USB-/Netwerkfoutopsporing** dan weer uit in de Ontwikkelaarsopties. Zolang dat aan staat,
> kan elk apparaat in je netwerk vragen om de tv te bedienen.

### Stap 5: Openen en verbinden met de Hub

1. Open **FeestDisplay** op de tv.
2. De tv **zoekt de Hub zelf** op het netwerk, laadt het scherm van de Hub en verschijnt in het dashboard onder
   **Schermen**. De Jam-link, de komende nummers, meldingen, de pauze en de feestspellen komen allemaal uit de Hub.
3. Vindt de tv de Hub niet (sommige routers blokkeren dat), vul dan op de tv het adres in dat in het dashboard staat,
   bijvoorbeeld `192.168.1.20:8770`, en kies **Verbinden**.
4. Met **Menu** op de afstandsbediening open je de instellingen van het scherm: de naam van de tv, het adres van de
   Hub en **FeestDisplay vanzelf openen als Spotify begint te spelen** (standaard uit).

Heeft de Hub geen nummer (er is nog geen Spotify-account gekoppeld), dan toont de tv wat er op de tv zelf speelt.
De afstandsbediening pauzeert en slaat over, ook als de muziek van de Hub komt.

---

## 🏠 Home Assistant

FeestDisplay is een kaart voor je Home Assistant-dashboard: als gewone kaart of over het hele scherm, voor een
wandtablet of een tv met je dashboard. De kaart volgt elke `media_player` (Spotify, Sonos, Cast, Music Assistant…)
en toont met de Hub het nummer van je Spotify-account, met songtekst, Jam-code, meldingen, de pauze en de feestspellen.

### Stap 1: Installeren via HACS (aanbevolen)

Met [HACS](https://hacs.xyz) installeer je FeestDisplay in één klik, en krijg je updates vanzelf te zien.

[![Open je Home Assistant en voeg FeestDisplay toe aan HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=CodeAura&repository=SpotiParty&category=plugin)

1. Klik op de knop, controleer het adres van je Home Assistant en klik **Open link**.
2. Klik in HACS op **Downloaden** (of later **Bijwerken**) en herlaad de browser met **Ctrl+F5**.

Werkt de knop niet? Ga dan naar **HACS → ⋮ → Aangepaste repositories**, plak `https://github.com/CodeAura/SpotiParty`,
kies type **Dashboard**, klik **Toevoegen** en daarna **Downloaden**.

<details>
<summary><b>Zonder HACS installeren</b></summary>

1. Download [**`feestdisplay-card.js`**](../../releases/latest/download/feestdisplay-card.js) bij de
   [nieuwste release](../../releases/latest). Het is één bestand; het hele scherm zit erin.
2. Zet het in **`/config/www/feestdisplay/`**, met de add-on **File editor**, **Studio Code Server** of **Samba share**.
   Bestond de map `www` nog niet? Herstart Home Assistant dan één keer.
3. Voeg het toe bij **Instellingen → Dashboards → ⋮ → Bronnen**: `/local/feestdisplay/feestdisplay-card.js`, type
   **JavaScript-module**.

Een update is hetzelfde bestand opnieuw neerzetten, en daarna **Ctrl+F5**.
</details>

### Stap 2: Kaart toevoegen

Kies **✏️ Dashboard bewerken → + Kaart toevoegen**, zoek **FeestDisplay**, of plak dit in de code-editor van een
handmatige kaart:

```yaml
type: custom:feestdisplay-card
hub: http://192.168.1.20:8770
fullscreen: true
```

Vervang `192.168.1.20` door het adres van de pc of Pi waar de Hub draait. Dat staat in het FeestDisplay-venster op die
pc, en bovenaan het Hub-dashboard.

### Stap 3: Instellingen van de kaart

| Instelling | Wat het doet |
|---|---|
| `hub: http://…:8770` | Het adres van je FeestDisplay Hub. **Nodig** voor de Jam-code, meldingen, de pauze, de feestspellen en het nummer van je Spotify-account: een webpagina in Home Assistant kan de Hub niet zelf vinden. |
| `fullscreen: true` | Over het hele Home Assistant-venster, zonder zijbalk en kopregel. Met **✕** linksboven ga je terug naar het dashboard. |
| `height: 600px` | De hoogte als gewone kaart (standaard `480px`). |
| `entity: media_player.woonkamer` | Een vaste speler. Zonder deze regel volgt FeestDisplay de speler die op dat moment speelt. |
| `name: Woonkamer-tablet` | De naam van dit scherm in het Hub-dashboard. |

<table><tr>
<td><img src="https://raw.githubusercontent.com/CodeAura/SpotiParty/main/docs/images/web-card.png" alt="FeestDisplay als smalle kaart in een dashboard: hoes, titel, het eerstvolgende nummer, de songtekst en de QR-code" width="260"></td>
<td>

**Werkt meteen, zonder token.** De kaart leest de spelers uit je eigen dashboard.

**Smalle kaart?** Dan zet FeestDisplay alles onder elkaar, zoals links.

**Wandtablet of tv met je dashboard?** Gebruik `fullscreen: true`, of zet de kaart alleen in een weergave van het
type **Paneel**.

**Instellingen in de kaart:** klik erin en druk op **S**, of beweeg de muis en klik op ⚙. Daar zie je ook of de
kaart met de Hub verbonden is.

</td>
</tr></table>

> [!NOTE]
> Open je Home Assistant via **https://** (bijvoorbeeld Nabu Casa), dan mag de kaart de Hub op `http://` niet
> bereiken: dat blokkeert de browser. Open je dashboard op dat scherm via het lokale adres, bijvoorbeeld
> `http://homeassistant.local:8123`.

---

## 🎶 Een Spotify Jam starten

Met een Jam zetten je vrienden nummers in jouw wachtrij, vanaf hun eigen telefoon.

1. Open Spotify op je telefoon en zet muziek aan op je tv, pc of speaker.
2. Tik op het **apparaat-icoon** of de **drie puntjes** en kies **Start een Jam**.
3. Zet in de **Jam-instellingen** de optie **Gasten mogen afspelen bedienen** uit. Dan kunnen vrienden alleen
   nummers toevoegen: niet overslaan, pauzeren of het volume veranderen. (Overslaan kan dan nog wel met de
   [Skip-stemmen](#-feestspellen), als je die aanzet.)
4. Tik op **Uitnodigen → Link kopiëren** en plak de link in het Hub-dashboard bij **🎶 Spotify Jam**.

Stopt de Jam, dan werkt de oude link niet meer. Start dan een nieuwe Jam en plak de nieuwe link.

---

## ⌨️ Opties en sneltoetsen

| Toets (PC / HA) | Wat het doet |
|---|---|
| **S** of **M** | Instellingen openen of sluiten |
| **F** | Volledig scherm |
| **Esc** | Instellingen sluiten |

| Knop (Android TV) | Wat het doet |
|---|---|
| **Menu** | De instellingen van het scherm (naam, Hub-adres, Vanzelf openen) |
| **↻ Nieuwe Jam**, twee keer **OK** | Een Jam-link die je met de telefoon zette weghalen |

| Toevoeging aan de URL | Wat het doet |
|---|---|
| `?source=spotify` / `?source=ha` | De bron kiezen zonder de instellingen te openen |
| `&entity=media_player.x` | De Home Assistant-speler die FeestDisplay volgt |
| `&hub=192.168.1.20:8770` | Het adres van de Hub |
| `&kiosk=1` | Geen knoppen in beeld (**S** werkt nog wel) |
| `&jam=0` | De Jam-QR-code niet tonen |
| `&splash=0` | Geen opstartscherm (logo, naam en maker) bij het openen |

---

## 🛠 Problemen oplossen

| Probleem | Oplossing |
|---|---|
| **⚠️ Hub niet verbonden** bovenin | Het scherm bereikt de Hub niet. Draait de app of de Pi met de Hub? Klopt het adres (⚙ → **FeestDisplay Hub**, of `hub:` in de kaart)? Zit het scherm op hetzelfde netwerk? De melding verdwijnt vanzelf zodra de Hub terug is. |
| *"Koppel je Spotify aan de Hub"* | Er is nog geen Spotify-account gekoppeld. Doe dat in het dashboard bij **🎵 Muziek bedienen**. |
| Spotify: *"INVALID_CLIENT: Invalid redirect URI"* | De Redirect URI in je Spotify-app wijkt een teken af. Gebruik precies `http://127.0.0.1:8770/spotify/callback`, nooit `localhost`. |
| Spotify: *"geen toegang"* of *"forbidden"* | Zet het account onder **User Management** van je Spotify-app, en controleer of de eigenaar van de app (nog) Premium heeft. |
| Tv en telefoon vinden de Hub niet | Windows: sta FeestDisplay toe op **Privénetwerken** (Windows Defender Firewall). Op de tv: vul het adres van de Hub in via **Menu**. |
| Gasten komen niet op de gastenpagina | Ze moeten op hetzelfde netwerk zitten als de Hub; een afgeschermd gasten-wifi blokkeert dat. |
| De Windows-app werkt zich niet bij, of start niet meer | Automatisch bijwerken werkt op Windows pas vanaf 3.2.1. Heb je 3.2.0 of ouder, installeer [`SpotiParty-Setup-3.2.1.exe`](../../releases/download/v3.2.1/SpotiParty-Setup-3.2.1.exe) dan één keer met de hand (je instellingen blijven staan). |
| De Mac-app werkt zich niet bij | Dat kan pas vanaf 2.7.1, en alleen als FeestDisplay in **Apps** staat (niet vanaf de `.dmg` of uit Downloads). Sleep [`FeestDisplay-macos-apple-silicon.dmg`](../../releases/latest/download/FeestDisplay-macos-apple-silicon.dmg) één keer met de hand naar **Apps**. |
| **Tv:** *"FeestDisplay mag nog niet zien wat er speelt"* | Zet **Meldingstoegang** aan (stap 4 van de tv-installatie). |
| **Tv:** blijft op *De FeestDisplay Hub zoeken* | Vul het adres van de Hub in op de tv. Controleer of de Hub draait en of tv en Hub in hetzelfde netwerk zitten. |
| *"Geen songtekst voor dit nummer"* | lrclib.net heeft dit nummer niet. Bij heel nieuwe of onbekende nummers komt dat voor. |
| **HA:** HACS meldt *"no feestdisplay-card.js"* | De release mist het kaartbestand. De nieuwste release heeft het wel: werk bij naar de nieuwste versie. |
| **HA:** na een update verandert er niets | Herlaad met **Ctrl+F5**, en kijk bij **Bronnen** dat er maar één `feestdisplay-card.js` staat. |
| **PC:** de app opent niets | Draait FeestDisplay al, of gebruikt een ander programma poort 8769 of 8770? Sluit het andere programma of de oude FeestDisplay. |

Meer oplossingen in [docs/hulp](docs/hulp/problemen-oplossen.md).

---

## 🔒 Privacy

- **Geen eigen server in de cloud.** Er is geen account, geen statistieken en geen tracking. De Hub draait op je eigen
  pc of Pi, alleen in je eigen netwerk.
- **Je gegevens blijven thuis.** Je Spotify-login staat alleen in de Hub (Windows: `%LOCALAPPDATA%\FeestDisplay`, Pi:
  `/var/lib/feestdisplay`). De schermen hebben geen eigen Spotify-login.
- **Spotify:** de Hub vraagt de rechten *user-read-playback-state* en *user-read-currently-playing* (wat er speelt en
  wat erna komt) en *user-modify-playback-state*, zodat jij vanuit het dashboard kunt bedienen, de pauze de muziek kan
  stilzetten en de Skip-stemmen een nummer kunnen overslaan. Inloggen gaat met PKCE, zonder geheime sleutel.
- **De quiz** onthoudt namen en scores alleen in het geheugen van de Hub, tot je ze wist of de Hub stopt.
- **lrclib.net** krijgt alleen de artiest, de titel, het album en de lengte van het nummer, om de songtekst op te
  zoeken.
- **DJ Mode:** Apple (`itunes.apple.com`) krijgt de artiest en titel van het nummer, en wat gasten als verzoeknummer
  zoeken, om de hoes en het jaar op te zoeken. Voor de toonsoort op de DJ-pagina krijgen Deezer de artiest en titel
  en ReccoBeats de ISRC-code, alleen van nummers die niet in de collectie van de DJ staan.
- **Updates:** de Windows- en Mac-app vragen bij GitHub op wat de nieuwste release is, en downloaden die daar.
- **Koppeling intrekken:** ga naar [spotify.com/account/apps](https://www.spotify.com/account/apps/) en kies bij je
  FeestDisplay-app **Toegang verwijderen**, of klik in het dashboard op **Spotify ontkoppelen**.

---

## 🧑‍💻 Voor ontwikkelaars

| Map | Wat erin zit |
|---|---|
| `server/` | De Hub op een Linux-server: `install.sh` (systemd), `proxmox.sh` (een container op Proxmox), `Dockerfile` en `docker-compose.yml` |
| `web/` | Het feestscherm (HTML/JS), plus `serve.py` |
| `hub/` | De Hub: `feestdisplay_hub.py`, het dashboard, de gastenpagina, Spotify en de feestspellen |
| `desktop/` | De desktop-app, de auto-updater, de Windows-installer en de Mac-buildscript |
| `android/` | De Android TV-app `feestdisplay` (een WebView met het scherm van de Hub); `lyrics` is niet meer nodig |
| `pi/` | Het installatiescript voor de Raspberry Pi |
| `tools/build_ha.py` | Maakt `dist/feestdisplay-card.js` voor Home Assistant |
| `docs/` | De volledige [handleiding](https://spotiparty.gitbook.io/spotiparty/), gesynchroniseerd met GitBook |

Een release maak je door een tag als `v2.7.1` te pushen: de workflow **Desktop apps** bouwt dan de Windows-setup en
de Mac-`.dmg`'s en zet die bij de release. Lokaal kan het ook, met `desktop/build-windows.ps1` en
`desktop/build-macos.sh`. Zet ook `dist/feestdisplay-card.js` erbij (na `python tools/build_ha.py`): HACS installeert de
bijlagen van een release. Zie [docs/ontwikkelaars](docs/ontwikkelaars/release-maken.md).

---

## Herkomst en licentie

FeestDisplay begon als add-on voor de [CleanYourTV](https://github.com/Gathin23/cleanyourtv)-launcher. De
pakketnamen (`io.github.cleanyourtv.*`) zijn daarom hetzelfde gebleven. Gebruik je die launcher, dan verschijnt
FeestDisplay daar als kaart, en leveren de songteksten ook *Now playing* in de launcher.

FeestDisplay heeft niets te maken met Spotify AB, VirtualDJ of rekordbox. De merknamen zijn van hun eigenaars.

Vragen? Mail naar [info@feestdisplay.nl](mailto:info@feestdisplay.nl).

© 2026 CodeAura. Alle rechten voorbehouden; zie de [licentievoorwaarden](LICENSE).
