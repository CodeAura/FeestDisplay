<div align="center">

<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/brand/png/feestdisplay-banner.png" alt="FeestDisplay" width="480">

### Maak van elk scherm een FeestDisplay

**Het nummer dat speelt, groot in beeld: met meelopende songtekst, de komende nummers en een QR-code waarmee je
gasten meedoen. Met Spotify, of met een DJ achter VirtualDJ.**

[Website](https://feestdisplay.nl) · [📖 Handleiding](https://spotiparty.gitbook.io/spotiparty/) · [⬇️ Downloaden](../../releases/latest)

[![Nieuwste release](https://img.shields.io/github/v/release/CodeAura/FeestDisplay?label=nieuwste%20versie)](../../releases/latest)

<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/web-wide.png" alt="FeestDisplay: de hoes van het nummer als glas over de wazige achtergrond, de meelopende songtekst, de komende nummers en de QR-code" width="860">

</div>

---

> [!TIP]
> **Nieuw in 5.0.0: SpotiParty heet nu FeestDisplay.** Dezelfde app, met een nieuwe naam, een nieuw logo en een eigen
> site. Je instellingen blijven bewaard en de apps werken zichzelf bij. Er is ook een **DJ Mode**: de schermen volgen
> VirtualDJ, en de DJ krijgt een eigen pagina met alle verzoeken van gasten. Zie [Wat is er nieuw](#-wat-is-er-nieuw).

## ✨ Wat het doet

FeestDisplay zet het nummer dat speelt groot op elk scherm in huis: de tv, een laptop, een beamer, een Raspberry Pi
of een tablet met je Home Assistant-dashboard. Gasten doen mee met hun telefoon, zonder app: ze scannen de QR-code op
het scherm. Jij regelt alles vanuit één dashboard.

- **Wat er speelt, groot in beeld**, met meelopende songtekst en de komende nummers.
- **Feestspellen op de telefoon van je gasten**, met één stand voor de hele avond.
- **Berichten en foto's** van gasten op het scherm, en een fotoalbum als slideshow.
- **Eén dashboard** voor meldingen, pauzes, decoratie, de gasten-wifi en de lampen, op alle schermen tegelijk.
- **DJ Mode:** draait er een DJ, dan volgen de schermen VirtualDJ, en de DJ krijgt een eigen pagina met de verzoeken.

### 📺 Het scherm

<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/web-wide-explained.png" alt="Het feestscherm met vier genummerde delen: 1 wat er speelt, 2 de songtekst, 3 de komende nummers, 4 de QR-code" width="860">

| | |
|---|---|
| **1. Wat er speelt** | De hoes, titel, artiest en hoe ver het nummer is. De hoes ligt wazig over de hele achtergrond, en de kleuren passen zich aan elk nummer aan. |
| **2. Songtekst** | De regel die gezongen wordt staat groot in het midden en loopt in de maat mee. De teksten komen gratis van [lrclib.net](https://lrclib.net). Wil je karaoke, dan licht elk woord op als het gezongen wordt. |
| **3. Hierna** | De volgende 1, 3 of 5 nummers uit je Spotify-wachtrij. Loopt er een stemming over het volgende nummer, dan staat hier de stemkaart. |
| **4. QR-code** | Gasten scannen hem met hun camera. Staan de feestspellen aan, dan komen ze op de **gastenpagina**; anders zetten ze nummers in je Spotify Jam. |

Over het scherm verschijnen ook meldingen van jou ("De pizza's zijn er!"), goedgekeurde berichtjes van gasten, een
aftelklok voor de pauze en de QR-code van je gasten-wifi. Op een smal scherm, zoals een tablet of een kaart in Home
Assistant, schuift alles onder elkaar:

<p>
<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/web-card.png" alt="Het feestscherm op een smal scherm: hoes, titel, songtekst en QR-code onder elkaar" width="300">
<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/web-settings.png" alt="De instellingen van een scherm: waar de muziek vandaan komt, de Jam-link en het adres van de Hub" width="300">
</p>

Op een pc open je de instellingen van een scherm met **S** (rechts hierboven); **F** zet het scherm op volledig
scherm.

### 🎛️ Het dashboard

Het dashboard is de bediening van de Hub. Je opent het op de pc of op je telefoon, op `http://<adres-van-de-hub>:8770`,
met je eigen PIN.

<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/hub-overzicht.png" alt="Het dashboard, pagina Overzicht: wat er speelt, de cijfers van de avond en alle schermen in huis" width="860">

| Pagina | Wat je er doet |
|---|---|
| **Overzicht** | Wat er speelt, de avond in cijfers en alle schermen in huis. Geef een scherm een naam, of laat het zijn naam groot tonen om te zien welk scherm welk is. |
| **Muziek** | Kiezen tussen Spotify en VirtualDJ, Spotify bedienen (tot vijf accounts), de Jam-link, wat de schermen naast het nummer tonen, en de Skip-stemmen. |
| **Spellen** | De spellen starten en stoppen, de afspeellijst voor de spellen, verzoeknummers aan of uit, en de stand van de avond. |
| **Gasten** | Berichten en foto's van gasten goedkeuren, het fotoalbum, en een eigen melding op de schermen zetten. |
| **Sfeer** | Decoratie op de schermen (vanzelf bij carnaval, Koningsdag, Halloween, kerst en oud en nieuw) en de lampen via Home Assistant, die de kleur van de hoes volgen. |
| **Pauze & afsluiten** | Een korte pauze met aftelklok, de Party Break, en het feest netjes afsluiten met een bedankscherm. |
| **Hub** | De naam van de Hub en van de host, je PIN, de gasten-wifi, updates en een back-up. |

<p>
<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/hub-spellen.png" alt="Het dashboard, pagina Spellen" width="425">
<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/hub-gasten.png" alt="Het dashboard, pagina Gasten: berichten, foto's en een melding op het scherm" width="425">
</p>

### 🎉 Feestspellen en de gastenpagina

Gasten scannen de QR-code en komen op de **gastenpagina** (`/gast`). Ze kiezen een naam en doen daarna mee met wat jij
aanzet. Alle punten tellen op in één **stand van de avond**, met aan het eind een winnaar op het scherm.

<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/party-games.png" alt="Links twee schermen: een stemming over het volgende nummer en de winnaar van de avond. Rechts de gastenpagina op een telefoon" width="860">

| Spel | Hoe het werkt |
|---|---|
| **Raad het nummer** | Titel, hoes en songtekst blijven 15 seconden verborgen. Gasten raden titel en artiest; hoe sneller, hoe meer punten. |
| **Raad het jaar** | Gasten raden in welk jaar het nummer uitkwam: 100 punten voor het goede jaar, 10 minder per jaar ernaast. |
| **Snelle ronde** | Een buzzer op de telefoon: wie het eerst drukt, zegt de titel hardop. |
| **Stem het volgende nummer** | Drie nummers op het scherm; het nummer met de meeste stemmen komt hierna. |
| **Muziekbingo** | Elke gast krijgt een eigen kaart met 16 titels. Wat speelt, kleurt groen. Een volle rij, kolom of diagonaal is bingo. |
| **Ik heb nog nooit…** | Een vraag op het scherm; gasten tikken Wel gedaan of Nog nooit. Het scherm toont het percentage, en namen alleen van wie dat zelf wil. |
| **Rad van fortuin** | Een drankspel: de namen van wie meedoet en uitkomsten als "Drink 2" en "Maak een regel" draaien op het scherm. Regels van gasten blijven in beeld. |
| **Waarheid of durven** | Gasten die meedoen worden om de beurt gekozen, kiezen waarheid of durven op hun telefoon, en de vraag of opdracht staat op het scherm. |
| **Tekenen en raden** | Eén gast tekent op de telefoon, de tekening staat live op het scherm, en de rest raadt op de telefoon. |
| **Skip-stemmen** | Genoeg gasten willen een ander nummer? Dan slaat de Hub het over. |
| **Verzoeknummers** | Gasten zoeken een nummer en vragen het aan. Met Spotify gaat het in de wachtrij, met een DJ naar de DJ-pagina. |
| **Berichten en foto's** | Een berichtje of foto op het scherm, eerst door jou goedgekeurd als je dat wilt. |

Meer in [Feestspellen](docs/hub/feestspellen.md).

### 🎧 DJ Mode

Draait er een DJ met VirtualDJ? Kies dan in het dashboard **VirtualDJ** als bron. De schermen tonen de plaat die
draait, met hoes, titel en de naam van de DJ. FeestDisplay leest alleen mee en bedient niets in VirtualDJ.

<p>
<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/dj-mode.png" alt="Het feestscherm in DJ Mode: de hoes, het label DJ Mode en de naam van de DJ" width="425">
<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/dj-choose.png" alt="Het dashboard vraagt waar de muziek vandaan komt: Spotify of VirtualDJ" width="425">
</p>

De DJ krijgt een **eigen pagina** (via een QR-code in het dashboard, zonder PIN). Daar komen alle verzoeken van
gasten binnen, met hun stemmen, hun berichten en de **toonsoort en het tempo** van elk nummer. Elk vakje heeft de
kleur van het Camelot-wiel; een witte rand betekent dat het nummer goed mengt met wat er nu speelt.

<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/dj-page.png" alt="De DJ-pagina: verzoeken met stemmen, toonsoort en BPM, de lijst Straks draaien en berichten van gasten" width="860">

Meer in [DJ Mode](docs/hub/dj-mode.md).

## 🧭 Hoe het in elkaar zit

<img src="https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/docs/images/overview.svg" alt="De Hub in het midden: hij leest je muziek en stuurt alle schermen aan; jij bedient hem via het dashboard, gasten via de gastenpagina" width="860">

De **Hub** is het hart: een klein programma op je pc, Raspberry Pi of server, met een dashboard op poort **8770**.
Daar kies je waar de muziek vandaan komt (je Spotify-account of VirtualDJ), en alle schermen in huis volgen dat.

| | 💻 PC (Windows, Mac, Linux) | 🍓 Raspberry Pi | 🖥️ Server | 📺 Android TV | 🏠 Home Assistant |
|---|---|---|---|---|---|
| **Rol** | Scherm **en** Hub | Scherm en/of Hub | Hub | Scherm | Scherm (kaart) |
| **Installeren** | De app bij de [release](../../releases/latest) | `sudo ./pi/install.sh` | systemd, Docker of Proxmox | Zelf bouwen met ADB | Via HACS |
| **Updates** | Vanzelf | `git pull` en het script opnieuw | Vanuit het dashboard | Opnieuw installeren | Via HACS |

## 🚀 Snel aan de slag

1. **Installeer de Hub.** Het makkelijkst met de app voor Windows, Mac of Linux: download hem bij de
   [nieuwste release](../../releases/latest).
2. **Kies je PIN.** Klik in het FeestDisplay-venster op **Hub instellen**. Daarna open je het dashboard ook op je
   telefoon, op `http://<adres-van-die-pc>:8770`.
3. **Kies waar de muziek vandaan komt:** Spotify of VirtualDJ.
   - **Spotify:** koppel je account bij **Muziek bedienen**. Daarvoor maak je één keer een eigen
     [Spotify-app](docs/aan-de-slag/spotify-app.md) (Spotify Premium nodig). Plak daarna de link van je
     [Spotify Jam](docs/aan-de-slag/spotify-jam.md).
   - **VirtualDJ:** zie [DJ Mode](docs/hub/dj-mode.md).
4. **Zet er schermen bij:** een [tv](docs/android-tv/README.md), een [Home Assistant-kaart](docs/home-assistant/README.md),
   een [Raspberry Pi](docs/raspberry-pi/README.md) of een tweede pc. Ze melden zich vanzelf in het dashboard.

Alles over installeren, de Hub en de spellen staat in de **[handleiding](https://spotiparty.gitbook.io/spotiparty/)**.

<details>
<summary><b>Downloads per systeem</b></summary>

| Systeem | Bestand bij de [release](../../releases/latest) | Meer |
|---|---|---|
| Windows 10/11 | `FeestDisplay-Setup-<versie>.exe` | [Windows](docs/pc/windows.md) |
| Mac | `FeestDisplay-macos-apple-silicon.dmg` of `FeestDisplay-macos-intel.dmg` | [macOS](docs/pc/macos.md) |
| Linux (Fedora, SteamOS, Ubuntu, ...) | `FeestDisplay-linux-x86_64.AppImage` | [Linux](docs/pc/linux.md) |
| Home Assistant zonder HACS | `feestdisplay-card.js` | [Installeren](docs/home-assistant/bestanden-kopieren.md) |

Windows toont bij de eerste start *"Windows heeft uw pc beschermd"*: klik **Meer informatie** en dan **Toch uitvoeren**.
Zet poort 8770 niet open in je router: de Hub hoort alleen in je eigen netwerk.
</details>

<details>
<summary><b>Raspberry Pi, server en Proxmox</b></summary>

Raspberry Pi (OS 64-bit met desktop): scherm en Hub in één. Zie [Raspberry Pi](docs/raspberry-pi/README.md).

```bash
git clone https://github.com/CodeAura/FeestDisplay.git FeestDisplay
cd FeestDisplay
sudo ./pi/install.sh
```

Een Linux-server zonder scherm: `sudo ./server/install.sh`, of `cd server && docker compose up -d --build`. Het
feestscherm staat dan op `http://<server>:8770/scherm/`. Zie [Hub op een Linux-server](docs/hub/linux-server.md).

Proxmox: plak dit in de shell van je Proxmox-host. Zie [Hub op Proxmox](docs/hub/proxmox.md).

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/server/proxmox.sh)"
```
</details>

### 🏠 Home Assistant

[![Open je Home Assistant en voeg FeestDisplay toe aan HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=CodeAura&repository=FeestDisplay-card&category=plugin)

Een kaart voor je dashboard, als gewone kaart of over het hele scherm. Hij volgt elke `media_player`, of de Hub.
Werkt de knop niet? Voeg in HACS de aangepaste repository `https://github.com/CodeAura/FeestDisplay-card` toe, type
**Dashboard**. Zie [Home Assistant](docs/home-assistant/README.md).

## 🆕 Wat is er nieuw

| Versie | Wat er veranderde |
|---|---|
| **5.0.0** | **SpotiParty heet nu FeestDisplay**, met een nieuw logo en een eigen site. **DJ Mode:** de schermen volgen VirtualDJ, en de Hub vraagt voor het feest waar de muziek vandaan komt. De DJ krijgt een eigen **DJ-pagina** met verzoeken, stemmen, berichten en de toonsoort van elk nummer. |
| [4.6.0](../../releases/tag/v4.6.0) | De Hub stuurt **events naar Home Assistant** (een nieuw nummer, een melding, de Party Break, bingo, de winnaar) voor je eigen automatiseringen. |
| [4.5.2](../../releases/tag/v4.5.2) | Als host stuur je zelf een bericht naar de schermen, zonder goedkeuring. |
| [4.5.0](../../releases/tag/v4.5.0) | De grote pauze heet nu **Party Break** en begint nooit vanzelf: jij start hem. |

Alle eerdere versies staan bij [Releases](../../releases).

## 🔒 Privacy

Geen account, geen cloud, geen tracking: de Hub draait in je eigen netwerk en je gegevens blijven thuis. Alleen wat
nodig is gaat naar buiten, zoals de artiest en titel om een songtekst of hoes op te zoeken. Precies wat waarheen gaat,
staat in [Privacy](docs/hulp/privacy.md).

## 🧑‍💻 Voor ontwikkelaars

| Map | Wat erin zit |
|---|---|
| `hub/` | De Hub: server, dashboard, gastenpagina, DJ-pagina, Spotify, VirtualDJ en de feestspellen |
| `web/` | Het feestscherm (HTML/JS) |
| `desktop/` | De desktop-app, de auto-updater en de installers |
| `android/` | De Android TV-app (een WebView met het scherm van de Hub) |
| `pi/`, `linux/`, `server/` | Installatiescripts voor Raspberry Pi, Linux-schermen en servers |
| `tools/` | De Home Assistant-kaart bouwen, een demo-Hub en tests |
| `docs/` | De [handleiding](https://spotiparty.gitbook.io/spotiparty/), gesynchroniseerd met GitBook |

Een release maak je door een tag als `v5.0.0` te pushen. Zie [Een release maken](docs/ontwikkelaars/release-maken.md)
en [Projectstructuur](docs/ontwikkelaars/projectstructuur.md).

Wat nu nog `SpotiParty` heet in de code (mappen, de Docker-container, `window.SpotiPartyTV`, de bundle-ID op de Mac),
heet zo met opzet: daarmee blijven installaties en automatiseringen van vóór 5.0 werken.

## Herkomst en licentie

FeestDisplay begon als add-on voor de [CleanYourTV](https://github.com/Gathin23/cleanyourtv)-launcher; de pakketnamen
(`io.github.cleanyourtv.*`) zijn daarom hetzelfde gebleven.

FeestDisplay heeft niets te maken met Spotify AB of VirtualDJ. De merknamen zijn van hun eigenaars.

Vragen? Mail naar [info@feestdisplay.nl](mailto:info@feestdisplay.nl).

© 2026 CodeAura. Alle rechten voorbehouden; zie de [licentievoorwaarden](LICENSE).
