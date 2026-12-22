---
description: Bijwerken, FeestDisplay buiten Home Assistant, en problemen oplossen.
icon: wand-magic-sparkles
---

# Extra's en problemen oplossen

## FeestDisplay bijwerken

* **Via HACS:** HACS meldt een update vanzelf. Klik bij FeestDisplay op **Bijwerken** (of **⋮ → Opnieuw downloaden**) en herlaad de browser met **Ctrl+F5**.
{% hint style="warning" %}
**HACS meldt _"De release-assets zijn groter dan de limiet"_?** HACS downloadt alle bestanden van een release, en sinds de desktop-apps erbij staan is dat meer dan 100 MB. Daarom staat de kaart vanaf 5.1.7 in een eigen repository, `CodeAura/FeestDisplay-card`. Zet het zo één keer om:

1. Open **HACS**, klik bij **FeestDisplay** op **⋮ → Verwijderen**. Je dashboards blijven staan.
2. Open **⋮ → Aangepaste repositories** en haal `CodeAura/FeestDisplay` weg.
3. Voeg de kaart toe met de knop op [Installeren](bestanden-kopieren.md), of als aangepaste repository `CodeAura/FeestDisplay-card` met type **Dashboard**, en klik op **Downloaden**.
4. Herlaad de browser met **Ctrl+F5**.
{% endhint %}

{% hint style="warning" %}
**Kaart via HACS geïnstalleerd als SpotiParty?** HACS houdt een repository bij op zijn GitHub-nummer. De repository heet nu `CodeAura/FeestDisplay`; onder de oude naam staat een aparte kopie, en die herkent HACS niet als dezelfde. Zet het zo één keer om:

1. Open **HACS** (of **Instellingen → Marketplace**), klik bij **SpotiParty** op **⋮ → Verwijderen**. Je dashboards blijven staan.
2. Open **⋮ → Aangepaste repositories** en haal `CodeAura/SpotiParty` weg als die er nog staat.
3. Voeg FeestDisplay toe met de knop op [Installeren](bestanden-kopieren.md), of als aangepaste repository `CodeAura/FeestDisplay-card` met type **Dashboard**, en klik op **Downloaden**.
4. Herlaad de browser met **Ctrl+F5**.

Je kaarten met `type: custom:spotiparty-card` blijven gewoon werken; je hoeft ze niet aan te passen.
{% endhint %}

* **Met de hand:** zet de nieuwe `feestdisplay-card.js` uit de [nieuwste release](https://github.com/CodeAura/FeestDisplay/releases/latest) over de oude in `/config/www/feestdisplay/`, en herlaad met **Ctrl+F5**. Browsers bewaren bestanden uit `/local/` soms een tijdje.

## Spotify, "Hierna" en bediening

Spotify koppel je **alleen in het dashboard van de Hub** (bij **🎵 Muziek bedienen**). Alle schermen, ook de kaart in Home Assistant, tonen dan het nummer van dat account, met **Hierna**, en de knoppen en de pauze bedienen dat account. Heeft de Hub nog geen Spotify-koppeling, dan staat er op de kaart **"Koppel je Spotify aan de Hub"**.

De kaart zelf heeft geen Spotify-login en geen eigen Spotify-app nodig, ook niet via HTTPS.

## Vanaf een andere computer

Wil je FeestDisplay op een PC draaien (met de [app](../pc/)) maar de muziek van een Home Assistant-speler volgen? Dat kan:

1. Maak in Home Assistant een token: klik linksonder op je **profiel → Beveiliging** en kies onderaan bij **Langlevende toegangstokens** op **Token aanmaken**. Kopieer het token meteen; je ziet het maar één keer.
2. Open FeestDisplay op die PC en klik op **⚙**.
3. Kies als bron **Home Assistant media player**.
4. Vul het adres van Home Assistant in (bijvoorbeeld `http://homeassistant.local:8123`) en plak het token.

{% hint style="danger" %}
Een langlevend token geeft volledige toegang tot je Home Assistant. Gebruik dit alleen op een computer die je vertrouwt, en trek het token in (in hetzelfde menu) als je het niet meer gebruikt.
{% endhint %}

## Je lampen laten meedoen

Draait er ook een FeestDisplay Hub? Dan kan die je lampen in Home Assistant de kleur van de albumhoes geven, ze dimmen bij een
pauze en laten knipperen bij bingo, de winnaar, middernacht en meldingen. Zie [Lampen via Home Assistant](../hub/hub-dashboard.md#lampen-via-home-assistant).

De Hub kan Home Assistant ook vertellen wat er op het feest gebeurt (een Party Break begint, iemand heeft bingo, de winnaar), voor je eigen automatiseringen. Zie [Events voor je eigen automatiseringen](../hub/hub-dashboard.md#events-voor-je-eigen-automatiseringen).

## De Hub bedienen vanuit Home Assistant

Met de kaart **FeestDisplay Hub** bedien je de Hub vanuit je Home Assistant-dashboard: de muziek (vorige, pauze, volgende,
harder en zachter), een melding op de schermen, een korte pauze, afsluiten en de Party Break, de feestspellen, de
tussenstand en de winnaar, de slideshow en je lampen. De kaart zit in hetzelfde bestand als de FeestDisplay-kaart: je hoeft
niets extra te installeren.

Bij **Afsluiten en Party Break** kies je het laatste nummer (dit nummer, de gasten stemmen, of meteen bedanken) en tik je
op **Rustig afronden** of **Direct afsluiten**. Een Party Break start je met een titel, een tweede tekst en de tijd dat
het feest verdergaat; met **Feest gaat verder** zet je het feest weer aan. Zie
[Afsluiten en Party Break](../hub/hub-dashboard.md#afsluiten-en-party-break).

```yaml
type: custom:feestdisplay-hub-card
hub: http://192.168.1.20:8770   # het adres van je Hub, zoals bovenaan het Hub-dashboard
```

De kaart is beveiligd met de **PIN van de Hub**. Je vult hem één keer in per apparaat; hij blijft bewaard tot je de
browser of de Home Assistant-app sluit, of tot je op het slotje klikt. Vul je 5 keer een verkeerde PIN in, dan moet je
even wachten, net als in het Hub-dashboard.

{% hint style="info" %}
Open Home Assistant via **http://** op je eigen netwerk, bijvoorbeeld `http://homeassistant.local:8123`. Via https://
(of Home Assistant Cloud) blokkeert de browser de Hub, die via http:// werkt. Alleen een Home Assistant op je eigen
netwerk mag de Hub bedienen; een website op internet niet.
{% endhint %}

## Problemen oplossen

| Wat je ziet | Oplossing |
| --- | --- |
| HACS: _"The installed content has no feestdisplay-card.js"_ | De release mist het kaartbestand. Download opnieuw zodra de [nieuwste release](https://github.com/CodeAura/FeestDisplay/releases/latest) `feestdisplay-card.js` als bijlage heeft. |
| _"Koppel je Spotify aan de Hub"_ | Koppel Spotify in het Hub-dashboard, bij **🎵 Muziek bedienen**. |
| Geen Jam-code, meldingen of pauze | Vul `hub:` in de kaart in. Druk in de kaart op **S**: onder **Hub** staat of hij verbonden is. |
| _"Geen Hub gevonden op …"_ | Staat FeestDisplay aan op de Hub-pc? Klopt het IP-adres in `hub:`? |
| _"Deze pagina draait via https://, de Hub via http://"_ | Open je dashboard thuis via `http://` (bijvoorbeeld `http://homeassistant.local:8123`). Een https-pagina, zoals via Nabu Casa, mag de Hub op `http://` niet bereiken. |
| De kaart hapert op je tablet | Zet `lite: true` in de kaart, zie [Hapert je tablet?](kaart-toevoegen.md#hapert-je-tablet). |
| De kaart is klein, niet volledig scherm | Zet `fullscreen: true` in de kaart. |
| Na een update verandert er niets | Herlaad met **Ctrl+F5**, en kijk bij **Bronnen** dat er maar één `feestdisplay-card.js` staat. |

## Kaarten en automatiseringen van voor 5.0

FeestDisplay heette tot en met versie 4.6 SpotiParty. Wat je toen hebt ingesteld, blijft werken:

* Kaarten met `custom:spotiparty-card` of `custom:spotiparty-hub-card` tonen dezelfde kaart.
* De Hub stuurt elk event onder twee namen: `feestdisplay` en `spotiparty`. Luister in een automatisering naar één van de twee, anders gaat hij dubbel af.
* Gebruik je HACS en staat er na de update niets meer? Kijk dan bij **Bronnen** of `feestdisplay-card.js` erin staat, en herlaad met **Ctrl+F5**.
