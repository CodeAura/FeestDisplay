---
description: Een DJ op je feest? De schermen volgen VirtualDJ.
icon: headphones
---

# DJ Mode

Draait er een DJ, dan volgen de schermen de plaat in plaats van je Spotify-account. Je ziet de hoes, titel en artiest groot in beeld, met het label **DJ Mode** en de naam van de DJ. FeestDisplay leest alleen mee: het kan niets in de DJ-software bedienen of veranderen.

![Het scherm in DJ Mode, met de hoes en de naam van de DJ](../images/dj-mode.png)

## Kies waar de muziek vandaan komt

Open je het dashboard voor het eerst, of klik je op **Nieuw feest**, dan vraagt de Hub: **Waar komt de muziek vandaan?** Kies **Spotify** of **VirtualDJ**. Later wisselen kan bij **Muziek → Muziek bedienen → Wijzigen**.

![De keuze in het dashboard](../images/dj-choose.png)

| | VirtualDJ met plugin | VirtualDJ zonder plugin |
| --- | --- | --- |
| **Nodig** | VirtualDJ Pro met de plugin Network Control | De Hub op de computer van de DJ |
| **Nieuw nummer op het scherm** | Vrijwel meteen | Na ongeveer 45 seconden |
| **Voortgang en pauze** | Ja | Nee |

## VirtualDJ

{% stepper %}
{% step %}
### Zet Network Control aan

Open in VirtualDJ de **Master Effects** en zet de plugin **Network Control** aan. Daar staat ook de poort, en je kunt er een wachtwoord kiezen. Je hebt een Pro-licentie nodig.
{% endstep %}

{% step %}
### Vul het adres in

Kies in het dashboard **VirtualDJ** en vul het adres van de DJ-computer in met de poort erachter, bijvoorbeeld `192.168.1.20:8080`. Heb je een wachtwoord gekozen, vul dat dan ook in. De DJ-computer en de Hub moeten op hetzelfde netwerk zitten.
{% endstep %}
{% endstepper %}

Geen plugin? Laat het adres leeg en draai de Hub op de computer van de DJ. De Hub leest dan de tracklist van VirtualDJ. Die loopt ongeveer 45 seconden achter; korter kan met de instelling `historyDelay` in VirtualDJ.

## De DJ-pagina

De DJ krijgt een eigen pagina met alles wat gasten willen: hun verzoeken, hun stemmen en hun berichten. Open hem op een laptop of telefoon naast de decks.

![De DJ-pagina met verzoeken, toonsoort en berichten](../images/dj-page.png)

{% stepper %}
{% step %}
### Geef de DJ de link

In het dashboard staat bij **Muziek → Muziek bedienen** de **Pagina voor de DJ**, met een QR-code. De DJ scant hem, of jij klikt op **Link kopiëren** en stuurt hem door. De DJ heeft geen PIN nodig en kan verder niets in de Hub veranderen. Geef de link alleen aan de DJ; met **Nieuwe link** werkt de oude niet meer.
{% endstep %}

{% step %}
### Zet verzoeken aan

<img src="../images/guest-dj.png" alt="De gastenpagina in DJ Mode: een verzoeknummer aanvragen en stemmen op de verzoeken van anderen" width="300">

De DJ zet rechtsboven **Gasten mogen aanvragen** aan, of jij doet het in het dashboard bij **Verzoeknummers**. Gasten zoeken op de gastenpagina een nummer en vragen het aan.
{% endstep %}
{% endstepper %}

**Wat de DJ ziet**

* **Nu op de decks**: het nummer dat speelt, met toonsoort en tempo.
* **Verzoeken**, met de meeste stemmen bovenaan. Gasten zien elkaars verzoeken en stemmen erop; vraagt iemand een nummer aan dat al op de lijst staat, dan telt dat als stem. Sorteer ook op **Past bij nu** of **Nieuwste**.
* **Straks** zet een verzoek op het lijstje **Straks draaien**, **Nee** wijst het af. Draait de DJ het nummer, dan verdwijnt het vanzelf van de lijst. De gast ziet op zijn telefoon hoe het met zijn verzoek staat.
* **Berichten** van gasten. Een gast kan **Alleen naar de DJ** aanvinken: dat bericht komt niet op het scherm.
* **Ander nummer?** Staan de Skip-stemmen aan, dan ziet de DJ hoeveel gasten een ander nummer willen. De Hub slaat zelf niets over: de DJ beslist.

### Een bericht naar de host

Bij **Bericht naar de host** typt de DJ een berichtje. Het verschijnt in het dashboard bij **Wacht op jou**, en als melding in de Android-app. De host antwoordt met **Oké** of **Nu niet**, en de DJ ziet dat antwoord op zijn pagina.

**Dringend** stuurt het bericht ook naar [wie er meehelpt](hub-dashboard.md#wie-helpt-er-mee). Zij zien het, als ze de badge **Hulp** hebben, boven aan de gastenpagina, met een geluidje, en tikken op **Ik kom eraan**. Het bericht knippert, ook in het dashboard, tot er iemand komt of de host antwoordt. De DJ en de host zien dan wie er komt. Ze moeten de gastenpagina wel open hebben; de DJ-pagina laat zien wie dat nu heeft.

### Geluidjes voor de DJ

Zet **Geluidjes** aan op de DJ-pagina om een nieuw verzoek, een bericht en een antwoord van de host te horen. Ze staan uit tot de DJ ze aanzet: gaat het geluid van de laptop naar het mengpaneel, dan horen je gasten ze ook.

### Toonsoort en tempo

Bij elk verzoek staat de toonsoort als Camelot-code en als naam (bijvoorbeeld **8A** en **Am**), en het tempo in BPM. Elk vakje heeft de kleur van zijn plek op het Camelot-wiel, dus toonsoorten die naast elkaar liggen lijken op elkaar. Een witte rand betekent: mengt goed met wat er nu speelt. Dat is dezelfde toonsoort, een stap ernaast op het Camelot-wiel, of de parallelle toonsoort (8A en 8B).

* Eerst kijkt de Hub in de collectie van de DJ: de database van VirtualDJ, als die op dezelfde computer draait. Daar staan de toonsoort en het tempo die de DJ-software zelf heeft berekend. Staat een nummer er niet in, dan staat er **niet in je collectie**.
* Staat het nummer niet in de collectie, dan zoekt de Hub het op internet op, bij Deezer en ReccoBeats. Die toonsoort is een berekening en staat met **≈** ervoor: controleer hem op je gehoor.
* Weet niemand het, dan staat er **onbekend**.

## Wat verandert er in DJ Mode?

| Blijft werken | Staat uit |
| --- | --- |
| Feestspellen, berichten en foto's | Muziek bedienen vanuit het dashboard |
| Verzoeknummers: ze gaan naar de DJ-pagina | De Spotify Jam |
| Skip-stemmen: de DJ ziet ze, de Hub slaat niets over | Stemmen op het volgende nummer |
| Meldingen, pauze, Party Break en afsluiten | |
| Lampen via Home Assistant | Komende nummers (Hierna) |

Bij een pauze of bij afsluiten stopt de muziek niet vanzelf: dat doet de DJ. Songteksten verschijnen alleen als de Hub weet waar het nummer is, dus met VirtualDJ en de plugin.

## Hoes en jaar

De DJ-software geeft alleen de artiest en titel door. De Hub zoekt de hoes, het album en het jaar daarbij op bij Apple (`itunes.apple.com`). Toevoegingen als _Extended Mix_ laat hij weg. Staat een nummer daar niet, dan toont het scherm een draaiende plaat.

## Werkt het niet?

| Wat je ziet | Wat je doet |
| --- | --- |
| VirtualDJ is niet bereikbaar | Controleer het adres en de poort, en of de firewall van de DJ-computer die poort doorlaat. |
| Het wachtwoord klopt niet | Vul hetzelfde wachtwoord in als in de plugin Network Control. |
| De verkeerde hoes | Controleer artiest en titel in de DJ-software: daarop zoekt de Hub. |
