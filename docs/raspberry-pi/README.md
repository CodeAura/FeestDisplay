---
description: FeestDisplay als vast feestscherm (en Hub) op een Raspberry Pi.
icon: microchip
---

# Raspberry Pi

Een Raspberry Pi aan een tv of beamer is een prima vast feestscherm. Hij start FeestDisplay vanzelf op volledig scherm, en kan ook de [Hub](../hub/hub-dashboard.md) zijn voor al je andere schermen.

## Wat heb je nodig?

* Een **Raspberry Pi 4 of 5** (een Pi 3 werkt ook, maar trager: die start vanzelf in de [lichte stand](../hub/hub-dashboard.md#hapert-een-scherm) op 720p) met **Raspberry Pi OS (64-bit) met desktop**, Bookworm of nieuwer.
* Automatisch inloggen aan (standaard bij Raspberry Pi OS; anders `sudo raspi-config` → **System Options → Boot / Auto Login → Desktop Autologin**).
* Een goede **voeding**: 5V en 2,5A voor een Pi 3, 5V en 3A voor een Pi 4, 5V en 5A voor een Pi 5. Met te weinig stroom hapert het beeld.
* De FeestDisplay-map op de Pi, bijvoorbeeld via een USB-stick of `git clone`.

## Installeren

```bash
cd FeestDisplay
sudo ./pi/install.sh
sudo reboot
```

Na de herstart opent FeestDisplay vanzelf. Het script toont het adres van het dashboard: open het en kies daar de eerste keer je PIN.

| Wat je wilt | Commando |
| --- | --- |
| Scherm + Hub (standaard) | `sudo ./pi/install.sh` |
| Alleen een scherm, Hub elders | `sudo ./pi/install.sh --hub 192.168.1.20` |
| Alleen de Hub (Pi zonder scherm) | `sudo ./pi/install.sh --no-screen` |
| Een eigen naam in het dashboard | `sudo ./pi/install.sh --name "Keuken"` |
| Geen automatische updates | `sudo ./pi/install.sh --no-auto-update` |
| Weer de standaard (scherm + Hub) | `sudo ./pi/install.sh --reset` |
| Verwijderen | `sudo ./pi/install.sh --uninstall` |

De Pi onthoudt je keuzes. Draai je het script later nog eens zonder opties, dan blijven ze zoals ze waren.

Staat er nog geen browser op de Pi, dan installeert het script Chromium zelf. De allereerste start duurt op een Pi 3 een paar minuten.

## Instellen

Is de Pi de Hub, open dan het dashboard op `http://<adres-van-de-pi>:8770` (het adres toont het script; de eerste keer kies je daar je PIN) en koppel daar je Spotify-account en je Jam-link, zie [Hub en admin-dashboard](../hub/hub-dashboard.md).

{% hint style="info" %}
Spotify inloggen gaat via `http://127.0.0.1:8770/spotify/callback`. Log je in vanaf je telefoon of een andere computer, dan opent dat adres daarna niet: kopieer het hele adres uit de adresbalk en plak het in het dashboard. Zie [Je eigen Spotify-app maken](../aan-de-slag/spotify-app.md).
{% endhint %}

Op het scherm zelf hoef je meestal niets in te stellen. Wil je een Home Assistant-speler volgen, sluit dan één keer een toetsenbord aan en druk op **S**. De Pi onthoudt alles, ook na een herstart.

## Wat het script neerzet

| Onderdeel | Waar |
| --- | --- |
| Bestanden | `/opt/feestdisplay` |
| Scherm (webserver op `127.0.0.1:8769`) | dienst `feestdisplay-web` |
| Hub (dashboard op `:8770`) | dienst `feestdisplay-hub`, instellingen in `/var/lib/feestdisplay` |
| Chromium op volledig scherm | `~/.config/autostart/feestdisplay.desktop` |
| Je keuzes bij het installeren | `/etc/feestdisplay-pi.conf` |
| Automatische updates | timer `feestdisplay-update`, en het commando `feestdisplay-update` |

## Bijwerken

Vanzelf: elke nacht rond 04:30 kijkt de Pi of er een nieuwe versie is. Speelt er muziek, dan wacht hij tot de volgende nacht. Na het bijwerken opent het scherm vanzelf opnieuw, en je instellingen blijven bewaard.

Meteen bijwerken kan ook:

* **Is de Pi de Hub?** Klik in het dashboard bij **Instellingen** op **Controleren op updates**.
* **Is de Pi alleen een scherm?** Typ op de Pi:

```bash
sudo feestdisplay-update --now
```

{% hint style="info" %}
Staat er nog versie 5.9.4 of ouder op je Pi? Doe het dan nog één keer met de hand: `git pull` in de FeestDisplay-map, dan `sudo ./pi/install.sh` en `sudo reboot`. Opties zijn niet nodig, het script neemt je oude keuzes over. Daarna gaat het vanzelf.
{% endhint %}

Heb je zelf bestanden in de FeestDisplay-map aangepast, dan werkt de Pi niet bij, zodat je wijzigingen niet verdwijnen. Het logboek zie je met `journalctl -u feestdisplay-update`.

## Hub van voor 5.0

FeestDisplay heette tot en met versie 4.6 SpotiParty. Een Hub die toen is neergezet, houdt bij het bijwerken zijn oude namen, zodat je instellingen blijven werken. Lees dan in deze handleiding `spotiparty` waar `feestdisplay` staat: de dienst `spotiparty-hub`, en de mappen `/opt/spotiparty` en `/var/lib/spotiparty`.
