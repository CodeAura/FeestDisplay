---
description: Een nieuwe versie uitbrengen, met de Windows-setup voor de auto-updater en de kaart voor HACS.
icon: tag
---

# Een release maken

Een release op GitHub is voor drie dingen tegelijk de bron:

| Wie                         | Zoekt in de nieuwste release naar          |
| --------------------------- | ------------------------------------------ |
| Mensen die downloaden       | `FeestDisplay-Setup-<versie>.exe`            |
| De **auto-updater** (Windows, vanaf 3.2.1) | `FeestDisplay-Setup-<versie>.exe`, met precies die naam |
| De **auto-updater** (Mac, vanaf 2.7.1) | `FeestDisplay-macos-apple-silicon.dmg` en `FeestDisplay-macos-intel.dmg`, met precies die naam |
| De **auto-updater** (Linux)  | `FeestDisplay-linux-x86_64.AppImage`, met precies die naam |
| **HACS** (Home Assistant)   | `feestdisplay-card.js`, door de workflow in een eigen release van `CodeAura/FeestDisplay-card` gezet (HACS downloadt alle bijlagen van een release, en met de apps is dat meer dan zijn limiet van 100 MB). Daarvoor staat in de secret `CARD_REPO_TOKEN` een token met schrijfrechten op alleen die repository; zonder die secret slaat de workflow deze stap over. |

Tot en met 4.6.0 heette de app SpotiParty. De updaters van die versies zoeken bestanden met de oude naam. Daarom zet de workflow elk bestand er twee keer bij: `FeestDisplay-*` en `SpotiParty-*` (en `spotiparty-card.js` en `spotiparty-hub.tar.gz`). De repository heette toen ook `CodeAura/SpotiParty`. Sinds die `CodeAura/FeestDisplay` heet (na 5.0.0), accepteert de updater van 4.6 en ouder de downloads niet meer: hij wil alleen links onder de oude naam.

### De brugrepo `CodeAura/SpotiParty`

Daarom staat er onder de oude naam een **brugrepo**: een kopie van deze repository (de code en de tags), met dezelfde releases. Via die brug werken 4.6-apps zichzelf bij naar 5.0.2 of nieuwer, en vragen daarna alleen nog `CodeAura/FeestDisplay`. Servers, Docker en Proxmox met het oude git-adres halen hun update ook uit de brug; vanaf 5.0.2 zetten ze hun git-adres zelf om naar `CodeAura/FeestDisplay`. **HACS niet:** HACS houdt een repository bij op zijn GitHub-nummer, en de brug heeft een ander nummer. Wie de kaart als SpotiParty via HACS had, installeert hem één keer opnieuw als `CodeAura/FeestDisplay` (stappen in _Home Assistant → Extra's_).

Zolang de brug bestaat, zet je **elke release ook in de brug**:

```bash
git push https://github.com/CodeAura/SpotiParty.git main --tags
gh release download v5.0.2 --repo CodeAura/FeestDisplay --dir /tmp/release-v5.0.2
gh release create v5.0.2 --repo CodeAura/SpotiParty --title "FeestDisplay 5.0.2" \
  --notes "Verhuisd naar https://github.com/CodeAura/FeestDisplay" /tmp/release-v5.0.2/*
```

Doordat de naam `SpotiParty` weer een echte repository is, stuurt GitHub die naam niet meer door naar FeestDisplay. Verwijder de brug dus pas als niemand hem meer gebruikt (kijk naar de downloadtellers), en archiveer hem liever dan hem te verwijderen.

## Stap voor stap

{% stepper %}
{% step %}
### Kies het versienummer

Altijd drie getallen, zoals `2.7.1`. De auto-updater vergelijkt het met de versie in de app (`desktop/sp_version.py`) en installeert alleen een **hogere** versie.
{% endstep %}

{% step %}
### Schrijf wat er nieuw is

Zet het nieuwe versienummer, een titel en de punten in `hub/whats_new.json`. Het Hub-dashboard toont dat één keer na de update ("Wat is er nieuw"), behalve bij wie het heeft uitgezet of het dashboard voor het eerst gebruikt.

* `title` en `lead`: de kop en één zin eronder.
* `releases`: de nieuwste bovenaan, elk met `version` (zoals `5.14`) en `items`. Het dashboard toont wat er nieuw is sinds de versie die iemand het laatst zag; de rest staat onder "Eerdere versies". Elk punt is `[icoon, titel, tekst, pagina]`, met een icoon uit `web/icons.js`. De pagina mag weg; met een pagina wordt de tegel een knop erheen.
* `todo` (mag weg): wat de host zelf moet doen, met `version` en `items`. Wie van een oudere versie komt, ziet het met een groen streepje.
* `link` (mag weg): een knop naar een pagina van het dashboard, zoals `{"label": "Naar Spellen", "page": "spellen"}`.
{% endstep %}

{% step %}
### Bouw de Windows-setup

Op een Windows-pc of -VM:

```powershell
powershell -ExecutionPolicy Bypass -File desktop\build-windows.ps1 -Version 2.7.1
```

Het script schrijft het versienummer in `desktop/sp_version.py`, bouwt `FeestDisplay.exe`, test of de pagina en de Hub antwoorden en maakt `desktop\dist\FeestDisplay-Setup-2.7.1.exe`. Commit de gewijzigde `sp_version.py`. Zie [Desktop-app zelf bouwen](desktop-app-bouwen.md).
{% endstep %}

{% step %}
### Bouw de Mac-app

Op een Mac met Apple silicon, **nadat** `desktop/sp_version.py` het nieuwe nummer heeft:

```bash
./desktop/build-macos.sh
```

Resultaat: `desktop/dist/FeestDisplay-macos-apple-silicon.dmg`. Het script zet het versienummer in de app; de Mac-updater installeert de `.dmg` alleen als dat nummer **precies** gelijk is aan de tag. Op een Intel-Mac maak je zo `FeestDisplay-macos-intel.dmg`.
{% endstep %}

{% step %}
### Bouw de Home Assistant-kaart

Na een wijziging in `web/`:

```bash
python tools/build_ha.py
```

Dat maakt `dist/feestdisplay-card.js`, met het hele scherm erin. Commit die ook.
{% endstep %}

{% step %}
### Maak de release

Maak op GitHub een release met tag `v2.7.1` en zet de bestanden erbij als bijlage: `FeestDisplay-Setup-2.7.1.exe`, `FeestDisplay-macos-apple-silicon.dmg` en `feestdisplay-card.js`. Schrijf de releasenotes in het Nederlands, zoals de eerdere releases.
{% endstep %}
{% endstepper %}

{% hint style="warning" %}
* Mist `feestdisplay-card.js`, dan meldt HACS _"The installed content has no feestdisplay-card.js"_.
* Heet de setup anders dan `FeestDisplay-Setup-<versie>.exe`, of is de versie niet hoger, dan ziet de auto-updater hem niet.
* Heet de `.dmg` anders, of klopt het versienummer in de Mac-app niet met de tag, dan laat de Mac-updater hem staan.
{% endhint %}

## Bouwen met GitHub Actions

De workflow `.github/workflows/desktop.yml` (**Desktop apps**) kan ook bouwen:

| Job                     | Draait op        | Maakt                                                                                     |
| ----------------------- | ---------------- | ----------------------------------------------------------------------------------------- |
| `windows`               | `windows-latest` | `FeestDisplay.exe` en `FeestDisplay-Setup-<versie>.exe`, plus een rooktest voor de pagina en de Hub |
| `macos` (apple-silicon) | `macos-latest`   | `FeestDisplay-macos-apple-silicon.dmg`                                                      |
| `macos` (intel)         | `macos-15-intel` | `FeestDisplay-macos-intel.dmg`                                                              |
| `release`               | `ubuntu-latest`  | Zet alle bestanden bij de release (alleen bij een tag)                                    |

Een testbuild start je met **Actions → Desktop apps → Run workflow**; de bestanden staan dan onder **Artifacts**. Een tag die met `v` begint start de hele workflow:

```bash
git tag v2.7.1
git push origin v2.7.1
```

{% hint style="info" %}
De workflow schrijft het versienummer **niet** in `desktop/sp_version.py`. Werk dat bestand dus bij vóór je de tag pusht, anders denkt de app dat hij een oudere versie is en blijft hij updates aanbieden. De workflow zet ook de Linux-AppImage en `dist/feestdisplay-card.js` bij de release; bouw de kaart dus vóór de tag opnieuw (`python tools/build_ha.py`).
{% endhint %}

```mermaid
flowchart LR
    V[sp_version.py en<br/>dist/feestdisplay-card.js bijwerken] --> T[Tag v2.7.1]
    T --> W[Windows-setup]
    T --> M[macOS .dmg]
    W --> R[GitHub Release]
    M --> R
    C[feestdisplay-card.js] --> R
    R --> U[Auto-updater<br/>Windows- en Mac-apps]
    R --> H[HACS]
```

## Een bericht op afstand

Kan de updater iets niet zelf (een nieuwe naam, een nieuwe handtekening, een ander installatieformaat), zet dan een bericht in `notice.json` in de root van de repository, op `main`. De apps (vanaf 5.0.1) lezen het om de 6 uur en tonen het in het venster van FeestDisplay; de Hub toont het in het dashboard.

```json
{"notices": [{"id": "opnieuw-6.0", "below": "6.0.0", "for": ["app", "hub"],
  "text": "Download de nieuwe versie en installeer hem één keer opnieuw.",
  "button": "Downloaden", "url": "https://github.com/CodeAura/FeestDisplay/releases/latest"}]}
```

* **below:** alleen versies lager dan deze zien het. Zonder `below` ziet iedereen het.
* **for:** `app` (het venster), `hub` (het dashboard), of allebei.
* **id:** wie het bericht verbergt, ziet het niet meer; een nieuw `id` komt weer tevoorschijn.
* **url:** alleen links naar `github.com/CodeAura/`, `feestdisplay.nl` en de handleiding werken; andere links vallen weg.

Haal het bericht weg (`"notices": []`) als het niet meer nodig is. Test eerst met `python3 tools/test_notice.py`.

De Android TV-app zit niet in de release: die bouwt iedereen zelf. Het scherm op de tv komt van de Hub, dus een nieuwe release van de Hub is meteen een update van elke tv. De workflow **Android TV apps** bouwt ze wel als controle; de APK's staan dan onder **Artifacts**. Zie [Stap 2: De apps bouwen](../android-tv/stap-2-bouwen.md).

## De Hub-app voor Android

De app in `android/hub` hoort wel bij elke release, als `FeestDisplay-Hub.apk`. Elke versie moet met dezelfde sleutel ondertekend zijn, anders weigert Android de update. Die sleutel staat alleen op de Mac van de maker (`~/.spotiparty`), dus de APK bouw je daar, na het verhogen van `desktop/sp_version.py`:

```bash
tools/release_hub_app.sh
```

Dat bouwt de app en controleert de versie en de sleutel. Staat de release online, zet de app er dan bij:

```bash
tools/release_hub_app.sh publish
```

Doe dit bij elke release, ook als er in de app niets veranderde. De workflow controleert alleen of de app bouwt.
