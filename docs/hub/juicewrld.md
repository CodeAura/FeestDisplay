---
description: Speel je muziek af op juicewrld.io? De schermen volgen mee.
icon: music
---

# juicewrld.io

Speel je muziek af op [juicewrld.io](https://juicewrld.io), dan tonen de schermen dat nummer met de hoes en de meelopende songtekst. FeestDisplay kijkt alleen mee: afspelen, pauze en volgende doe je op de site of in hun app.

{% hint style="warning" %}
De muziek moet op een **Windows-pc** spelen. De Hub mag ergens anders draaien, zoals op een server of een Raspberry Pi. De schermen mogen elk apparaat zijn.
{% endhint %}

## Dit heb je nodig

1. **Een Windows-pc** die de muziek afspeelt.
2. **juicewrld.io op die pc:** installeer de [Windows-app](https://juicewrld.io/app) of open de site in de browser.
3. **FeestDisplay op diezelfde pc**, en laat het aanstaan. Je vindt het bij de [nieuwste release](https://github.com/CodeAura/FeestDisplay/releases/latest). Gebruik op de pc en de Hub dezelfde versie.

## Instellen

1. Open het dashboard van de Hub en kies **Muziek → Muziek bedienen → Wijzigen**.
2. Kies **juicewrld.io** en klik op **Opslaan**.
3. Speel een nummer af op juicewrld.io, in de browser of in de app. Binnen een paar tellen staat het op de schermen.

## De Hub op een server

Draait de Hub op een ander apparaat, dan stuurt FeestDisplay op de Windows-pc de muziek door. Dat gaat vanzelf: de pc zoekt de Hub op je netwerk, en stuurt alleen zolang die Hub **juicewrld.io** als bron heeft. Het kan tot een minuut duren voor de pc de Hub gevonden heeft. In het menu bij de klok staat dan **Stuurt juicewrld.io door**.

De pc en de Hub moeten op hetzelfde netwerk zitten. Iedereen op dat netwerk kan een nummer doorsturen, dus zet gasten liever op een gastnetwerk als je dat niet wilt. Spelen er twee pc's tegelijk, dan blijft de Hub bij de eerste.

## Welk nummer komt op het scherm?

Staan er meer spelers open, dan volgt de Hub de speler die echt speelt. Andere media op de pc, zoals een video, komen niet op de schermen: de Hub toont alleen nummers van Juice WRLD en JuiceTheKidd, en niet die uit de Spotify-app.

## De 999-stand

Met deze bron krijgen de schermen een eigen uiterlijk: paars, met een grote 999 achter de songtekst, een hartslaglijn en regen. De stand komt vanzelf zodra het eerste nummer binnen is. Je decoratie, zoals kerst of oud & nieuw, komt er bovenop, in het paars van de 999-stand. Ook het aftellen, het vuurwerk, de welkomshow, de spellen, de gastenpagina en gekleurde lampen worden dan paars. De gastenpagina krijgt ook de 999, de hartslag en de regen op de achtergrond. Speelt er een halve minuut niets meer, dan zien de schermen er weer gewoon uit. Uitzetten doe je bij **Muziek → 999-stand op de schermen**. Op een scherm met zuinigere effecten beweegt de achtergrond niet.

## Wat werkt er?

| Werkt | Werkt niet |
| --- | --- |
| Titel, hoes, voortgang en pauze | Muziek bedienen vanuit het dashboard |
| Meelopende songtekst en karaoke | Komende nummers (Hierna) |
| Raad het nummer, Raad het jaar en Snelle ronde | Verzoeknummers en Skip-stemmen |
| PubQuiz, Ik heb nog nooit, Waarheid of durven, Rad van fortuin en Tekenen en raden | Stem het volgende nummer |
| Meldingen, berichten en foto's | De Spotify Jam |
| Lampen in de kleur van de hoes | De muziek vanzelf stoppen bij een pauze of bij afsluiten |

**Muziekbingo** heeft een afspeellijst van Spotify nodig, en past dus niet bij deze bron. **Raad het jaar** slaat een nummer over als de site er geen jaar bij heeft.

## Werkt het niet?

| Wat je ziet | Wat je doet |
| --- | --- |
| Zet muziek aan op juicewrld.io | Speel een nummer af op de Windows-pc. Een telefoon of Mac ziet de Hub niet. |
| Er stuurt nu geen pc muziek door | Zet FeestDisplay aan op de Windows-pc waar de muziek speelt, en kijk of die op hetzelfde netwerk zit als de Hub. |
| Geen songtekst | Niet elk nummer heeft op juicewrld.io een songtekst met tijden. De Hub zoekt dan nog bij lrclib.net. |
| Windows vertelt niet wat er speelt | Start FeestDisplay opnieuw. |

De hoes, het jaar en de songtekst komen van de openbare API van [juicewrld.io](https://juicewrld.io). FeestDisplay heeft niets te maken met juicewrld.io of met Juice WRLD.
