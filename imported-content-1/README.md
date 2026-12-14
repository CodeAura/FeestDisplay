# README

## 🎉 FeestDisplay

**Het nummer dat speelt, groot in beeld: met meelopende songtekst en een QR-code waarmee je vrienden meedoen met je Spotify Jam.**

### [Website FeestDisplay](https://feestdisplay.nl)

Voor je **Android TV**, je **PC** en je **Home Assistant**-dashboard.

***

### Inhoud

* [Wat het doet](./#-wat-het-doet)
* [Welke versie kies ik?](./#-welke-versie-kies-ik)
* [Voorbereiding: je eigen Spotify-app](./#-voorbereiding-je-eigen-spotify-app)
* [Installeren op de tv](./#-installeren-op-de-tv)
* [Webapp op de PC](./#-webapp-op-de-pc)
* [Home Assistant](./#-home-assistant)
* [Een Spotify Jam starten](./#-een-spotify-jam-starten)
* [Opties en sneltoetsen](./#%EF%B8%8F-opties-en-sneltoetsen)
* [Problemen oplossen](./#-problemen-oplossen)
* [Privacy](./#-privacy)

***

### ✨ Wat het doet

|                      |                                                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Wat er speelt** | De hoes, titel, artiest en voortgang. De hoes ligt wazig over de hele achtergrond en de balk krijgt de kleur van de hoes. Staat de muziek op pauze, dan wordt het nummer gedimd. Is je Spotify gekoppeld, dan zie je ook **Hierna: …** uit de wachtrij. |
| **2. Songtekst**     | De regel die gezongen wordt staat groot in het midden en loopt in de maat mee. De teksten komen van [lrclib.net](https://lrclib.net/): gratis en zonder account.                                                                                        |
| **3. Jam-QR**        | Vrienden scannen de code met hun camera en zetten hun eigen nummers in de wachtrij. Afspelen, overslaan of het volume veranderen kunnen ze niet.                                                                                                        |

FeestDisplay **leest** alleen van Spotify: wat er speelt en wat erna komt. Hij bedient nooit iets.

***

### 🧭 Welke versie kies ik?

|                        | 📺 Android TV                      | 💻 PC                                          | 🏠 Home Assistant                                           |
| ---------------------- | ---------------------------------- | ---------------------------------------------- | ----------------------------------------------------------- |
| **Toont**              | Wat er op de tv speelt             | Wat je Spotify-account speelt, op elk apparaat | Elke `media_player`: Spotify, Sonos, Cast, Music Assistant… |
| **Nodig**              | ADB en een PC om te bouwen         | De app (`.exe` of `.dmg`), of Python 3         | Home Assistant                                              |
| **Spotify-app nodig?** | Alleen voor **Hierna: …**          | Ja                                             | Alleen voor **Hierna: …**, en alleen via HTTPS              |
| **Jam-link instellen** | Met je telefoon (QR-code op de tv) | ⚙ in de app                                    | ⚙ in de kaart                                               |
| **Tijd**               | ± 20 min                           | ± 5 min                                        | ± 5 min                                                     |

***

### 🔑 Voorbereiding: je eigen Spotify-app

Je hebt een eigen Spotify-app nodig voor de **PC-versie** en, als je dat wilt, voor de regel **Hierna: …** op de tv. Het maken duurt twee minuten en is gratis. Spotify vraagt dit om te weten welke app je login gebruikt.

1. Ga naar [**developer.spotify.com/dashboard**](https://developer.spotify.com/dashboard), log in met je eigen Spotify-account en kies **Create app**.
2. Vul een naam en een omschrijving in, wat je maar wilt.
3.  Zet bij **Redirect URIs** precies het adres voor jouw versie. Wil je beide versies gebruiken, dan voeg je ze allebei toe.

    | Versie                   | Redirect URI                                                                                           |
    | ------------------------ | ------------------------------------------------------------------------------------------------------ |
    | PC                       | `http://127.0.0.1:8769/index.html`                                                                     |
    | Android TV               | `http://127.0.0.1:8768/callback`                                                                       |
    | Home Assistant via HTTPS | het adres dat de ⚙ van FeestDisplay toont, bijv. `https://xxxx.ui.nabu.casa/local/feestdisplay/index.html` |
4. Vink **Web API** aan en kies **Save**.
5. Open de app in het dashboard en kopieer de **Client ID**: 32 tekens met cijfers en de letters a tot en met f.

> \[!NOTE] Een nieuwe Spotify-app staat in _Development mode_. Daarin werkt hij alleen voor accounts die onder **User Management** staan. Jouw eigen account staat daar al op. Wil iemand anders inloggen, dan zet je die persoon daar ook bij.

***

### 📺 Installeren op de tv

Dit werkt op Android TV en Google TV met Android 8 of nieuwer, zoals Chromecast met Google TV, Sony, Philips, TCL, Hisense en NVIDIA Shield. Je installeert twee apps: **FeestDisplay** zelf en **Lyrics**, een hulpje zonder eigen scherm dat de songteksten opzoekt.

#### Stap 1: Debuggen aanzetten op de tv

1. Ga naar **Instellingen → Systeem → Over** en klik **7 keer** op **Android TV OS-build**. Je ziet daarna _"Je bent nu ontwikkelaar"_.
2. Zet in **Instellingen → Systeem → Ontwikkelaarsopties** de optie **USB-foutopsporing** aan, of **Netwerkfoutopsporing** als je tv die heeft.
3. Noteer het IP-adres van de tv. Dat vind je onder **Instellingen → Netwerk en internet → je wifi-netwerk**.

#### Stap 2: De apps bouwen op je PC

Je hebt **JDK 17** en de **Android SDK** (platform 34) nodig. Installeer je [Android Studio](https://developer.android.com/studio), dan krijg je beide.

```bash
git clone https://github.com/CodeAura/SpotiParty.git FeestDisplay
cd FeestDisplay/android/party-mode
./gradlew assembleRelease
cd ../lyrics
./gradlew assembleRelease
cd ../..
```

Op Windows schrijf je `gradlew.bat assembleRelease` in plaats van `./gradlew assembleRelease`.

> \[!IMPORTANT] Bouw beide apps op **dezelfde PC**. Ze moeten met dezelfde sleutel ondertekend zijn, anders krijgt FeestDisplay geen songteksten van de Lyrics-app.

#### Stap 3: Installeren

```bash
adb connect 192.168.1.50
```

Vervang `192.168.1.50` door het IP-adres van je tv. Op de tv verschijnt **"USB-foutopsporing toestaan?"**: kies **Toestaan**. Installeer daarna beide apps:

```bash
adb install -r android/party-mode/app/build/outputs/apk/release/app-release.apk
```

```bash
adb install -r android/lyrics/app/build/outputs/apk/release/app-release.apk
```

#### Stap 4: Toegang geven

FeestDisplay moet kunnen zien wat er speelt. Dat heet in Android **Meldingstoegang**. FeestDisplay leest daarbij geen enkele melding.

**Via de instellingen van de tv:** ga naar **Instellingen → Apps → Speciale app-toegang**.

| Instelling                                  |             | Waarvoor                                                |
| ------------------------------------------- | ----------- | ------------------------------------------------------- |
| **Meldingstoegang** → FeestDisplay            | ✅ verplicht | Zien welk nummer er speelt                              |
| **Weergeven vóór andere apps** → FeestDisplay | ⭕ optioneel | FeestDisplay opent vanzelf zodra Spotify begint te spelen |

**Of via ADB:** sommige tv's verstoppen deze schermen. Het eerste commando geeft Meldingstoegang:

```bash
adb shell cmd notification allow_listener io.github.cleanyourtv.partymode/io.github.cleanyourtv.partymode.PartyListener
```

Het tweede commando is optioneel en laat FeestDisplay vanzelf openen:

```bash
adb shell appops set io.github.cleanyourtv.partymode SYSTEM_ALERT_WINDOW allow
```

> \[!TIP] Ben je klaar, zet **USB-/Netwerkfoutopsporing** dan weer uit in de Ontwikkelaarsopties. Zolang dat aan staat, kan elk apparaat in je netwerk vragen om de tv te bedienen.

#### Stap 5: Openen en de Jam koppelen

1. Open **FeestDisplay** op de tv en zet muziek aan in Spotify.
2. Rechtsonder staat de code **Jam instellen**. Scan die met je telefoon. Je telefoon moet op hetzelfde wifi-netwerk zitten.
3. Op de pagina die opent plak je je Jam-link (zie [Een Spotify Jam starten](./#-een-spotify-jam-starten)) en tik je op **Op de tv zetten**.
4. Op dezelfde telefoonpagina kun je ook:
   * **Spotify koppelen** voor de regel **Hierna: …**. Gebruik de Client ID uit de [voorbereiding](./#-voorbereiding-je-eigen-spotify-app). Na het inloggen probeert je telefoon `127.0.0.1` te openen en lukt dat niet. Dat hoort zo: kopieer het hele adres uit de adresbalk en plak het op de pagina.
   * **Vanzelf openen** aan of uit zetten.

Met **Menu** op de afstandsbediening haal je de instelcode later terug. **↻ Nieuwe Jam** (twee keer OK) haalt een oude Jam-code weg.

***

### 💻 Webapp op de PC

#### Starten met de app (aanbevolen)

Download de app bij de nieuwste [**Release**](/broken/pages/82d7413e2420f8a1b91286c714069f8ed5eb51e7):

| Systeem                                   | Bestand                              | Installeren                                                                                                                                                                                    |
| ----------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Windows 10/11**                         | `FeestDisplay-Setup-1.0.0.exe`         | Dubbelklik en volg de stappen. FeestDisplay komt in het Startmenu en, als je dat aanvinkt, op je bureaublad. Er zijn geen beheerdersrechten nodig. Verwijderen gaat via **Instellingen → Apps**. |
| **Windows, zonder installatie**           | `FeestDisplay.exe`                     | Dubbelklik het bestand. Handig op een USB-stick.                                                                                                                                               |
| **Mac met Apple silicon** (M1 en nieuwer) | `FeestDisplay-macos-apple-silicon.dmg` | Open de `.dmg` en sleep **FeestDisplay** naar **Apps**.                                                                                                                                          |
| **Mac met Intel**                         | `FeestDisplay-macos-intel.dmg`         | Idem.                                                                                                                                                                                          |

FeestDisplay opent in een eigen venster, zonder tabbladen. Er verschijnt ook een klein venster met **Scherm openen** en **Stoppen**. Sluit je dat kleine venster, dan stopt FeestDisplay.

> \[!WARNING] De apps zijn niet bij Microsoft of Apple geregistreerd. Daarom waarschuwt je computer bij de **eerste** start:
>
> * **Windows:** _"Windows heeft uw pc beschermd"_. Klik **Meer informatie** en dan **Toch uitvoeren**.
> * **Mac:** _"FeestDisplay kan niet worden geopend"_. Klik **Gereed** en ga naar **Systeeminstellingen → Privacy en beveiliging**. Klik onderaan bij FeestDisplay op **Open toch**.

Daarna start de app gewoon met een dubbelklik.

#### Of starten met Python

Heb je [Python 3](https://www.python.org/downloads/)? Op Windows dubbelklik je `web/start.cmd`. Of start hem in een terminal:

```bash
python web/serve.py
```

Bij beide manieren draait FeestDisplay op `http://127.0.0.1:8769/index.html`. Dat luistert alleen op je eigen PC; niemand anders in het netwerk kan erbij.

#### Instellen

De eerste keer opent het instellingenscherm vanzelf. Later open je het met **S**, of met de ⚙ die verschijnt zodra je de muis beweegt.

| #     | Wat je doet                                                                                                            |
| ----- | ---------------------------------------------------------------------------------------------------------------------- |
| **1** | Dit adres zet je als **Redirect URI** in je Spotify-app (zie [voorbereiding](./#-voorbereiding-je-eigen-spotify-app)). |
| **2** | Plak de **Client ID** van je Spotify-app.                                                                              |
| **3** | Klik **Inloggen bij Spotify**. Er opent een venster: log in en kies **Akkoord**. Het venster sluit vanzelf.            |
| **4** | Plak de **Jam-link** (zie [Een Spotify Jam starten](./#-een-spotify-jam-starten)).                                     |
| **5** | Klik **Op het scherm zetten**. De QR-code staat nu rechtsonder.                                                        |

Druk op **F** voor volledig scherm. De muisaanwijzer verdwijnt vanzelf na 2,5 seconde. Sluit je de app op een tweede scherm of beamer aan, dan heb je zo een feestscherm.

***

### 🏠 Home Assistant

FeestDisplay past als kaart in elk dashboard en volgt elke `media_player`, dus niet alleen Spotify.

#### Stap 1: Bestanden kopiëren

Kopieer de inhoud van de map **`web/`** naar **`/config/www/feestdisplay/`** in Home Assistant. Dat kan met de add-on **Samba share**, **File editor** of **Studio Code Server**. Bestond de map `www` nog niet? Herstart Home Assistant dan één keer.

#### Stap 2: Kaart toevoegen

Open je dashboard en kies **✏️ Dashboard bewerken → + Kaart toevoegen → Webpagina**.

#### Stap 3: Adres invullen

Vul bij de kaart als URL in:

```
/local/feestdisplay/index.html?source=ha&entity=media_player.woonkamer
```

Vervang `media_player.woonkamer` door je eigen speler. Laat je `&entity=…` weg, dan volgt FeestDisplay vanzelf de speler die op dat moment speelt.

Of plak dit in de **code-editor** van de kaart:

```yaml
type: iframe
url: /local/feestdisplay/index.html?source=ha&entity=media_player.woonkamer
aspect_ratio: 16:9
```

|   | <p><strong>Werkt meteen, zonder token.</strong> De kaart wordt door je eigen Home Assistant geserveerd en leest de standen van je dashboard.</p><p><strong>Smalle kaart?</strong> Dan zet FeestDisplay alles onder elkaar, zoals links.</p><p><strong>Wandtablet of tv-browser?</strong> Maak een heel dashboard van het type <strong>Webpagina</strong> met hetzelfde adres en <code>&#x26;kiosk=1</code> erachter.</p><p><strong>Jam-link?</strong> Klik in de kaart en druk op <strong>S</strong>, of beweeg de muis en klik op ⚙.</p> |
| - | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |

#### Optioneel

* **Hierna: … in Home Assistant.** Spotify accepteert alleen `https://`-adressen om na het inloggen naar terug te gaan, plus `http://127.0.0.1`. Open je Home Assistant via HTTPS, bijvoorbeeld met Nabu Casa of een eigen certificaat? Zet dan het adres dat de ⚙ toont als Redirect URI in je Spotify-app.
* **Vanaf een andere computer.** Open FeestDisplay op die PC en kies in de ⚙ **Home Assistant media player**. Vul het adres van Home Assistant in en een **Long-lived access token**: je profiel → **Beveiliging** → onderaan **Token aanmaken**.

***

### 🎶 Een Spotify Jam starten

Met een Jam zetten je vrienden nummers in jouw wachtrij, vanaf hun eigen telefoon.

1. Open Spotify op je telefoon en zet muziek aan op je tv, PC of speaker.
2. Tik op het **apparaat-icoon** of de **drie puntjes** en kies **Start een Jam**.
3. Zet in de **Jam-instellingen** de optie **Gasten mogen afspelen bedienen** uit. Dan kunnen vrienden alleen nummers toevoegen: niet overslaan, pauzeren of het volume veranderen.
4. Tik op **Uitnodigen → Link kopiëren** en plak de link in FeestDisplay.

Stopt de Jam, dan werkt de oude link niet meer. Start dan een nieuwe Jam en plak de nieuwe link.

***

### ⌨️ Opties en sneltoetsen

| Toets (PC / HA) | Wat het doet                   |
| --------------- | ------------------------------ |
| **S** of **M**  | Instellingen openen of sluiten |
| **F**           | Volledig scherm                |
| **Esc**         | Instellingen sluiten           |

| Toevoeging aan de URL            | Wat het doet                                    |
| -------------------------------- | ----------------------------------------------- |
| `?source=ha` / `?source=spotify` | De bron kiezen zonder de instellingen te openen |
| `&entity=media_player.x`         | De Home Assistant-speler die FeestDisplay volgt   |
| `&kiosk=1`                       | Geen knoppen in beeld (**S** werkt nog wel)     |
| `&jam=0`                         | De Jam-QR-code niet tonen                       |

***

### 🛠 Problemen oplossen

| Probleem                                                | Oplossing                                                                                                           |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Tv:** _"FeestDisplay mag nog niet zien wat er speelt"_  | Zet **Meldingstoegang** aan (stap 4 van de tv-installatie).                                                         |
| **Tv:** geen songtekst, _"Installeer de Lyrics-add-on"_ | Installeer de Lyrics-app, gebouwd op dezelfde PC als FeestDisplay.                                                    |
| _"Geen songtekst voor dit nummer"_                      | lrclib.net heeft dit nummer niet. Bij heel nieuwe of onbekende nummers komt dat voor.                               |
| Spotify: _"INVALID\_CLIENT: Invalid redirect URI"_      | De Redirect URI in je Spotify-app wijkt een teken af. Kopieer hem precies uit de ⚙.                                 |
| Spotify: _"geen toegang"_ of _"forbidden"_              | Zet het account onder **User Management** van je Spotify-app.                                                       |
| **Hierna: …** blijft leeg                               | De wachtrij is leeg, of een ander account speelt dan het account dat je gekoppeld hebt.                             |
| **HA:** de kaart blijft _"Zet muziek aan"_              | Geen speler met een titel speelt. Kies een vaste speler met `&entity=`.                                             |
| **HA:** _"token nodig"_                                 | De pagina draait niet via `/local/` van je eigen Home Assistant. Vul een access token in via de ⚙.                  |
| **PC:** de knop _Inloggen_ is grijs                     | Open de app via `http://127.0.0.1:8769` (de app of `serve.py`), niet als bestand of via een ander `http://`-adres.  |
| **PC:** de app opent niets                              | Draait FeestDisplay al, of gebruikt een ander programma poort 8769? Sluit het andere programma of de oude FeestDisplay. |
| **Tv:** de QR-code voor je telefoon werkt niet          | Je telefoon moet op hetzelfde wifi-netwerk zitten als de tv.                                                        |

***

### 🔒 Privacy

* **Geen eigen server.** Er is geen account, geen statistieken en geen tracking.
* **Je gegevens blijven op je apparaat.** Je Spotify-login, de Jam-link en je instellingen staan alleen op het apparaat zelf: de tv, of de browser van je PC.
* **Spotify:** FeestDisplay vraagt alleen de leesrechten _user-read-playback-state_ en _user-read-currently-playing_.
* **lrclib.net:** krijgt alleen de artiest, de titel, het album en de lengte van het nummer, om de songtekst op te zoeken.
* **De telefoonpagina van de tv:** draait alleen in je eigen netwerk, en alleen zolang FeestDisplay open is.

***

### Herkomst en licentie

FeestDisplay begon als add-on voor de [CleanYourTV](https://github.com/Gathin23/cleanyourtv)-launcher. De pakketnamen (`io.github.cleanyourtv.*`) zijn daarom hetzelfde gebleven. Gebruik je die launcher, dan verschijnt FeestDisplay daar als kaart, en leveren de songteksten ook _Now playing_ in de launcher.

FeestDisplay heeft niets met Spotify AB te maken. Spotify is een handelsmerk van Spotify AB.

Uitgegeven onder de [MIT-licentie](/broken/pages/b82f73f6afc744abb8da81df1e92b8efce116073).
