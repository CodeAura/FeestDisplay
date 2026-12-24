---
description: 'Wat FeestDisplay met je gegevens doet: zo weinig mogelijk.'
icon: lock
---

# Privacy

FeestDisplay is gemaakt om zo min mogelijk te weten.

* **Geen server in de cloud.** Er is geen account, er zijn geen statistieken en er is geen tracking. De [Hub](../hub/hub-dashboard.md) draait thuis, op je eigen pc of Raspberry Pi.
* **Je gegevens blijven thuis.** Je Spotify-koppeling en de Jam-link staan alleen in de Hub (Windows: `%LOCALAPPDATA%\FeestDisplay`, Raspberry Pi: `/var/lib/feestdisplay`). De schermen hebben geen eigen Spotify-login; ze bewaren alleen hun eigen instellingen, zoals het Hub-adres en hun naam.
* **Spotify** krijgt het verzoek om drie rechten: `user-read-playback-state` en `user-read-currently-playing` (wat er speelt en wat erna komt) en `user-modify-playback-state` (afspelen, pauzeren, overslaan en volume). Dat laatste gebruikt de Hub alleen voor de knoppen in het dashboard, de pauze-aftelklok en de 👎 Skip-stemmen. Inloggen gebeurt met PKCE, zonder dat er een geheime sleutel in FeestDisplay staat.
* **Feestspellen:** de namen en scores van _Raad het nummer_ en de Skip-stemmen staan alleen in het geheugen van de Hub, tot je ze wist of de Hub stopt.
* **Foto's van gasten** staan in de map `fotos` bij de instellingen van de Hub, tot jij ze verwijdert in het fotoalbum (`/album`). Een gast ziet alleen zijn eigen foto's. Het hele album ziet alleen wie de PIN heeft, of iedereen op de gastenpagina zolang jij de slideshow aan hebt staan.
* **lrclib.net** krijgt alleen de artiest, de titel, het album en de lengte van het nummer, om de songtekst op te zoeken.
* **DJ Mode:** de Hub leest van VirtualDJ alleen welk nummer speelt. De artiest en titel gaan naar Apple (`itunes.apple.com`) om de hoes, het album en het jaar op te zoeken. Zoekt een gast in DJ Mode een verzoeknummer, dan gaat die zoekopdracht daar ook heen. Voor de toonsoort en het tempo op de DJ-pagina kijkt de Hub eerst in de collectie van de DJ, op de computer zelf. Staat een nummer daar niet in, dan krijgt Deezer (`api.deezer.com`) de artiest en titel, en ReccoBeats (`api.reccobeats.com`) de ISRC-code die Deezer daarbij geeft. Namen van gasten gaan nergens heen.
* **juicewrld.io als bron:** de Hub vraagt Windows welke nummers er op de pc spelen, en gebruikt alleen die van Juice WRLD. Draait de Hub op een ander apparaat, dan stuurt FeestDisplay op de Windows-pc titel, artiest en positie van zo'n nummer over je eigen netwerk naar de Hub, en alleen als die deze bron heeft gekozen. De titel gaat naar juicewrld.io voor de hoes, het jaar en de songtekst; de schermen halen de songtekst daar zelf op.
* **De tv-app** laadt het scherm van je eigen Hub, in je eigen netwerk; de songteksten komen van lrclib.net.
* **Het PC-scherm** (`:8769`) luistert alleen op `127.0.0.1`. Alleen de Hub (`:8770`) is bereikbaar in je eigen netwerk, en alles wat iets verandert vraagt de PIN.
* **Updates:** de apps vragen bij GitHub wat de nieuwste release van FeestDisplay is, en downloaden die daar. De apps en de Hub lezen ook een klein bestand met berichten van de makers (`notice.json` in de repository), bijvoorbeeld "installeer deze versie opnieuw". Er wordt niets over jou meegestuurd.
* **Home Assistant:** de kaart gebruikt de login van je dashboard. Een langlevend token heb je alleen nodig als je FeestDisplay buiten Home Assistant draait, en dat token staat dan alleen in die browser.

## Gegevens wissen

| Waar                              | Hoe                                                                              |
| --------------------------------- | -------------------------------------------------------------------------------- |
| Android TV                        | App verwijderen, of **Instellingen → Apps → FeestDisplay → Gegevens wissen**       |
| Windows-app en Hub                | Bij verwijderen **Ja** kiezen, of de map `%LOCALAPPDATA%\FeestDisplay` verwijderen |
| Raspberry Pi                      | `sudo ./pi/install.sh --uninstall`, en de map `/var/lib/feestdisplay` verwijderen   |
| Mac-app                           | De map `~/Library/Application Support/FeestDisplay` verwijderen                    |
| Linux-app                         | De map `~/.local/share/FeestDisplay` en het AppImage-bestand verwijderen           |
| Browser (Python / Home Assistant) | De sitegegevens van dat adres wissen in je browser                               |

{% hint style="info" %}
Gebruik je FeestDisplay al sinds het nog SpotiParty heette, dan houdt die map de oude naam: `SpotiParty` in plaats van `FeestDisplay`. Op een Pi of server heet hij dan `/var/lib/spotiparty`.
{% endhint %}

## Koppeling met Spotify intrekken

Klik in het Hub-dashboard bij **🎵 Muziek bedienen** op **Spotify ontkoppelen**. Of ga naar [spotify.com/account/apps](https://www.spotify.com/account/apps/) en kies bij je FeestDisplay-app **Toegang verwijderen**.

***

Vragen over je privacy? Mail naar [info@feestdisplay.nl](mailto:info@feestdisplay.nl).

FeestDisplay heeft niets te maken met Spotify AB of VirtualDJ. De merknamen zijn van hun eigenaars.
