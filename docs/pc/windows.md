---
description: FeestDisplay installeren op Windows 10 en 11.
icon: windows
---

# Windows

FeestDisplay draait op **Windows 10 en 11** (64-bit). Je kiest tussen een installer en een los programma.

## Downloaden

Open de nieuwste [**Release**](https://github.com/CodeAura/FeestDisplay/releases/latest) en download **`FeestDisplay-Setup-<versie>.exe`**. Bij versie 2.7.0 is dat [`SpotiParty-Setup-2.7.0.exe`](https://github.com/CodeAura/FeestDisplay/releases/download/v2.7.0/SpotiParty-Setup-2.7.0.exe).

{% hint style="info" %}
Alleen een met de installer geïnstalleerde FeestDisplay werkt zichzelf bij. Een losse `FeestDisplay.exe` (bij oudere releases, of zelf gebouwd) moet je met de hand vervangen.
{% endhint %}

## Installeren met de installer

{% stepper %}
{% step %}
### Start de installer

Dubbelklik op `FeestDisplay-Setup-<versie>.exe`. De installer kiest vanzelf Nederlands of Engels, afhankelijk van de taal van Windows.
{% endstep %}

{% step %}
### Kom langs de SmartScreen-melding

De app is niet bij Microsoft geregistreerd. Daarom toont Windows bij de **eerste** start de melding _"Windows heeft uw pc beschermd"_.

Klik op **Meer informatie** en daarna op **Toch uitvoeren**. Dit hoef je maar één keer te doen.
{% endstep %}

{% step %}
### Volg de stappen

Accepteer de licentievoorwaarden en vink eventueel **Snelkoppeling op het bureaublad** aan. Je hebt **geen beheerdersrechten** nodig: FeestDisplay wordt alleen voor jouw gebruikersaccount geïnstalleerd.
{% endstep %}

{% step %}
### Start FeestDisplay

Laat aan het eind **FeestDisplay starten** aangevinkt, of start hem later uit het Startmenu. Ga dan verder met [Instellen op de PC](instellen.md).
{% endstep %}
{% endstepper %}

## Wat je ziet als FeestDisplay draait

* Met **Scherm openen** een **eigen venster** zonder tabbladen of adresbalk met het feestscherm (het opent niet vanzelf bij het starten). Daarvoor gebruikt FeestDisplay Edge, Chrome of Brave, met een eigen profiel dat los staat van je normale browser.
* Het **FeestDisplay-venster**: wat er speelt, met de hoes en knoppen voor vorige, afspelen/pauzeren, volgende en het volume; het adres en de **PIN** van het Hub-dashboard (met **Kopieer**) en hoeveel schermen online zijn; de knoppen **Scherm openen** en **Dashboard**, en onderaan **Stoppen**. Sluit je dat venster, dan stopt FeestDisplay.
* Een **icoon rechtsonder in de taakbalk**, bij de klok. Klik erop om het kleine venster te tonen; met de rechtermuisknop zie je wat er speelt, bedien je de muziek (vorige, afspelen/pauzeren, volgende, volume) en open je het scherm of het dashboard. Staat het icoon er niet tussen, kijk dan onder het pijltje **^** naast de klok; je kunt het daar naar de taakbalk slepen.

{% hint style="warning" %}
De eerste keer vraagt Windows of FeestDisplay op het netwerk mag. Kies **Privénetwerken**, anders kunnen je tv, je telefoon en je gasten de Hub niet bereiken.
{% endhint %}

{% hint style="info" %}
Start je FeestDisplay een tweede keer terwijl hij al draait, dan opent hij alleen een extra scherm. Er draait nooit meer dan één FeestDisplay tegelijk.
{% endhint %}

## Waar staan mijn gegevens?

Je instellingen, de instellingen van de Hub en je Spotify-koppeling staan in `%LOCALAPPDATA%\FeestDisplay`. Nergens anders. Gebruik je FeestDisplay al sinds het nog SpotiParty heette, dan houdt die map de oude naam: `SpotiParty` in plaats van `FeestDisplay`. Een gedownloade update staat tijdelijk in `%LOCALAPPDATA%\FeestDisplay\update`.

## Updaten en verwijderen

* **Updaten gaat vanzelf** (vanaf versie 3.2.1): FeestDisplay kijkt bij het starten en daarna elke 6 uur of er een nieuwe versie op GitHub staat, en downloadt die op de achtergrond. Tijdens het downloaden zie je in het venster van FeestDisplay een voortgangsbalk, daarna **Versie … staat klaar**. De update wordt geïnstalleerd bij de volgende start, of meteen met **Nu bijwerken** (de muziek op de schermen stopt dan even); je ziet dan de voortgang van het installatieprogramma. Je instellingen blijven bewaard.
* **Met de hand updaten:** download de nieuwe `FeestDisplay-Setup-<versie>.exe` en voer hem uit. Hij installeert over de oude versie heen en sluit een draaiende FeestDisplay vanzelf af. Heb je 3.2.0 of ouder, doe dit dan één keer met [`SpotiParty-Setup-3.2.1.exe`](https://github.com/CodeAura/FeestDisplay/releases/download/v3.2.1/SpotiParty-Setup-3.2.1.exe): de updater van die versies werkte niet (zie hieronder).
* **Start FeestDisplay 3.2.0 of ouder niet meer?** Dan stond er een update klaar die de oude updater niet kon installeren. Installeer [`SpotiParty-Setup-3.2.1.exe`](https://github.com/CodeAura/FeestDisplay/releases/download/v3.2.1/SpotiParty-Setup-3.2.1.exe) met de hand; daarna werkt alles weer, ook het bijwerken.
* **Verwijderen:** ga naar **Instellingen → Apps → Geïnstalleerde apps**, zoek **FeestDisplay** en kies **Verwijderen**. Je krijgt de vraag of je ook je instellingen en Spotify-login wilt wissen. Standaard blijven die bewaard.
* **Losse `.exe`:** verwijder het bestand. Wil je ook je instellingen kwijt, verwijder dan de map `%LOCALAPPDATA%\FeestDisplay`.
