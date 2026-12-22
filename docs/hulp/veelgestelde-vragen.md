---
description: Korte antwoorden op vragen die vaak terugkomen.
icon: circle-question
---

# Veelgestelde vragen

## Waarom heet SpotiParty nu FeestDisplay?

FeestDisplay werkt niet alleen met Spotify, maar ook met VirtualDJ en elke speler in Home Assistant. Een naam met "Spot" erin paste daar niet meer bij. Het is dezelfde app, en je instellingen blijven bewaard.

## Kan het met een DJ?

Ja, met VirtualDJ. Zie [DJ Mode](../hub/dj-mode.md).

## Heb ik de Hub nodig?

Voor bijna alles wel. De Hub koppelt Spotify, zet de Jam-link op alle schermen en regelt meldingen, de pauze en de feestspellen. De Windows-app en de Raspberry Pi starten hem vanzelf. Zonder Hub toont een Android TV nog wel wat er op de tv zelf speelt, en volgt de Home Assistant-kaart nog wel je mediaspelers.

## Kan ik meer dan één Hub hebben?

Nee, er draait één Hub per netwerk. Start je de app op een tweede pc, dan wordt die een scherm van de eerste Hub. In het FeestDisplay-venster kun je kiezen welke pc de Hub is.

## Heb ik Spotify Premium nodig?

Ja, om een Jam te starten en om een eigen Spotify-app te maken (een regel van Spotify sinds februari 2026). Gasten met een gratis account kunnen wel meedoen met de Jam en de feestspellen.

## Moeten mijn gasten iets installeren?

Nee. Ze scannen de QR-code met hun camera. Voor de Jam gebruiken ze hun eigen Spotify-app; voor de Skip-stemmen en de quiz alleen hun browser. Ze moeten wel op hetzelfde netwerk zitten als de Hub.

## Hoe werk ik FeestDisplay bij?

| Waar           | Hoe                                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------------------- |
| Windows-app    | Vanzelf, vanaf versie 3.2.1. Van 3.2.0 of ouder één keer met de hand de nieuwe setup draaien.             |
| Raspberry Pi   | Vanzelf, elke nacht. Van 5.9.4 of ouder nog één keer met de hand, zie [Raspberry Pi](../raspberry-pi/README.md#bijwerken) |
| Home Assistant | Via HACS, en daarna **Ctrl+F5**                                                                          |
| Android TV     | Opnieuw bouwen en installeren, zie [Updaten en verwijderen](../android-tv/updaten-en-verwijderen.md)     |

**Kom je van SpotiParty?** De app van 4.6 werkt zichzelf vanzelf bij naar FeestDisplay. Je instellingen, schermen en foto's blijven bewaard. Heb je een versie ouder dan 3.2.1 op Windows, of gebeurt er na een dag niets, download FeestDisplay dan één keer zelf van [de releasepagina](https://github.com/CodeAura/FeestDisplay/releases/latest) of [feestdisplay.nl](https://feestdisplay.nl).

Moet je ooit opnieuw installeren omdat de updater iets niet zelf kan, dan zeggen de app en het dashboard dat vanaf 5.0.1 met een balk: **Bericht van FeestDisplay**, met een knop naar de download.

## Is er een Mac-app?

Ja, voor Macs met Apple silicon en met Intel. Zie [macOS](../pc/macos.md).

## Waarom staat FeestDisplay niet in de Play Store?

De Android TV-app bouw je zelf; hij staat niet in de Play Store. Het scherm zelf komt van de Hub. Zie [Stap 2: De app bouwen](../android-tv/stap-2-bouwen.md).

## Komt er iets van mij op internet?

Er is geen FeestDisplay-server en geen account. De Hub zoekt wel songteksten op bij lrclib.net, en in DJ Mode hoezen bij Apple: die krijgen alleen gegevens van het nummer. Zie [Privacy](privacy.md).
