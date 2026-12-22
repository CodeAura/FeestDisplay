---
description: De tv-app downloaden, of zelf bouwen.
icon: download
---

# Stap 2: De app downloaden

Download [FeestDisplay-TV.apk](https://github.com/CodeAura/FeestDisplay/releases/latest/download/FeestDisplay-TV.apk) op je PC. Onthoud de map waar hij staat, meestal **Downloads**.

Ga daarna door naar [Stap 3: Installeren met ADB](stap-3-installeren.md).

{% hint style="warning" %}
**Had je de tv-app van vóór 5.9.3?** Die heet voor Android anders, dus de nieuwe komt er los naast te staan. Verwijder de oude één keer:

```bash
adb uninstall io.github.cleanyourtv.partymode
```

Geef de nieuwe daarna toegang ([stap 4](stap-4-toegang-geven.md)) en kies de naam van het scherm opnieuw. Latere versies zet je er gewoon overheen.
{% endhint %}

## Liever zelf bouwen?

Je bouwt één APK-bestand: **FeestDisplay** (`android/feestdisplay`). Het project gebruikt geen externe bibliotheken, dus het bouwen gaat snel.

### Wat je op je PC nodig hebt

* **JDK 17** (Java)
* **Android SDK** met **platform 34** en **platform-tools** (daar zit ADB in)
* **Git**, om het project te downloaden

De makkelijkste weg: installeer [Android Studio](https://developer.android.com/studio). Daarmee krijg je de SDK, de platform-tools en een meegeleverde JDK in één keer. Open na de installatie één keer de **SDK Manager** en controleer of **Android 14 (API 34)** is geïnstalleerd.

{% hint style="info" %}
Het project gebruikt de Gradle-wrapper (Gradle 8.9) en de Android Gradle Plugin 8.5. Je hoeft Gradle zelf niet te installeren: de eerste keer downloadt `gradlew` de juiste versie vanzelf.
{% endhint %}

### Bouwen

{% tabs %}
{% tab title="macOS en Linux" %}
```bash
git clone https://github.com/CodeAura/FeestDisplay.git FeestDisplay
cd FeestDisplay/android/feestdisplay
./gradlew assembleRelease
cd ../..
```
{% endtab %}

{% tab title="Windows" %}
```bat
git clone https://github.com/CodeAura/FeestDisplay.git FeestDisplay
cd FeestDisplay\android\feestdisplay
gradlew.bat assembleRelease
cd ..\..
```
{% endtab %}
{% endtabs %}

De eerste keer duurt het een paar minuten, omdat Gradle alles downloadt. Daarna staat de app hier:

| App        | Bestand                                                            |
| ---------- | ------------------------------------------------------------------ |
| FeestDisplay | `android/feestdisplay/app/build/outputs/apk/release/app-release.apk` |

{% hint style="info" %}
De app wordt ondertekend met de debug-sleutel van je PC (in je gebruikersmap onder `.android/debug.keystore`). Bouw een update op dezelfde PC, dan installeert hij over de oude heen. Over de gedownloade versie heen kan niet: die heeft een andere sleutel.
{% endhint %}

### Lukt het niet?

Volgende: [Stap 3: Installeren met ADB](stap-3-installeren.md).
