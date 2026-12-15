---
description: FeestDisplay installeren op een Mac met Apple silicon of Intel.
icon: apple
---

# macOS

De Mac-app staat bij de [nieuwste release](https://github.com/CodeAura/FeestDisplay/releases/latest) als `.dmg`. Hij werkt zichzelf bij, net als de Windows-app (zie [Updaten en verwijderen](#updaten-en-verwijderen)).

{% hint style="info" %}
Er is nu alleen een versie voor **Apple silicon**. Heb je een Mac met Intel, start FeestDisplay dan [met Python](python.md) of [bouw de app zelf](../ontwikkelaars/desktop-app-bouwen.md) op die Mac.
{% endhint %}

Er zijn twee versies voor de Mac. Kies de versie die bij je processor past.

## Welke Mac heb ik?

Klik op het **Apple-menu → Over deze Mac**.

| Je ziet                                   | Download                             |
| ----------------------------------------- | ------------------------------------ |
| **Chip:** Apple M1, M2, M3, M4 of nieuwer | `FeestDisplay-macos-apple-silicon.dmg` |
| **Processor:** Intel                      | `FeestDisplay-macos-intel.dmg`         |

Je bouwt de versie voor de processor van de Mac waarop je bouwt.

## Installeren

{% stepper %}
{% step %}
### Open de .dmg

Dubbelklik het gedownloade `.dmg`-bestand. Er opent een venster met **FeestDisplay** en een snelkoppeling naar **Apps** (_Applications_).
{% endstep %}

{% step %}
### Sleep FeestDisplay naar Apps

Sleep het FeestDisplay-icoon op de map **Apps**. Daarna kun je het `.dmg`-venster sluiten en de schijf uitwerpen.
{% endstep %}

{% step %}
### Open FeestDisplay de eerste keer

De app is niet bij Apple geregistreerd. Daarom zegt je Mac bij de **eerste** start: _"FeestDisplay kan niet worden geopend"_.

1. Klik op **Gereed**.
2. Open **Systeeminstellingen → Privacy en beveiliging**.
3. Scrol naar beneden. Bij de melding over FeestDisplay klik je op **Open toch**.
4. Bevestig met je wachtwoord of Touch ID en kies nog een keer **Open toch**.

Daarna start FeestDisplay gewoon met een dubbelklik.
{% endstep %}

{% step %}
### Ga verder met instellen

Zie [Instellen op de PC](instellen.md).
{% endstep %}
{% endstepper %}

{% hint style="info" %}
Voor een eigen venster zonder tabbladen gebruikt FeestDisplay **Google Chrome, Microsoft Edge, Brave of Chromium**, als je er een hebt. Met alleen Safari opent FeestDisplay in Safari; dat werkt ook.
{% endhint %}

## Goed om te weten

* **Inkomende verbindingen:** is de firewall van je Mac aan, dan vraagt macOS de eerste keer of FeestDisplay inkomende verbindingen mag accepteren. Kies **Sta toe**: zo kunnen je tv en telefoon de Hub en het dashboard bereiken.
* **In de menubalk:** zolang FeestDisplay draait, staat het FeestDisplay-icoon (de S met de stip) rechtsboven in de menubalk. Daar zie je wat er speelt en bedien je de muziek (vorige, afspelen/pauzeren, volgende, volume), open je het scherm, het dashboard of het FeestDisplay-venster, en stop je FeestDisplay. Zie je het icoon niet, dan is de menubalk vol: op een Mac met een notch vallen icoontjes dan weg achter de camera.
* **Dock-icoon:** klik je op het FeestDisplay-icoon in het Dock terwijl FeestDisplay al draait, dan opent het scherm opnieuw.
* **Stoppen:** met **Stoppen** in het FeestDisplay-venster, het venster sluiten, **⌘Q**, of **FeestDisplay stoppen** in de menubalk.

## Waar staan mijn gegevens?

In `~/Library/Application Support/FeestDisplay`.

## Updaten en verwijderen

* **Updaten gaat vanzelf** (vanaf 2.7.1): FeestDisplay kijkt bij het starten en daarna elke 6 uur of er een nieuwe versie op GitHub staat, en downloadt die op de achtergrond. In het venster van FeestDisplay staat dan **Versie … staat klaar**. De update wordt geïnstalleerd bij de volgende start, of meteen met **Nu bijwerken** (de muziek op de schermen stopt dan even). FeestDisplay controleert eerst de handtekening en het versienummer; klopt er iets niet, dan blijft je huidige versie staan. Je instellingen blijven bewaard.
  * Dat werkt alleen als FeestDisplay in **Apps** staat (of een andere map waarin je mag schrijven). Start je hem rechtstreeks vanaf de `.dmg` of uit **Downloads**, dan wordt hij niet bijgewerkt.
  * Gebruik je **2.7.0 of ouder**, sleep de nieuwe versie dan één keer met de hand naar **Apps** (kies **Vervang**). Daarna gaan updates vanzelf.
  * Na een update kan macOS opnieuw vragen of FeestDisplay inkomende verbindingen mag accepteren: kies **Sta toe**.
* **Verwijderen:** sleep **FeestDisplay** uit **Apps** naar de prullenmand. Wil je ook je instellingen en Spotify-login kwijt, verwijder dan de map `~/Library/Application Support/FeestDisplay` (in Finder: **Ga → Ga naar map…**).
