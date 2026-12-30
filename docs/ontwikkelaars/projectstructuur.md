---
description: Welke map wat doet.
icon: folder-tree
---

# Projectstructuur

```
FeestDisplay/
├── android/
│   ├── feestdisplay/   FeestDisplay voor Android TV: een WebView met http://<hub>:8770/scherm/
│   └── lyrics/       Oude Lyrics-add-on (niet meer nodig)
├── web/              Het feestscherm: PC, Raspberry Pi, Home Assistant en (via de Hub) Android TV
│   ├── index.html
│   ├── party.js      Spotify, Home Assistant, lrclib en de weergave
│   ├── hub.js        Alles van de Hub: Spotify-nummer, Jam, meldingen, pauze, wifi, feestspellen
│   ├── feestdisplay-card.js  De Home Assistant-kaart (ook volledig scherm)
│   ├── glas.js       Het uiterlijk van de schermen sinds 6.0: achtergrond, eiland, nummerwissel, spellen, decoraties en de overgang van het oude naar het nieuwe scherm
│   ├── qr.js         QR-codes zonder bibliotheek, qrmooi.js tekent ze ronder en in de kleur van de hoes
│   ├── thema.js      De thema's en het rad, voor de schermen en de gastenpagina
│   ├── symbols.js    De witte symbolen van de schermen en de gastenpagina
│   ├── splash.js     De opstartanimatie van de schermen en het dashboard
│   ├── icons.js      Iconen (Lucide, ISC-licentie), ook voor het dashboard en de gastenpagina
│   ├── gsap.min.js   GSAP en Flip.min.js: animaties op het scherm en de gastenpagina
│   ├── decor.js      Decoratie (kerst, oud & nieuw, Koningsdag, ...) op het scherm en de gastenpagina (keuze in het dashboard)
│   ├── flames.js     de vlammen van de haard: 9 seconden nagerekend vuur als video (gemaakt met tools/vuur.py)
│   ├── haard.js      Het haardvuur met kerst: vlammen, kerstsokken en houtblokken
│   ├── reveal.js     "Dit kun jij op het feest": één keer na het opstartscherm, met alles wat gasten kunnen doen groot in beeld; van 19 december t/m 2 januari met de tijdelijke spellen als klapper (testen: ?reveal=1&tijdelijk=1); op 24, 25 en 26 december komt daarvóór bij elke start de kerstman langs met een kerstwens (testen: ?kerst=1)
│   ├── fireworks.js  opnames van echt vuurwerk (voor oud & nieuw), met hun bronnen; sound.js knipt ze in pijlen, knallen en geknetter
│   ├── serve.py      Kleine server op 127.0.0.1:8769
│   └── start.cmd     Dubbelklik-starter voor Windows
├── hub/              De FeestDisplay Hub: admin-dashboard op :8770
│   ├── feestdisplay_hub.py   Server, UDP-discovery op :8771
│   ├── dashboard.html      Het admin-dashboard
│   ├── guest.html          De gastenpagina /gast (Jam, Skip, quiz)
│   ├── dj.html             De DJ-pagina /dj: verzoeken, stemmen en berichten, met toonsoort
│   ├── sp_spotify.py       Het Spotify-account van de Hub (login, wat speelt, bediening)
│   ├── sp_party.py         Skip-stemmen, de quiz en de andere spellen
│   ├── sp_dj.py            DJ Mode: VirtualDJ en het opzoeken van hoezen
│   ├── sp_juice.py         juicewrld.io als bron: wat er op een Windows-pc speelt, en het doorsturen
│   ├── sp_key.py           Toonsoort en tempo: de collectie van de DJ, anders Deezer en ReccoBeats
│   └── sp_lights.py        De feestverlichting via Home Assistant
├── linux/            Een scherm op Linux (Fedora, SteamOS): install.sh en screen.sh, zonder sudo
├── pi/               Raspberry Pi: install.sh en kiosk.sh
├── server/           De Hub op een Linux-server: install.sh (systemd), Dockerfile, docker-compose.yml
├── desktop/
│   ├── feestdisplay_app.py   De desktop-app (scherm + Hub + venster)
│   ├── sp_update.py        Auto-updater: nieuwste GitHub-release (Windows en Mac)
│   ├── sp_version.py       Versie van deze build
│   ├── build-windows.ps1   Bouwt de .exe en de installer
│   ├── build-macos.sh      Bouwt de .app en de .dmg
│   ├── installer.iss       Inno Setup-script voor de Windows-installer
│   └── icon.ico / icon.png
├── dist/feestdisplay-card.js   De Home Assistant-kaart in één bestand (tools/build_ha.py)
├── tools/build_ha.py  Bouwt de kaart
├── tools/demo_hub.py  Een Hub met verzonnen muziek en gasten, voor screenshots
├── tools/demo_screenshots.py  Maakt alle screenshots opnieuw (met Playwright)
├── docs/             Deze documentatie (Git Sync met GitBook)
├── brand/            Alleen de app-iconen en de README-banner (de logo-bestanden zelf staan privé)
└── .github/workflows/  desktop.yml (desktop-apps) en android.yml (tv-apps)
```

## Hoe de onderdelen samenwerken

```mermaid
flowchart TB
    subgraph TV[Android TV]
        PL[PartyListener<br/>MediaSession] --> TB[TvBridge<br/>window.SpotiPartyTV]
        TB --> WV[MainActivity<br/>WebView]
        HF[HubFinder] --> WV
    end
    HF -->|UDP :8771| HUB[FeestDisplay Hub]
    WV -->|http :8770/scherm/| HUB
    PJ -->|http :8770| HUB
    subgraph WEB[Web: PC, Pi en Home Assistant]
        PJ[party.js + hub.js] --> HAWS[Home Assistant<br/>websocket]
    end
    HUB --> SPAPI[Spotify Web API]
    G[Gasten /gast] --> HUB
    PJ --> LR[(lrclib.net)]
    WV --> LR
```

## Ontwerpkeuzes

* **Geen bibliotheken.** De APK's bevatten geen enkele dependency en de webversie heeft geen build-stap. Dat houdt het klein en controleerbaar.
* **Eén scherm voor alles.** Het feestscherm is `web/`. De Hub serveert het op `/scherm/`, en de Android TV-app is een WebView die het daar laadt. Een update van de Hub is daarmee ook een update van elke tv. De app geeft de pagina `window.SpotiPartyTV` (`TvBridge`): wat er op de tv zelf speelt en de mediaknoppen.
* **Debug-sleutel.** De Android-app wordt nooit gepubliceerd en wordt daarom met de debug-sleutel ondertekend.
* **Spotify alleen in de Hub.** Sinds 2.5.0 logt alleen de Hub in bij Spotify (Redirect URI `http://127.0.0.1:8770/spotify/callback`). De schermen vragen de Hub wat er speelt; zo is er één login en één Client ID voor alles.
* **Vaste poorten.** Scherm op 8769, Hub op 8770, Hub-discovery via UDP op 8771.
* **Alleen loopback.** De PC-server luistert alleen op `127.0.0.1`. Alleen de Hub (`:8770`) luistert op het netwerk, en alles wat iets verandert vraagt de PIN.
* **Schermen vragen, de Hub antwoordt.** Elk scherm vraagt elke 2 seconden `GET /api/screen`; de Hub hoeft nooit een scherm te bereiken. Zo werkt het ook voor browsers en achter firewalls op de tv.
