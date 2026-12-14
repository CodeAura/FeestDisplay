---
description: >-
  Het nummer dat speelt, groot in beeld: met meelopende songtekst, de komende
  nummers en een QR-code waarmee je vrienden meedoen met je Spotify Jam.
icon: party-horn
---

# Welkom bij FeestDisplay

**FeestDisplay** maakt van je tv, PC, Raspberry Pi of Home Assistant-dashboard een feestscherm. Je ziet de hoes van het nummer dat speelt, de songtekst loopt in de maat mee, en met een QR-code doen je vrienden mee met je **Spotify Jam**, stemmen ze om een nummer over te slaan en spelen ze mee met de muziekquiz.

Alles bestuur je vanuit één plek: de [**FeestDisplay Hub**](hub/hub-dashboard.md).

{% hint style="success" %}
**Nieuw in 5.0.0: SpotiParty heet nu FeestDisplay**, met een nieuw logo en een eigen site, [feestdisplay.nl](https://feestdisplay.nl). En er is een [DJ Mode](hub/dj-mode.md): de schermen volgen VirtualDJ of rekordbox. Je instellingen blijven bewaard en de apps werken zichzelf bij. Alleen een Windows-app van 3.2.0 of ouder moet je één keer met de hand bijwerken. Alle versies staan bij [Releases](https://github.com/CodeAura/SpotiParty/releases).
{% endhint %}

![FeestDisplay: de hoes van het nummer, de songtekst en de Jam-QR-code](.gitbook/assets/web-wide.jpg)

## Wat zie je op het scherm?

|                      |                                                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Wat er speelt** | De hoes, titel, artiest en voortgang. De hoes ligt wazig over de hele achtergrond en de balk krijgt de kleur van de hoes. Staat de muziek op pauze, dan wordt het nummer gedimd. Daaronder de komende 1, 3 of 5 nummers uit je wachtrij.          |
| **2. Songtekst**     | De regel die gezongen wordt staat groot in het midden en loopt in de maat mee. De teksten komen van [lrclib.net](https://lrclib.net): gratis en zonder account.                                                                                         |
| **3. QR-code**       | Vrienden scannen de code met hun camera en zetten hun eigen nummers in de wachtrij. Staan de [feestspellen](hub/feestspellen.md) aan, dan leidt de code naar de gastenpagina met de Jam, 👎 Skip en 🎤 Raad het nummer.                                    |

FeestDisplay bedient je muziek alleen als jij daarom vraagt in het dashboard, bij de pauze-aftelklok, of als je gasten genoeg stemmen geven om een nummer over te slaan.

## Kies waar je FeestDisplay wilt installeren

<table data-view="cards"><thead><tr><th></th><th></th><th data-hidden data-card-target data-type="content-ref"></th></tr></thead><tbody><tr><td><strong>📺 Android TV</strong></td><td>Op je Android TV of Google TV. Volgt wat er op de tv speelt. ± 20 minuten.</td><td><a href="android-tv/">android-tv</a></td></tr><tr><td><strong>💻 PC</strong></td><td>Windows-app met de Hub erin, of Python op Mac en Linux. Volgt je Spotify-account, waar de muziek ook speelt. ± 5 minuten.</td><td><a href="pc/">pc</a></td></tr><tr><td><strong>🍓 Raspberry Pi</strong></td><td>Een vast feestscherm, en meteen de Hub. ± 10 minuten.</td><td><a href="raspberry-pi/">raspberry-pi</a></td></tr><tr><td><strong>🏠 Home Assistant</strong></td><td>Als kaart in je dashboard. Volgt elke mediaspeler. ± 5 minuten.</td><td><a href="home-assistant/">home-assistant</a></td></tr></tbody></table>

Weet je nog niet welke versie bij je past? Lees eerst [Aan de slag](aan-de-slag/).

## Snel naar

* [Je eigen Spotify-app maken](aan-de-slag/spotify-app.md): om je Spotify-account aan de Hub te koppelen
* [Hub en admin-dashboard](hub/hub-dashboard.md)
* [DJ Mode](hub/dj-mode.md): voor feesten met VirtualDJ of rekordbox
* [Feestspellen](hub/feestspellen.md)
* [Een Spotify Jam starten](aan-de-slag/spotify-jam.md)
* [Sneltoetsen en URL-opties](gebruik/sneltoetsen-en-url-opties.md)
* [Problemen oplossen](hulp/problemen-oplossen.md)

{% hint style="info" %}
Er is geen account en geen tracking: de Hub draait thuis, op je eigen pc of Pi. Zie [Privacy](hulp/privacy.md).
{% endhint %}
