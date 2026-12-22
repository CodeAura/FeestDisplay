---
description: De FeestDisplay-kaart in je dashboard zetten en aan de Hub koppelen.
icon: table-cells-large
---

# Kaart toevoegen

{% stepper %}
{% step %}
### Open je dashboard in bewerkmodus

Open het dashboard waar FeestDisplay moet komen en klik rechtsboven op het **potlood** (**Dashboard bewerken**).
{% endstep %}

{% step %}
### Voeg de FeestDisplay-kaart toe

Kies **+ Kaart toevoegen** en zoek **FeestDisplay**. Staat hij er niet tussen, kies dan onderaan **Handmatig** (_Manual_).
{% endstep %}

{% step %}
### Vul de kaart in

Plak dit in de code-editor van de kaart:

```yaml
type: custom:feestdisplay-card
hub: http://192.168.1.20:8770
fullscreen: true
```

Vervang `192.168.1.20` door het adres van de pc waar de [Hub](../hub/hub-dashboard.md) draait. Dat staat in het FeestDisplay-venster op die pc, en bovenaan het Hub-dashboard.

Wil je liever een gewone kaart in je dashboard, laat `fullscreen: true` dan weg.
{% endstep %}

{% step %}
### Opslaan

Klik op **Opslaan** en **Gereed**. Zet muziek aan: je ziet de hoes, de titel, de songtekst en de Jam-code.
{% endstep %}
{% endstepper %}

## Hapert je tablet?

Een oudere wandtablet kan moeite hebben met de effecten. De **lichte stand** toont hetzelfde scherm met zuinigere effecten. De kaart zet hem na ongeveer een minuut zelf aan als het beeld te traag is, en onthoudt dat een week. Zelf kiezen kan ook:

* **In de kaart:** zet er `lite: true` bij (of `lite: false` voor altijd alle effecten).
* **In de FeestDisplay Hub-kaart:** tik onder **Lichte stand** op de naam van het scherm.
* **In het Hub-dashboard:** bij **Overzicht → Schermen**.

Wat je in de Hub kiest, gaat voor op `lite:` in de kaart.

## Waarom het Hub-adres?

De tv en de pc-app vinden de Hub zelf op het netwerk. Een webpagina in Home Assistant mag dat niet, dus vertel je de kaart waar de Hub staat met `hub:`. Via de Hub krijgt de kaart:

* het nummer van **je Spotify-account** (gekoppeld in het Hub-dashboard), met **Hierna**;
* de **Jam-code** die je in het Hub-dashboard plakt;
* **meldingen**, de **pauze** en de **gasten-wifi**.

{% hint style="success" %}
**Geen token nodig.** De kaart leest de spelers uit je eigen dashboard.
{% endhint %}

{% hint style="warning" %}
**Geef de Hub-pc een vast adres** in je router. Verandert het IP-adres van die pc, dan moet je `hub:` aanpassen.
{% endhint %}

## Hoe ziet het eruit?

* **Brede kaart of volledig scherm:** hoes links, songtekst in het midden, QR-code rechtsonder. Net als op de tv.
* **Smalle kaart:** FeestDisplay zet alles vanzelf onder elkaar.

Volgende: [Volledig scherm en alle opties](volledig-scherm.md).
