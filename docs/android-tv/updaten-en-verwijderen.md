---
description: Een nieuwe versie op de tv zetten, of FeestDisplay weer weghalen.
icon: arrows-rotate
---

# Updaten en verwijderen

## Een nieuwe versie installeren

Meestal hoeft dat niet: het scherm komt van de Hub en is dus altijd zo nieuw als de Hub. Staat in de release-notes dat de tv-app zelf nieuw is, doe dan dit:


1. Zet op de tv **foutopsporing** weer even aan (zie [stap 1](stap-1-debuggen.md)).
2. Haal de nieuwste code op en bouw opnieuw, **op dezelfde PC als de eerste keer**:

```bash
cd FeestDisplay
git pull
cd android/feestdisplay && ./gradlew assembleRelease
cd ../..
```

3. Installeer over de oude versie heen. Je instellingen (naam en Hub-adres) blijven bewaard:

```bash
adb connect 192.168.1.50
adb install -r android/feestdisplay/app/build/outputs/apk/release/app-release.apk
```

4. Zet foutopsporing weer uit.

{% hint style="warning" %}
**Andere PC?** Bouw je op een andere PC dan de eerste keer, dan heeft de nieuwe versie een andere sleutel. Android weigert dan de update met `INSTALL_FAILED_UPDATE_INCOMPATIBLE`. Verwijder in dat geval eerst de app (zie hieronder) en installeer ze opnieuw. Je moet daarna ook de toegang uit [stap 4](stap-4-toegang-geven.md) opnieuw instellen. De tv vindt de Hub daarna vanzelf weer.
{% endhint %}

## Verwijderen

{% tabs %}
{% tab title="Via de tv" %}
Ga naar **Instellingen → Apps**, kies **FeestDisplay** en dan **Verwijderen**.
{% endtab %}

{% tab title="Via ADB" %}
```bash
adb uninstall io.github.cleanyourtv.partymode
```
{% endtab %}
{% endtabs %}

Met de app verdwijnen ook alle instellingen: FeestDisplay slaat niets op buiten de tv.
