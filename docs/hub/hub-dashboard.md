---
description: De FeestDisplay Hub - het admin-dashboard voor al je schermen.
icon: sliders
---

# Hub en admin-dashboard

De **FeestDisplay Hub** is een klein programma op je PC of Raspberry Pi. Alle schermen op je netwerk melden zich daar. Vanaf het dashboard koppel je Spotify, zet je de Jam-link op alle schermen, bedien je de muziek, start je de feestspellen en stuur je meldingen, een pauze en de gasten-wifi naar je schermen.

```mermaid
flowchart LR
    D[Dashboard<br/>telefoon of PC] -->|PIN| H[FeestDisplay Hub<br/>PC of Raspberry Pi :8770]
    TV[Android TV] -->|vindt de Hub zelf| H
    PC[PC-scherm] --> H
    PI[Raspberry Pi] --> H
    HA[Home Assistant-kaart] --> H
    G[Gasten<br/>/gast] --> H
    H --- SP[(Spotify-account)]
```

## De Hub starten

| Waar | Hoe |
| --- | --- |
| **Desktop-app** (Windows, Mac, of `desktop/feestdisplay_app.py`) | Start vanzelf. Klik op **Dashboard** in het venster: de eerste keer kies je daar je PIN. Daarna toont het venster het adres en de **PIN**. Er draait één Hub per netwerk: een tweede pc wordt een scherm van de eerste. |
| **Raspberry Pi** | `sudo ./pi/install.sh` zet hem als dienst neer. Zie [Raspberry Pi](../raspberry-pi/README.md). |
| **Python** | `python3 hub/feestdisplay_hub.py`: het adres staat in de terminal; de eerste keer kies je de PIN op `http://127.0.0.1:8770` op die computer. |

Open daarna het dashboard op `http://<adres-van-die-computer>:8770`, ook op je telefoon, en vul de PIN in.

### De eerste keer: kies je PIN

* **Een nieuwe Hub** heeft nog geen PIN. Open je het dashboard, dan krijg je **Welkom bij je Hub**: kies een PIN van 4 tot 12 cijfers en vul hem nog een keer in. Makkelijk te raden PIN's zoals `0000` of `1234` gaan niet.
* **Desktop-app:** dat kan alleen op de computer waar FeestDisplay draait, via **Hub instellen** in het venster. Tot er een PIN is, kan het feestscherm nog niet open. Opent iemand het dashboard eerst op een telefoon, dan staat daar dat de PIN op die computer gekozen moet worden. Zo kan niemand anders op je wifi je voor zijn met een eigen PIN.
* **Raspberry Pi en server:** die hebben geen eigen scherm, dus daar kies je de PIN vanaf elk apparaat in je netwerk. Doe dat meteen na het installeren.
* **Een oudere Hub** met een PIN die hij zelf bedacht (de desktop-app of een Raspberry Pi van vóór 3.6.0): na het inloggen vraagt het dashboard één keer om een eigen PIN. Kies er een (twee keer invullen) of klik op **Huidige PIN houden**.
* **Later wijzigen** doe je bij **Instellingen**, onder **Naam en PIN**, bij **PIN wijzigen**: vul de nieuwe PIN twee keer in en klik op **Opslaan**.

## Hoe het dashboard is ingedeeld

![Het dashboard, pagina Overzicht: wat er speelt, de cijfers van de avond en alle schermen in huis](../images/hub-overzicht.png)

Links staat een zijbalk met het logo en een knop per pagina (op een telefoon een balk onderaan, met de laatste drie pagina's onder **Meer**):

| Pagina | Wat erop staat |
| --- | --- |
| **Overzicht** | **Wacht op jou** (verzoeknummers en berichten om goed te keuren); wat er speelt, met vorige, afspelen/pauze, volgende en **Hierna**; **Nu bezig** (het spel, de pauze of de melding van dit moment, met de knop die je dan nodig hebt); **Snel doen** (een melding, de welkomstshow, een pauze van 10 minuten en de tussenstand); de **Schermen**; **De avond in cijfers** (grafieken van de gasten en de gedraaide nummers per minuut, de meest gedraaide artiesten en de punten per gast) en **Aan de slag** |
| **Muziek** | Muziek bedienen, Spotify Jam, Verzoeknummers, Stem het volgende nummer (met de afspeellijst voor de spellen) en Skip-stemmen |
| **Spellen** | Alle feestspellen, bingo en de stand van de avond |
| **Gasten** | De gastenpagina (met de QR-code), Berichten, Foto's en slideshow, Gasten-wifi en Huisregels |
| **Scherm & sfeer** | Welkomstshow, Verrassing, Scherm & songtekst, Melding op het scherm, Decoratie, Geluid, Lampen en Home Assistant |
| **Pauze & afsluiten** | Korte pauze, Afsluiten en Party Break; wat er loopt, staat bovenaan |
| **Instellingen** | De naam van de hub, de [host en wie er meehelpt](#wie-helpt-er-mee) (gasten zien "Feest bij" met de naam van de host), PIN, updates, of de schermen na een update één keer laten zien wat gasten kunnen doen, en de back-up |

**Zoeken**: typ in de zoekbalk bovenaan wat je zoekt, zoals `wifi`, `volume` of `buzzer`. Kies een resultaat en het dashboard springt naar die instelling, dat spel of die knop en licht hem even op. Ook andere woorden (`internet` voor de wifi) en een kleine typefout werken. Op een telefoon tik je op het ronde vergrootglas naast de balk onderaan; op een computer opent ook de toets `/`, of `Ctrl` + `K` (`Cmd` + `K` op een Mac).

**Wacht op jou** staat bovenaan het overzicht zodra een gast een nummer aanvraagt of een bericht stuurt dat je moet goedkeuren. Keur het daar meteen goed of wijs het af. Een verzoeknummer en een bericht hebben elk hun eigen geluidje, en ook een scherm dat wegvalt hoor je (uit te zetten met **Belletje bij iets nieuws**, of bij **Geluid**), en de titel van het tabblad toont hoeveel er wachten.

Het **statuslampje** rechtsboven zegt of alles werkt: groen is **Alles werkt**, oranje of rood als Spotify niet gekoppeld is of niet reageert, of als een scherm offline is gegaan. Klik erop: per probleem staat er wat je moet doen, met een knop naar de goede plek.

De **welkomstshow** (Scherm & sfeer) is een korte show van ongeveer 25 seconden op alle schermen, voor het begin van het feest. Eerst "Welkom bij" met de naam van de host, je eigen welkomsttekst en [wie er meehelpt](#wie-helpt-er-mee), dan **Zo doe je mee** met een grote QR-code naar de gastenpagina, **Vanavond** met wat er aanstaat, **Geen wifi?** als je de gasten-wifi op de schermen laat zien, en je **Huisregels** (pagina Gasten, vijf tegelijk). Wat je niet hebt ingevuld, slaat de show over. Start hem met **Nu tonen op de schermen**, of laat hem vanzelf starten: bij het eerste nummer van de dag en zodra een Party Break voorbij is. Met het schuifje **Ook op een vast moment** komt hij daarnaast per 10 minuten in te stellen terug, van elke 10 minuten tot elke 3 uur, voor wie later binnenkomt. De show start vanzelf alleen als er muziek speelt, en nooit tijdens een spel, een melding of een pauze: dan wacht hij tot dat voorbij is. Dat geldt ook voor het eerste nummer en na een Party Break. Met "Alleen de muziek" aan speelt hij niet.

Met **Verrassing** (Scherm & sfeer) zet je iets klaar voor een jarige, een bruidspaar of iemand anders:

* Vul in **voor wie** hij is en kies **waarvoor**: verjaardag, huwelijk of jubileum, geslaagd, baby, nieuwe baan of nieuw huis, afscheid of zomaar in het zonnetje. Elk onderwerp heeft eigen woorden, kleuren, versiering en een eigen wijsje. Bij **Eigen verrassing** kies je dat allemaal zelf.
* Een wens, een foto en een nummer mogen erbij, maar hoeven niet. Het nummer begint op het moment dat de naam in beeld komt. Daarvoor moet Spotify al spelen. Zonder nummer klinkt het wijsje.
* **Proef bekijken** speelt hem alleen in jouw dashboard. Gasten en schermen merken er niets van, en de foto komt niet in het album.
* **Nu op alle schermen** start hem, na een tweede tik om een vergissing te voorkomen. Of vul een tijd in, dan start hij vanzelf. Is er dan een spel, melding of pauze, dan wacht hij tot dat voorbij is, tot een half uur. Met **Stop** haal je hem meteen weg.

De **huisregels** (pagina Gasten) staan ook op de gastenpagina: als blok onder Vanavond aan, en als laatste stap van "Dit kun jij vanavond" wanneer een gast de pagina opent.

* Tik een kant-en-klare regel aan, zoals **Schoenen uit** of **Roken doen we buiten**, of typ er zelf een. Alles wordt meteen opgeslagen.
* Elke regel krijgt een icoon dat bij de woorden past. Tik op het icoon om een ander te kiezen.
* Maak tekst op met markdown: `**dik**`, `_schuin_` of `*schuin*`, `~~doorgestreept~~`. Links en plaatjes werken bewust niet: een webadres blijft gewone tekst. Aan het begin van een regel maakt `# ` een kop, `- ` een lijst en `> ` een citaat. Wil je juist het teken zelf zien, zet er dan een `\` voor. Dat werkt overal waar jij of een gast zelf tekst typt die anderen zien: meldingen, berichten, foto's, de welkomstshow, pauzes en eigen vragen.
* Versleep de puntjes om de volgorde te veranderen.
* Er kunnen vijf regels tegelijk **aan** staan. In totaal bewaart de Hub er twaalf, ook voor een volgend feest.
* Met **Nu tonen** staat een regel meteen 20 seconden groot op alle schermen.
* Vul je bij **Op de tv om** een tijd in, bijvoorbeeld 23:00 bij "Ramen dicht", dan komt de regel om die tijd vanzelf op de schermen, één keer per avond. Alleen als er muziek speelt, en niet midden in een spelronde, melding of pauze: dan wacht hij, hooguit een half uur. De Hub gebruikt de klok van het apparaat waar hij op draait.

Een groen getal bij **Gasten** zegt hoeveel berichten en verzoeken op je wachten. De grafieken vullen zich vanzelf, elke minuut een punt (tot 12 uur terug); **Nieuw feest** begint ze opnieuw.

## Waar komt de muziek vandaan?

Voor het feest begint vraagt het dashboard welke bron de schermen volgen: **Spotify**, **VirtualDJ** of [**juicewrld.io**](juicewrld.md) (de muziek speelt dan op een Windows-pc). De vraag komt de eerste keer, en opnieuw na **Nieuw feest**. Wisselen kan altijd met **Wijzigen** bij **Muziek bedienen**. Hoe je een DJ koppelt, staat in [DJ Mode](dj-mode.md).

Standaard geldt de bron voor **alle schermen**. Staan er twee of meer schermen aan, klik dan op **Wijzigen** en op **Per scherm kiezen** om een scherm een eigen bron te geven, bijvoorbeeld Spotify in de woonkamer en VirtualDJ op het scherm bij de DJ. Dat scherm laat dan die muziek zien, met de songtekst en het uiterlijk dat erbij hoort. De bron bovenaan blijft die van het feest: spellen over nummers, stemmen, verzoeknummers, de pauze en de lampen horen daarbij. Raad het nummer en Stem het volgende nummer staan daarom niet op een scherm met een eigen bron; de andere spellen en de meldingen wel.

Wissel je tijdens het feest van bron, dan laten de schermen dat groot zien: de 999 voor juicewrld.io, een draaiende plaat voor VirtualDJ en alleen de naam voor Spotify. Tijdens een spel, pauze of afsluiting blijft dat weg.

## De eerste keer: de startwizard, uitleg en "Aan de slag"

* **Startwizard:** de eerste keer dat je het dashboard opent, helpt de wizard je in drie stappen: Spotify koppelen, een scherm koppelen en de gastenpagina proberen met je eigen telefoon. Elke stap wordt vanzelf groen zodra hij werkt. Ga je vanuit de wizard naar Spotify, dan komt hij terug als het koppelen gelukt is. Daarna volgt de rondleiding.

* **Intro:** net als de schermen en de gastenpagina opent het dashboard met het logo en de naam. Dat gebeurt één keer per bezoek; tik erop om het over te slaan.

* **Rondleiding:** de eerste keer dat je het dashboard opent, loopt een korte uitleg langs alle pagina's. Het onderdeel waar het over gaat licht op, de rest wordt donker. Klik op **Volgende** (of gebruik de pijltjestoetsen), of op **Uitleg overslaan** om meteen te beginnen. Terugzien kan altijd met **Uitleg** rechtsboven.
* **Aan de slag:** op het overzicht staan dezelfde drie stappen zolang ze niet allemaal klaar zijn. Met **Startwizard** open je de wizard opnieuw. Is alles klaar, of klik je op **Verbergen**, dan verdwijnt de lijst.
* **Snel naar een onderdeel:** met de zijbalk links (op een telefoon de balk onderaan). Bovenaan een pagina staat op een telefoon ook een rij met de onderdelen: tik erop en je springt ernaartoe.

* **Wat is er nieuw:** na een update zie je één keer wat er nieuw is sinds je vorige versie. Klik op een tegel om naar die pagina te gaan. Teruglezen kan bij **Instellingen**, onder **Updates**.

Of je de uitleg al hebt gezien, onthoudt elke browser zelf: op je telefoon zie je hem dus ook één keer.

{% hint style="warning" %}
**Windows** vraagt de eerste keer of FeestDisplay op het netwerk mag. Kies **Privénetwerken**, anders kunnen de tv en je telefoon de Hub niet bereiken.
{% endhint %}

## Hapert een scherm?

Bij **Overzicht → Schermen** staat bij elk scherm de schakelaar **Lichte stand**. Dat scherm gebruikt dan zuinigere effecten: glas zonder live vervaging, minder vlokken, en lampjes die in groepjes knipperen. Alles blijft zichtbaar en het beeld loopt veel soepeler.

* Op **Android TV** staat hij vanzelf aan.
* Een ander scherm, ook de kaart in Home Assistant, zet hem zelf aan als het een tijdje te traag is, en onthoudt dat een week.
* Kies je zelf aan of uit, dan onthoudt de Hub dat voor dat scherm.

## Schermen koppelen

| Scherm | Koppelen |
| --- | --- |
| **Android TV** | Vanzelf: de tv zoekt de Hub op het netwerk. Lukt dat niet (sommige routers blokkeren dat), vul dan het adres in op de instelpagina op je telefoon onder **FeestDisplay Hub**. Daar geef je de tv ook een naam. |
| **PC-scherm** | Vanzelf als de Hub op dezelfde PC draait (de desktop-app). Anders: ⚙ → **FeestDisplay Hub** → adres. |
| **Raspberry Pi** | Vanzelf; met een Hub op een andere computer: `sudo ./pi/install.sh --hub 192.168.1.20`. |
| **Home Assistant** | `hub: http://192.168.1.20:8770` in de [FeestDisplay-kaart](../home-assistant/volledig-scherm.md), of `&hub=…` achter het adres van de Webpagina-kaart. |

{% hint style="info" %}
Een scherm dat via **https://** draait (bijvoorbeeld Home Assistant via Nabu Casa) mag de Hub op `http://` niet bereiken: dat blokkeert de browser. Open Home Assistant op dat scherm via het lokale `http://`-adres.
{% endhint %}

## Eerst: Spotify en de Jam

1. **🎵 Muziek bedienen**: plak de **Client ID** van je [Spotify-app](../aan-de-slag/spotify-app.md) en klik **Inloggen bij Spotify**. In je Spotify-app moet de Redirect URI staan die het dashboard toont: `http://127.0.0.1:8770/spotify/callback`, of `https://feestdisplay.nl/callback.html` als je inlogt vanaf je telefoon of de Hub op een server draait.
2. **🎶 Spotify Jam**: plak de link van je [Jam](../aan-de-slag/spotify-jam.md) en klik **Op alle schermen**. Met **Weghalen** haal je hem van alle schermen.

   De Hub onthoudt de Jam-link zolang hij werkt, ook na een herstart. Hij haalt hem zelf weg als hij niet meer werkt (dat controleert hij na het starten en daarna elke 10 minuten) of als er een ander Spotify-account gaat spelen. De kaart **Spotify Jam** knippert dan, met de uitleg waarom. Een link die niet werkt, slaat de Hub niet op.

## In het dashboard

* **📺 Schermen**: groen = online. **Aanwijzen** zet de naam groot op dat scherm, zodat je weet welke het is. **Naam** geeft het een eigen naam. Heeft een nieuw scherm nog een standaardnaam, zoals "PC" of "Android TV", dan kies je er met één klik een, zoals **Woonkamer** of **Keuken**. Een scherm dat uitgaat, verdwijnt na een minuut vanzelf uit de lijst. Gaat het weer aan, dan staat het er weer, met zijn eigen naam en instellingen.
* **🎵 Muziek bedienen**: wat er speelt en op welk apparaat, met 🔉 ⏮ ⏯ ⏭ 🔊. Werkt op welk apparaat je account ook speelt. Met **Dit account ontkoppelen** haal je het actieve account weg.

## Meerdere Spotify-accounts

Draaien jij en je huisgenoot of partner allebei muziek? Koppel dan meerdere accounts aan de Hub en wissel met één tik.

1. Zet het tweede account in je Spotify-app op [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) onder **User Management**. Zolang de app in *Development Mode* staat, mogen er vijf accounts in.
2. Klik in het dashboard bij **Muziek bedienen** op **+ Account** en log in met dat account. Zit je browser nog op het eerste account, log dan eerst uit op spotify.com.
3. Bovenaan **Muziek bedienen** staat nu een rij met de accounts. Het actieve account (groen omrand) bepaalt wat alle schermen tonen en wat de knoppen bedienen. Tik op een ander account om te wisselen. Speelt het actieve account, dan staat er een luidsprekertje bij.

De Hub wisselt nooit zelf: alleen jij kiest welk account actief is. Speelt er op een ander account muziek, dan verandert er op de schermen niets tot je in het dashboard op dat account tikt.

Logt hetzelfde account nog eens in, dan krijgt het alleen een nieuwe koppeling; er komt geen tweede bij. Verloopt de koppeling van één account, dan verdwijnt alleen dat account uit de rij.
* **⬇️ Update beschikbaar**: draait de Hub op een server of Raspberry Pi en staat er een nieuwe versie klaar, dan verschijnt er een venster over het dashboard, net als "Wat is er nieuw". Kies **Bijwerken naar …** of **Later** (dan zie je het bij je volgende bezoek weer). Zelf kijken kan onder **Hub → Controleren op updates**. Op een pc of Mac staat bovenaan het dashboard dat er een nieuwe versie klaarstaat; bijwerken doe je daar in het FeestDisplay-venster. Je hoort bij elke nieuwe versie één keer een geluidje, zolang **Geluidjes in dit dashboard** aanstaat (bij **Geluid**). Op een pc, Mac of Steam Deck maakt ook het FeestDisplay-venster zelf één keer een geluidje. Dat zet je uit in dat venster, onder **Nu bijwerken**. Open je het dashboard op dezelfde computer, dan klinkt alleen het venster.
* **🎉 Spellen**: elk spel heeft een eigen kaart met een kleine demo, een korte uitleg en een knop **Starten**. Het spel dat loopt, staat bovenaan met **Nu bezig**. Eigen vragen, Automatisch en de volledige uitleg staan onder **Uitleg en instellen**. Daaronder staan de _Stand van de avond_ en de afspeellijst voor de spellen. Zie [Feestspellen](feestspellen.md).
* **💬 Berichten** en **Foto's en slideshow**: berichtjes van gasten (met of zonder goedkeuring, met of zonder foto) en het fotoalbum met slideshow. Met **Bericht sturen** zet je zelf een bericht in de wachtrij, zonder goedkeuring en met jouw naam als host erbij (of de naam van de Hub als je geen naam hebt ingevuld).
* **📺 Scherm & songtekst**: hoeveel komende nummers de schermen tonen, songteksten aan of uit, en **Songtekst eerder of later**.
* **👎 Skip-stemmen**: gasten stemmen om het nummer over te slaan; kies hoeveel stemmen er nodig zijn of laat het automatisch.
* **✨ Decoratie**: feestversiering op de schermen en de gastenpagina, vanzelf op de feestdagen of zelf gekozen. Met **Groot voorbeeld** zie je in het dashboard hoe het eruitziet. Zie [Decoratie](feestspellen.md).
* **Geluid**: korte geluidjes op het scherm bij een melding, bingo, de winnaar van de avond, het Rad van fortuin, de snelle ronde en het aftellen naar middernacht. Bij de spellen klinkt een korte tune als een vraag in beeld komt, een plopje bij elk antwoord dat binnenkomt, tikken in de laatste vijf seconden, een toeter als de tijd om is en een roffel bij het antwoord. Bij Waarheid of durven hoor je of iemand het deed of oversloeg. Ook als de wifi groot in beeld komt, bij het laatste nummer, als de Party Break eraan komt, in de laatste vijf seconden van een pauze en bij elke stem om over te slaan hoor je iets. Verder klinkt er een zacht "swoosh" bij een bericht van een gast, een belletje bij een nieuwe regel van het rad, een juichje als het rad op Iedereen of Regel landt, een roffel bij de tussenstand, een kort loopje als er een nieuwe koploper is, tikjes terwijl het percentage van Ik heb nog nooit… optelt, een geluid als de gasten het volgende nummer hebben gekozen, een rustige toon bij de pauze en een vrolijke als het feest verdergaat, een afsluiter bij het bedankscherm, een kort loopje als een verzoeknummer van een gast begint, en een klap en "swoosh" in de onthulling na een update. Staat er versiering voor een feestdag aan, dan klinken de meldingen, berichten, spellen en pauzes in de stijl van die dag. De welkomstshow begint dan met de eerste noten van die dag, elke slide krijgt een klein accent en de show sluit af met het hele deuntje. Zonder versiering hoor je bij de welkomstshow alleen het logo landen. Kies je een andere decoratie, dan hoor je dat meteen op het scherm. Met Sinterklaas hoor je hoeven op het dak en Zie ginds komt de stoomboot, met kerst arrenbellen en de eerste noten van Deck the Halls, met oud en nieuw een kurk met bubbels en Auld Lang Syne, op Koningsdag trompetten, een trom en het Wilhelmus, met carnaval een accordeon en een grote trom, met halloween een zingende zaag, een pauk en In the Hall of the Mountain King, en op een verjaardag een speeldoos, een toeter en Happy Birthday. Ook de 999-stand heeft een eigen klank, met een gitaar en een diepe bas; die gaat voor op de versiering. Kleine tikjes klinken altijd hetzelfde. Op de telefoon van een gast klinkt een duidelijk geluid met een trilling als het rad op hem landt of hij bij Waarheid of durven aan de beurt is, een vrolijk tikje bij een goed antwoord en een zacht tikje bij een fout, een belletje als zijn verzoeknummer in de wachtrij staat, en een geluid met een trilling als zijn verzoeknummer gaat spelen. Met **Volg het volume van Spotify** gaan de geluiden mee als je Spotify harder of zachter zet; kies **Zachter dan Spotify** om ze onder de muziek te houden of **Harder dan Spotify** om ze erbovenuit te laten komen, en stel het met de schuif precies af. Het volgen werkt als Spotify bij de Hub is gekoppeld. Hoe hard je tv of versterker zelf staat, weet de Hub niet. Je kiest het volume en welk scherm het geluid speelt (met meerdere schermen in huis is één scherm het rustigst). Met **Muziek even zachter** zet de Hub Spotify een paar seconden zachter zodat iedereen het hoort; bij een melding op **Belangrijk** gaat de muziek 5 seconden bijna stil. Gasten krijgen een tikje en, op Android, een korte trilling als ze iets aantikken. Bij **Luister hoe het klinkt** kies je een moment; met **Geluid testen** hoor je het meteen op het scherm. Kies daaronder een thema en klik op **Hier beluisteren** om het op je eigen apparaat te horen, zonder dat de schermen iets spelen. De FeestDisplay-app op de computer en de Android TV-app spelen het geluid meteen. Een scherm in een gewone browser of in de kaart in Home Assistant speelt pas geluid na één klik of toets op dat scherm; tot dan staat daar even "Klik of druk op een toets voor geluid".
* **💡 Lampen** (met Home Assistant): je lampen doen mee met het feest. Zie [Lampen via Home Assistant](#lampen-via-home-assistant).
* **💬 Melding**: kies een stijl (gewoon, feest, belangrijk), hoe lang hij blijft staan en op welke schermen.
* **⏸️ Korte pauze**: kies het aantal minuten en eventueel een eigen tekst. Met **+5 min** verleng je, met **Stoppen** haal je de klok weg. Staat **Muziek pauzeren, en na afloop weer aanzetten** aan (standaard), dan doet de Hub dat via je Spotify-account.
* **⏳ Afsluiten en Party Break**: rond het feest af met een bedankscherm, of zet het langer stil. Zie [Afsluiten en Party Break](#afsluiten-en-party-break).
* **📶 Gasten-wifi**: netwerknaam en wachtwoord, en **QR-code op de schermen tonen**. Gebruik een apart gastennetwerk: iedereen die het scherm ziet, kan het wachtwoord lezen. Met **Groot in beeld** (ook als **Wifi groot in beeld** op het Overzicht) staat de wifi 5 minuten over het hele scherm, op alle schermen, of tot je hem weghaalt.
* **⚙️ Instellingen**: de Hub op je telefoon, de host en wie er meehelpt, de naam van de Hub, je PIN, updates en een [back-up](#back-up).

Op de kaarten voor een melding, de welkomstshow, de verrassing, de songtekst, de decoratie, berichten, foto's, de pauzes en het afsluiten staat een klein tv-scherm. Dat laat meteen zien wat de schermen tonen met wat je invult. De volledige uitleg van een kaart zit achter **Uitleg**.


### Gastenlijst

Bij **Gasten → Gastenlijst** zie je iedereen die meedoet, in groepen: met een badge, nu hier (een groen stipje) en niet meer hier. Achter elke naam staan de punten en hoeveel berichten, foto's en verzoeken iemand stuurde. Met de knoppen bovenaan zie je alleen wie er nu is, wie een badge heeft of wie stil staat.

* **Stilzetten**: kies 10 minuten, 30 minuten, 1 uur, zelf een aantal minuten (tot 12 uur) of zonder eindtijd. Is de tijd om, dan gaat de gast vanzelf weer aan. Wie tijdelijk stil staat, ziet dat op de gastenpagina, met hoelang het nog duurt. Meespelen kan gewoon, maar bij Tekenen en raden komt een stille gast niet aan de beurt; tekent die net, dan stopt die beurt meteen. Van deze gast komt niets meer op de schermen: geen berichten, foto's, verzoeknummers, emoji's, vuurwerk en tekeningen. Wat nog wachtte, gaat weg. Met **Weer aan** draai je het terug. Foto's die al in het fotoalbum staan, verwijder je daar.
* **Rol geven** (het potlood): kies Hulp, Mede-host, Jarig, DJ, Bar of Keuken. De telefoon van die gast is dan meteen gekoppeld; je hoeft de naam niet meer bij Instellingen te typen.
* **Naam wijzigen** (het potlood): de nieuwe naam blijft staan, wat de gast ook intypt. Maak het veld leeg om de eigen naam terug te geven.
* **Vreemde namen weigeren** staat standaard aan. Onzin zoals `asdfgh`, scheldwoorden en een naam die een andere gast al heeft, komen er niet door: de gast kiest een andere naam en heet tot die tijd Gast. Namen in alleen kleine letters of hoofdletters krijgen vanzelf de goede hoofdletters. Glipt er toch iets doorheen, dan wijzig je de naam zelf.

De Hub herkent een gast aan de telefoon en de browser. Wie een andere browser pakt, komt als nieuwe gast in de lijst. Wat je hier kiest, blijft ook na een herstart van de Hub bewaard.

### Wie helpt er mee?

Bij **Instellingen → Host en wie er meehelpt** staat iedereen één keer in de lijst: jij bovenaan, en daaronder wie er meehelpt, jarig is of draait. Typ een naam, kies een rol en klik op **Toevoegen**. Achter elke naam tik je de rollen aan of uit: **Hulp**, **Mede-host**, **Jarig** en **DJ**. Iemand kan meer rollen hebben, jij als host ook. Er kunnen vier mensen helpen, en er kan meer dan één jarige zijn. Haal je het vinkje **Er wordt meegeholpen op dit feest** weg, dan blijven de namen van je helpers bewaard voor een volgend feest.

* **Op de schermen** is het feest bij jou, met "Samen met" en de namen eronder, elk met een eigen kleur: in de welkomstshow en op het bedankscherm.
* **Op de gastenpagina** staat **Hulp nodig?** met jouw naam en die van wie er meehelpt.
* **De namen zijn beschermd.** Jouw naam als host en die van wie er meehelpt, kan geen enkele gast zomaar kiezen, ook niet als `TIM!` of `Tim (Host)`. Typt iemand zo'n naam, dan heet diegene voorlopig Gast en vraagt de Hub jou of het klopt: op het **Overzicht** en bij **Host en wie er meehelpt**. Op die telefoon staat een code van twee cijfers, dezelfde als in de vraag. Zeg je **Ja**, dan is de telefoon gekoppeld.
* **De badge Hulp** staat achter de naam op de gekoppelde telefoon, bij berichten en in de stand. Heeft iemand een andere telefoon, klik dan eerst op **Ontkoppelen**.
* **Mede-host** is hetzelfde als Hulp, met een andere badge (zilver).
* **Jarig en DJ** zijn alleen badges: ze geven geen rechten. Bij een bericht van de jarige valt er confetti op de schermen. De naam van de DJ in DJ Mode stel je apart in.
* **De host** heeft een gouden badge **Host**, ook als er niemand meehelpt. Koppel je eigen telefoon op dezelfde manier. De badge staat ook bij een bericht dat je vanuit het dashboard stuurt.

* **Een dringend bericht van de DJ** komt ook bij wie er meehelpt: boven aan hun gastenpagina, met de knop **Ik kom eraan**. Zie [DJ Mode](dj-mode.md#een-bericht-naar-de-host).

Wie meehelpt, kan niets extra's bedienen. Voor het dashboard blijft je PIN nodig.

## Afsluiten en Party Break

![Het dashboard, pagina Pauze & afsluiten: een korte pauze, afsluiten en de Party Break](../images/hub-pauze.png)

### Hulppagina

Wie meehelpt, heeft een eigen pagina: het adres van je Hub met `/hulp` erachter, bijvoorbeeld `http://192.168.1.20:8770/hulp`. Geef iemand de rol Hulp of Mede-host en kies bij **Instellingen → Hulppagina** een **pincode voor de hulp**; daarna staan het adres en een QR-code eronder.

* Op de hulppagina staan berichten, foto's en verzoeknummers die wachten, met dezelfde knoppen als bij jou. In DJ Mode gaan de verzoeknummers naar de DJ.
* Onder **Melding** zet je hulp een bericht groot op alle schermen en haalt het weer weg. Dat werkt ook voor een melding die jij hebt gezet.
* Je hulp kan ook een gast **stilzetten** en weer aanzetten, maar niet de host of iemand anders die meehelpt.
* Je hulp speelt gewoon zelf mee: op de gastenpagina staat onder de naam een knop **Hulppagina**, met erbij hoeveel er wacht. Op de hulppagina brengt **Gastenpagina** je hulp terug; loopt er een spel, dan heet die knop **Speel mee**. Andere gasten zien de knop niet.
* **Ook voor jou als host**: is je telefoon gekoppeld als host, dan staat er op de gastenpagina een knop **Dashboard**. In het dashboard brengt **Gastenpagina** (of **Speel mee** als er een spel aan is) je terug: rechtsboven, en op het Overzicht bij **Snel doen**. Je PIN blijft nodig.
* Bij de muziek, de spellen en je instellingen kan je hulp niet. De pincode moet daarom een andere zijn dan jouw PIN.
* Wijzig je de pincode of klik je op **Pagina uitzetten**, dan moet iedereen opnieuw de nieuwe pincode invullen. Na vijf keer een foute pincode is dat apparaat een minuut geblokkeerd.
* De pincode zit niet in de back-up.

### Bar en keuken

Dit staat standaard uit. Bij **Instellingen → Bar en keuken** zet je het aan: gasten bestellen dan op hun telefoon. Er zijn geen prijzen en er wordt niet betaald. Zet je het weer uit, dan verdwijnen het bestellen, de barpagina en de badges Bar en Keuken; de kaart en de pincode blijven bewaard.

1. Zet **Bar en keuken gebruiken** aan en vul de kaart: drankjes en hapjes. Met **Voorbeeldkaart invullen** heb je meteen een begin.
2. Kies een pincode. Open daarna `http://<adres van de Hub>:8770/bar` op een telefoon of tablet bij de bar en vul de pincode in. De keuken kan dezelfde pagina gebruiken, op een eigen apparaat.
3. Gasten kiezen op de gastenpagina bij **Bestellen** wat ze willen, met een opmerking als dat nodig is.

* **Bar en Keuken** zijn twee lijsten: drankjes gaan naar de bar, hapjes naar de keuken. Bestelt iemand allebei, dan worden het twee bestellingen. Een nieuwe geeft een geluid; tik na het openen één keer op de pagina, want zonder tik speelt een browser geen geluid.
* **Mee bezig**, **Klaar** en **Opgehaald** brengen een bestelling verder. Bij **Klaar** krijgt de gast een melding op de gastenpagina, en staat de naam kort in het eiland op de schermen. Dat laatste zet je uit in het dashboard. Met **Kan niet** weiger je een bestelling; de gast ziet waarom.
* **Kaart**: zet iets op **Op**, dan kan niemand het meer kiezen. Met **Weer er** komt het terug.
* **Drukte**: gasten zien of het rustig, gezellig druk of erg druk is. Na drie bestellingen schat de Hub ook hoeveel minuten het duurt.
* **Hulp** (roepen): vraag om glazen, ijs of iemand die meehelpt. Je hulp ziet het op de eigen telefoon en op de hulppagina, jij bij **Wacht op jou** en in de Android-app. De bar ziet wie eraan komt.
* Een gast heeft hooguit drie bestellingen open bij de bar en drie bij de keuken, met hooguit acht dingen per keer. Een stille gast kan bestellen, maar de naam komt niet op de schermen.
* Bij alles met alcohol staat **18+**. Controleer zelf of iemand oud genoeg is.
* Geef iemand de badge **Bar** of **Keuken**, dan staat er op de gastenpagina van die persoon een knop naar de barpagina.

### Afsluiten

Kies in de kaart **Afsluiten** hoe het feest eindigt:

* **Rustig afronden**: na het laatste nummer fadet de muziek in 20 seconden uit (via je Spotify-account, als het apparaat dat toestaat) en gaan de lampen naar warm wit. Na de **Vertraging na afloop** (0 tot 60 minuten, met de schuif) gaan de lampen terug naar hoe ze voor het feest waren.
* **Direct afsluiten**: na het laatste nummer stopt de muziek meteen en gaan de lampen meteen terug.

Bij **Laatste nummer** kies je:

* **Het nummer dat nu speelt is het laatste**: bovenaan de schermen staat "Dit is het laatste nummer van de avond". Begint er een ander nummer of is het afgelopen, dan komt het bedankscherm.
* **Gasten stemmen op het laatste nummer**: dit gebruikt _Stem het volgende nummer_ (je hebt een afspeellijst voor de spellen nodig, en Raad het nummer moet uit staan). De winnaar komt in de wachtrij; na dat nummer komt het bedankscherm.
* **Geen**: meteen het bedankscherm.

Klik op **Afsluiten**. Met **Nu bedanken** sla je het wachten op het laatste nummer over, met **Stoppen** zet je het afsluiten stop.

Het **bedankscherm** staat op alle schermen: "Bedankt voor een geweldige avond! We gaan langzaam afronden.", met "Bedankt namens" de host als je op de pagina Hub een naam voor de host hebt ingevuld, met de avond in cijfers en QR-codes naar het fotoalbum en de afspeellijst (die waar de muziek vandaan komt, of anders die van de spellen). Eerst komen de grootste cijfers één voor één groot in beeld, met de winnaar als laatste. Daarna staat alles bij elkaar: de winnaar en de top 3, gespeelde nummers en artiesten, hoe lang het feest duurde, het drukste moment, verzoeknummers, emoji's, berichten, foto's, punten en de beste bingospeler. Wat op nul staat, laat FeestDisplay weg. Met **Weghalen** gaat het weg; nog niet teruggezette lampen gaan dan ook terug.

**Herinner mij om**: vul een tijd in en klik **Opslaan**. Vanaf die tijd (tot 6 uur later) staat bovenaan het dashboard de vraag of je wilt afsluiten of een Party Break plannen. Het is alleen een voorstel: FeestDisplay doet nooit zelf iets. **Later** verbergt de vraag voor die avond.

### Party Break

Voor een pauze van langer dan een uur, bijvoorbeeld als iedereen even naar het café gaat. Vul een **Titel** in (bijvoorbeeld "We zijn bij het Veerhuys, tot half 3"), een **Tweede tekst** en de tijd bij **Feest gaat verder om**, en klik **Party Break starten**.

Net als bij afsluiten komt er eerst een **afronding**:

* **Party Break begint over** (schuif) **of begint om** (tijd): een schatting van wanneer jullie ongeveer gaan. De Party Break begint nooit vanzelf, ook niet als die tijd voorbij is: het kan altijd later worden. Op 0 begint hij meteen als je op **Party Break starten** drukt. Anders staat 15 seconden lang "Party Break ingesteld om 21:30" met "Reden:" en je titel bovenaan de schermen. In de laatste 15 minuten staat er "Party Break rond 21:30 · nog ongeveer 10 min" en daarna "De Party Break komt eraan". In het dashboard pas je de tijd aan met **Tijd aanpassen**. Je start hem met **Laatste nummer**, of met **Nu Party Break** om het laatste nummer over te slaan.
* **Laatste nummer voor de Party Break**: het nummer dat speelt als de tijd om is, een nummer waar de gasten op stemmen, of geen (dan pauzeert het meteen). Op de schermen staat "Dit is het laatste nummer voor de Party Break".
* Wil je niet wachten, klik dan in het dashboard op **Nu Party Break**. **Stoppen** zet de pauze af voordat hij begint.

Daarna tonen de schermen "Party Break" met jouw teksten, "Feest gaat verder om: …", het aantal gespeelde nummers, de tussenstand van de spellen en een QR-code naar de foto's. De muziek fadet uit en pauzeert, de lampen gaan naar warm wit.

Het feest gaat **alleen** weer verder als jij op **Feest gaat verder** klikt, ook als de tijd al voorbij is. De muziek speelt dan weer en de lampen krijgen weer de kleur van de albumhoes.

## Lampen via Home Assistant

![Het dashboard, pagina Sfeer: decoratie en de lampen via Home Assistant](../images/hub-sfeer.png)

Heb je [Home Assistant](https://www.home-assistant.io/)? Dan kan de Hub je lampen meenemen in het feest:

* ze krijgen **de kleur van de albumhoes** van het nummer dat speelt (de belangrijkste kleur; bij een witte hoes koel wit, bij een zwarte of grijze hoes zacht warm wit), en gaan rustig over bij elk nieuw nummer;
* ze **dimmen** als de muziek gepauzeerd is of tijdens een **Korte pauze**;
* ze gaan naar **warm wit** bij het bedankscherm (Rustig afronden) en tijdens een **Party Break**;
* ze **knipperen** bij een bingo, bij de **winnaar van de avond** en om middernacht op oudejaarsavond;
* bij een nieuwe **melding op het scherm** knipperen ze 2 keer, bij een melding op **Belangrijk** 8 seconden lang.

Lopen je lampen achter (sommige ledstrips reageren pas na een paar seconden), vink dan **Trage lampen** aan. Ze knipperen dan met 5 seconden tussen aan en uit, en krijgen pas 5 seconden na het knipperen hun kleur terug.

Zo stel je het in:

1. Open Home Assistant, klik linksonder op je naam en ga naar **Beveiliging**. Maak onderaan een **Langlevende toegangstoken** aan en kopieer hem.
2. Vul in de kaart **Lampen** het adres van Home Assistant in (zoals in je browser, bijvoorbeeld `http://homeassistant.local:8123`) en plak de token.
3. Klik op **Lampen ophalen** en vink in de lijst aan welke lampen meedoen. Alleen losse lampen die kleur kunnen geven (RGB of RGBW, zoals Hue) staan erin; groepen, kamers en zones niet. Kies de helderheid.
4. Klik op **Aan**. Na het feest klik je op **Uit**: de lampen staan dan weer precies zoals ervoor.

De Hub bewaart de token op de Hub zelf en laat hem nergens anders zien. Lampen die geen kleur kunnen, doen mee met de helderheid.
De kleur komt van de schermen: er moet dus minstens één scherm aan staan.

### Events voor je eigen automatiseringen

Met hetzelfde adres en dezelfde token vertelt de Hub Home Assistant wat er op het feest gebeurt. Dat werkt ook als je geen lampen laat meedoen. Je zet het aan of uit met **Vertel Home Assistant wat er op het feest gebeurt** in de kaart **Lampen**. Met **Test sturen** stuur je één test-event.

De Hub stuurt het event `feestdisplay`. In de data staat bij `type` wat er gebeurde:

| `type` | Wanneer | Extra data |
|---|---|---|
| `nummer` | Er begint een nieuw nummer | `title`, `artist` |
| `melding` | Er komt een melding op de schermen | `text`, `style` |
| `pauze_begint` / `pauze_voorbij` | Een korte pauze begint of is voorbij | `title`, `minutes` |
| `party_break_gepland` | Je plant een Party Break | `title`, `at`, `resume` |
| `party_break_stemmen` / `party_break_laatste_nummer` | De afronding voor de Party Break | `title`, `at`, `resume` |
| `party_break_begint` | De Party Break begint | `title`, `at`, `resume` |
| `party_break_voorbij` / `party_break_gestopt` | Feest gaat verder, of je stopt de geplande Party Break | |
| `afsluiten_stemmen` / `afsluiten_laatste_nummer` | De afronding van het feest | |
| `bedankscherm` | Het bedankscherm komt op de schermen | |
| `afsluiten_klaar` / `afsluiten_gestopt` | Het bedankscherm is weg, of je stopt het afsluiten | |
| `bingo` | Iemand heeft bingo | `name`, `rank` |
| `tussenstand` / `winnaar` | De tussenstand of de winnaar op de schermen | `name` (de nummer 1) |
| `verzoek` | Een gast vraagt een nummer aan | `name`, `title`, `artist` |
| `verzoek_speelt` | Een aangevraagd nummer begint | `name`, `title`, `artist` |
| `bericht` | Een gast stuurt een bericht | `name`, `text`, `photo`, `wait` (`true`: het wacht op jou) |
| `welkomstshow` | De welkomstshow begint | |
| `spel_aan` / `spel_uit` | Een spel gaat aan of uit | `game` |
| `vraag` | Een nieuwe vraag of ronde | `game`, `question` (leeg bij Raad het nummer en Raad het jaar) |
| `uitslag` | De tijd is om, of de host keurt een antwoord goed | `game`, en per spel `answer`, `right`, `answers`, `percent`, `name` of `done` |
| `buzzer` | Iemand drukt als eerste bij de snelle ronde | `name` |
| `aan_de_beurt` | Iemand is aan de beurt bij Waarheid of durven of Tekenen en raden | `game`, `name` |
| `rad_draait` | Het rad begint te draaien | |
| `rad_uitslag` | Het rad staat stil | `name`, `outcome`, `text` |
| `rad_regel` | Een gast maakt een regel | `name`, `text` |
| `stemmen_begint` / `stemmen_gekozen` | Stem het volgende nummer: een nieuwe ronde, en de winnaar | `title`, `artist` |
| `koploper` | Iemand anders staat bovenaan in de stand | `name` |
| `nieuwjaar` | Middernacht op oudejaarsavond (met de versiering Oud en nieuw) | `year` |

Bij `game` staat een van deze namen: `raad_het_nummer`, `raad_het_jaar`, `snelle_ronde`, `ik_heb_nog_nooit`, `pubquiz`, `waarheid_of_durven`, `rad_van_fortuin`, `tekenen_en_raden`, `pakjesrace` (alleen van 19 tot en met 27 december), `vuurpijl_op_scherp` (alleen van 28 december tot en met 2 januari) of `bingo`.

Een voorbeeld: een melding op je telefoon als een gast een nummer aanvraagt. Dat werkt met de Home Assistant-app, ook op een iPhone. Vervang `notify.mobile_app_jouw_telefoon` door je eigen telefoon.

```yaml
alias: Verzoeknummer op mijn telefoon
triggers:
  - trigger: event
    event_type: feestdisplay
    event_data:
      type: verzoek
actions:
  - action: notify.mobile_app_jouw_telefoon
    data:
      title: "{{ trigger.event.data.name }} vraagt een nummer aan"
      message: "{{ trigger.event.data.title }} van {{ trigger.event.data.artist }}"
mode: queued
```

Nog een voorbeeld: de discobal (een slimme stekker) gaat 30 seconden aan bij de winnaar.

```yaml
alias: Discobal bij de winnaar
triggers:
  - trigger: event
    event_type: feestdisplay
    event_data:
      type: winnaar
actions:
  - action: switch.turn_on
    target:
      entity_id: switch.discobal
  - delay: "00:00:30"
  - action: switch.turn_off
    target:
      entity_id: switch.discobal
mode: single
```

Wat de Hub stuurt zie je in Home Assistant bij **Ontwikkelhulpmiddelen → Events**: vul bij **Luisteren naar events** `feestdisplay` in.

### De Hub bedienen vanuit Home Assistant

Andersom kan ook: met een knop, een automatisering of je stem start je dingen op de Hub.

1. Open in de kaart **Home Assistant** het blok **Regels voor configuration.yaml** en klik op **Regels kopiëren**.
2. Plak ze in `configuration.yaml` van Home Assistant. Staat daar al `rest_command:`, plak dan alleen het deel vanaf `feestdisplay:` eronder.
3. Herstart Home Assistant.
4. Gebruik in een automatisering, script of knop de actie `rest_command.feestdisplay`. Bij `doe` zet je wat er moet gebeuren.

In de regels staat een eigen sleutel, niet je PIN. Met die sleutel kan Home Assistant alleen doen wat hieronder staat. Vertrouw je hem niet meer, klik dan op **Nieuwe sleutel** en plak de regels opnieuw. Verandert het adres van je Hub, pas dan ook het adres in de regels aan.

| `doe` | Wat er gebeurt | Extra in `data` |
|---|---|---|
| `welkomstshow` | De welkomstshow speelt op de schermen | |
| `spel_aan` / `spel_uit` | Een spel aan of uit | `game`: een naam uit de lijst hierboven |
| `rad_draaien` | Het rad draait (staat het uit, dan gaat het aan) | |
| `pubquiz_vraag` / `nooit_vraag` | Een nieuwe vraag (staat het spel uit, dan gaat het aan) | `text`: je eigen vraag, mag leeg |
| `volgende_speler` | De volgende speler bij Waarheid of durven | |
| `volgende_tekenaar` | De volgende tekenaar bij Tekenen en raden | |
| `tussenstand` / `winnaar` | De stand of de winnaar op de schermen | |
| `melding` / `melding_weg` | Een melding op alle schermen, of weg | `text`, `style` (`info`, `party` of `alert`), `seconds` |
| `pauze` / `pauze_stoppen` | Een korte pauze | `minutes`, `title` |
| `muziek_aan` / `muziek_pauze` / `volgend_nummer` | De muziek bedienen | |
| `versiering` | Een andere versiering | `decor`: `auto`, `sint`, `kerst`, `oudnieuw`, `koningsdag`, `carnaval`, `halloween`, `verjaardag` of `off` |

Een voorbeeld: een draadloze knop draait het rad, en de deurbel zet een melding op de schermen.

```yaml
actions:
  - action: rest_command.feestdisplay
    data:
      doe: rad_draaien
```

```yaml
actions:
  - action: rest_command.feestdisplay
    data:
      doe: melding
      data:
        text: Er staat iemand voor de deur
        style: party
        seconds: 15
```

Doen er nog geen gasten mee met het rad, dan draait het niet. Home Assistant krijgt dan een foutcode terug.

## Back-up

Bij **Instellingen**, onder **Back-up**, bewaar je alles van je Hub in één bestand, en zet je het terug op dezelfde of op een nieuwe Hub (een nieuwe pc, een andere Raspberry Pi).

* **Back-up downloaden** geeft een zip met je instellingen (`hub.json`: de naam, de gasten-wifi, je Spotify-accounts, de lampen en de spelinstellingen) en het fotoalbum (`fotos/`).
* **De PIN zit er niet in.** Elke Hub houdt zijn eigen PIN: kies op een nieuwe Hub eerst een PIN, log in en zet dan de back-up terug.
* **Houd het bestand geheim.** De sleutels van je Spotify-accounts en de token van Home Assistant staan erin, zodat je ze niet opnieuw hoeft te koppelen. Met het bestand kan iemand je Spotify en je lampen bedienen. Deel het dus niet en bewaar het niet op een gedeelde plek.
* **Back-up terugzetten**: kies het bestand en bevestig. De instellingen en foto's van deze Hub worden dan vervangen door die uit de back-up. De Hub neemt alleen een echte back-up aan: alleen `hub.json`, `fotos/album.json` en de foto's, elk niet te groot (alles samen hoogstens 200 MB), en niets buiten de map van de Hub. Klopt er iets niet, dan verandert er niets.

## Veiligheid

* Alles wat iets verandert, vraagt de PIN. Na vijf foute pogingen wacht de Hub een minuut.
* Schermen lezen alleen. Gasten kunnen op de gastenpagina alleen stemmen, raden, berichten sturen, een nummer aanvragen (dat jij goedkeurt) en de Jam-link zien.
* De Hub draait alleen op je eigen netwerk; zet poort 8770 niet open in je router.
