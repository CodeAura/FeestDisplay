---
description: Een nieuwe versie op de tv zetten, of FeestDisplay weer weghalen.
icon: arrows-rotate
---

# Updaten en verwijderen

## Een nieuwe versie installeren

Meestal hoeft dat niet: het scherm komt van de Hub en is dus altijd zo nieuw als de Hub. Staat in de release-notes dat de tv-app zelf nieuw is, doe dan dit:


1. Zet op de tv **foutopsporing** weer even aan (zie [stap 1](stap-1-debuggen.md)).
2. Download de nieuwste [FeestDisplay-TV.apk](https://github.com/CodeAura/FeestDisplay/releases/latest/download/FeestDisplay-TV.apk) op je PC.
3. Installeer hem over de oude versie heen, in de map waar het bestand staat. Je instellingen (naam en Hub-adres) blijven bewaard:

```bash
adb connect 192.168.1.50
adb install -r FeestDisplay-TV.apk
```

4. Zet foutopsporing weer uit.

{% hint style="warning" %}
**Had je de tv-app van vóór 5.9.3?** Die heet voor Android anders, dus de nieuwe komt er los naast te staan. Verwijder de oude één keer:

```bash
adb uninstall io.github.cleanyourtv.partymode
```

Geef de nieuwe daarna toegang ([stap 4](stap-4-toegang-geven.md)) en kies de naam van het scherm opnieuw. Latere versies zet je er gewoon overheen.
{% endhint %}

## Verwijderen

{% tabs %}
{% tab title="Via de tv" %}
Ga naar **Instellingen → Apps**, kies **FeestDisplay** en dan **Verwijderen**.
{% endtab %}

{% tab title="Via ADB" %}
```bash
adb uninstall io.github.codeaura.feestdisplay.tv
```
{% endtab %}
{% endtabs %}

Met de app verdwijnen ook alle instellingen: FeestDisplay slaat niets op buiten de tv.
