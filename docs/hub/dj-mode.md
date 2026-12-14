---
description: Een DJ op je feest? De schermen volgen VirtualDJ of rekordbox.
icon: headphones
---

# DJ Mode

Draait er een DJ, dan volgen de schermen de plaat in plaats van je Spotify-account. Je ziet de hoes, titel en artiest groot in beeld, met het label **DJ Mode** en de naam van de DJ. FeestDisplay leest alleen mee: het kan niets in de DJ-software bedienen of veranderen.

![Het scherm in DJ Mode, met de hoes en de naam van de DJ](../images/dj-mode.png)

## Kies waar de muziek vandaan komt

Open je het dashboard voor het eerst, of klik je op **Nieuw feest**, dan vraagt de Hub: **Waar komt de muziek vandaan?** Kies **Spotify**, **VirtualDJ** of **rekordbox**. Later wisselen kan bij **Muziek → Muziek bedienen → Wijzigen**.

![De keuze in het dashboard](../images/dj-choose.png)

| | VirtualDJ met plugin | VirtualDJ zonder plugin | rekordbox |
| --- | --- | --- | --- |
| **Nodig** | VirtualDJ Pro met de plugin Network Control | De Hub op de computer van de DJ | rekordbox 6 of 7 en de Hub, op dezelfde Windows-pc of Mac |
| **Nieuw nummer op het scherm** | Vrijwel meteen | Na ongeveer 45 seconden | Na ongeveer een minuut |
| **Voortgang en pauze** | Ja | Nee | Nee |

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

## rekordbox

Installeer FeestDisplay op de computer waarop rekordbox draait en kies **rekordbox** in het dashboard. Andere schermen, zoals een tv, verbinden gewoon met die Hub.

* De Hub leest de geschiedenis in de database van rekordbox. Hij schrijft er nooit in.
* rekordbox zet een nummer pas na ongeveer een minuut in de geschiedenis. Korte mixen slaat het soms over.
* Speelt de DJ vanaf een usb-stick op losse CDJ's, dan komt er niets in de geschiedenis van de computer en blijft het scherm leeg.

{% hint style="info" %}
rekordbox heeft hiervoor geen officiële koppeling. De database is versleuteld met een sleutel die voor iedereen gelijk is en die ook andere programma's gebruiken. Na een grote update van rekordbox kan de koppeling even niet werken.
{% endhint %}

## Wat verandert er in DJ Mode?

| Blijft werken | Staat uit |
| --- | --- |
| Feestspellen, berichten en foto's | Muziek bedienen vanuit het dashboard |
| Verzoeknummers: jij keurt ze goed en geeft ze door aan de DJ | De Spotify Jam |
| Meldingen, pauze, Party Break en afsluiten | Skip-stemmen en stemmen op het volgende nummer |
| Lampen via Home Assistant | Komende nummers (Hierna) |

Bij een pauze of bij afsluiten stopt de muziek niet vanzelf: dat doet de DJ. Songteksten verschijnen alleen als de Hub weet waar het nummer is, dus met VirtualDJ en de plugin.

## Hoes en jaar

De DJ-software geeft alleen de artiest en titel door. De Hub zoekt de hoes, het album en het jaar daarbij op bij Apple (`itunes.apple.com`). Toevoegingen als _Extended Mix_ laat hij weg. Staat een nummer daar niet, dan toont het scherm een draaiende plaat.

## Werkt het niet?

| Wat je ziet | Wat je doet |
| --- | --- |
| VirtualDJ is niet bereikbaar | Controleer het adres en de poort, en of de firewall van de DJ-computer die poort doorlaat. |
| Het wachtwoord klopt niet | Vul hetzelfde wachtwoord in als in de plugin Network Control. |
| rekordbox toont niets | Draait de Hub op dezelfde computer? Wacht een minuut na het eerste nummer. |
| De verkeerde hoes | Controleer artiest en titel in de DJ-software: daarop zoekt de Hub. |
