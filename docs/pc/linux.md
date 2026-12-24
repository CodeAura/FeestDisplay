---
description: FeestDisplay op Linux, zoals Fedora, Bazzite en SteamOS (Steam Deck).
icon: linux
---

# Linux (Fedora, SteamOS, Bazzite)

Op Linux is FeestDisplay dezelfde app als op Windows en Mac: een **feestscherm** en de [**Hub**](../hub/hub-dashboard.md) met het dashboard. Je krijgt hem als één **AppImage**-bestand. Dat draait zonder installatie en zonder sudo, dus ook op SteamOS en Bazzite, waar het systeem alleen-lezen is.

## Wat heb je nodig?

* Een Linux-computer met een **x86-64**-processor (gewone pc's en de Steam Deck).
* Een browser voor het feestscherm, het liefst **Chromium**, Google Chrome, Brave of Edge. Zonder een van die browsers opent het scherm in **Firefox** op volledig scherm. Firefox zit standaard op Fedora en Bazzite.
  * Fedora: `sudo dnf install chromium`
  * SteamOS en Bazzite: open **Discover** (Bazzite: of **Bazaar**), zoek **Chromium** en installeer het. Of in de Konsole: `flatpak install --user flathub org.chromium.Chromium`

## Installeren

1. Download `FeestDisplay-linux-x86_64.AppImage` bij de [nieuwste release](https://github.com/CodeAura/FeestDisplay/releases/latest).
2. Zet het waar je het wilt houden, bijvoorbeeld in `~/Applications`.
3. Maak het uitvoerbaar: klik er met rechts op, kies **Eigenschappen** en vink **Uitvoeren als programma** aan (KDE: tabblad **Rechten**, **Is uitvoerbaar**). Of in een terminal:

   ```bash
   chmod +x ~/Applications/FeestDisplay-linux-x86_64.AppImage
   ```
4. Dubbelklik erop.

Bij de eerste start zet FeestDisplay zichzelf in je **app-menu**. Daarna werkt het net als op [Windows](windows.md): het venster toont wat er speelt en het adres van het dashboard. Klik op **Hub instellen** om je PIN te kiezen, en daarna op **Scherm openen**.

Draait er al een Hub op je netwerk (een andere pc, een Raspberry Pi, een server)? Dan wordt deze computer vanzelf een scherm van die Hub.

**Updaten gaat vanzelf.** Staat er een nieuwe versie klaar, dan zie je dat in het FeestDisplay-venster en hoor je één keer een geluidje. Die wordt geïnstalleerd bij de volgende start, of meteen met **Nu bijwerken**. FeestDisplay vervangt dan zijn eigen AppImage-bestand. Zet het bestand daarom in een map waar je zelf mag schrijven.

## Steam Deck en Bazzite in Game Mode

1. Start FeestDisplay één keer in **Desktop Mode**, zodat het in je app-menu staat.
2. Open Steam en kies **Games → Add a Non-Steam Game to My Library**.
3. Vink **FeestDisplay** aan en kies **Add Selected Programs**.

Nu start je FeestDisplay in Game Mode uit je bibliotheek.

## Alleen een scherm, zonder app

Wil je op deze computer alleen een feestscherm, terwijl de Hub ergens anders draait? Dan kan het ook met een klein script, zonder de app. Download de FeestDisplay-map (de broncode bij de release, of `git clone`) en start daarin:

```bash
./linux/install.sh
```

Daarna staat **FeestDisplay** in je app-menu. Het opent alleen het feestscherm en zoekt zelf je Hub.

| Wat je wilt | Commando |
| --- | --- |
| Altijd dezelfde Hub | `./linux/install.sh --hub 192.168.1.20` |
| Een eigen naam in het dashboard | `./linux/install.sh --name "Steam Deck"` |
| Vanzelf openen na het inloggen | `./linux/install.sh --autostart` |
| Verwijderen | `./linux/install.sh --uninstall` |

Installeer niet de app én het script: ze zetten allebei **FeestDisplay** in je app-menu.

## Waar staat wat?

| Onderdeel | Waar |
| --- | --- |
| Instellingen van de app en de Hub (PIN, Spotify, foto's) | `~/.local/share/FeestDisplay` |
| App-menu | `~/.local/share/applications/feestdisplay.desktop` |
| Browserprofiel van het scherm | `~/.local/share/FeestDisplay/browser` (Flatpak: `~/.var/app/<browser>/feestdisplay`) |

{% hint style="info" %}
Andere apparaten moeten de Hub kunnen bereiken op poort **8770** (TCP) en **8771** (UDP, om hem te vinden). Op Fedora, Bazzite en SteamOS staat dat standaard open. Heb je zelf een strengere firewall ingesteld, open die poorten dan.
{% endhint %}

Een Hub die altijd aan staat, zonder scherm? Gebruik dan `sudo ./server/install.sh` op een Linux-server. Zie [Hub op een Linux-server](../hub/linux-server.md).
