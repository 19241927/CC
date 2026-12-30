#!/bin/bash
# Su un emulatore: una versione vecchia deve aggiornarsi da sola all'ultima release.
APP=it.cucinamatta.gioco
R=https://github.com/$GITHUB_REPOSITORY/releases
mkdir -p foto
foto() { adb exec-out screencap -p > "foto/$1.png"; }
tocca() { # tocca il pulsante con questo testo
  for _ in $(seq 20); do
    adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1
    xy=$(adb shell cat /sdcard/u.xml | grep -oiP "text=\"($1)\"[^>]*?bounds=\"\[\K\d+,\d+\]\[\d+,\d+" | head -1 | tr -c '0-9\n' ' ')
    if [ -n "$xy" ]; then set -- $xy; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); return 0; fi
    sleep 2
  done
  echo "Pulsante non trovato: $1"; return 1
}
versione() { adb shell dumpsys package $APP | grep -m1 -o 'versionCode=[0-9]*'; }

echo "== Aggiornamento silenzioso del gioco da v$BASE"
curl -sfL -o base.apk "$R/download/v$BASE/cucina-matta.apk"
adb install base.apk
adb logcat -c
adb shell am start -W -n $APP/.MainActivity
for _ in $(seq 30); do adb logcat -d -s Updater:* | grep -q 'Gioco aggiornato' && break; sleep 2; done
adb logcat -d -s Updater:* AndroidRuntime:E chromium:*
adb logcat -d -s Updater:* | grep -q 'Gioco aggiornato'; esito=$?
sleep 6; foto 1-dopo-aggiornamento
adb shell am force-stop $APP
adb shell am start -W -n $APP/.MainActivity; sleep 10; foto 2-riavvio
versione

echo "== Nuovo APK a partire da v1"
adb uninstall $APP
curl -sfL -o v1.apk "$R/download/v1/cucina-matta.apk"
adb install v1.apk
adb shell appops set $APP REQUEST_INSTALL_PACKAGES allow
adb logcat -c
adb shell am start -W -n $APP/.MainActivity
sleep 5; foto 3-avviso
tocca Aggiorna; tocca 'Update|Install'
for _ in $(seq 15); do [ "$(versione)" != versionCode=1 ] && break; sleep 2; done
versione; foto 4-dopo-apk
adb logcat -d -s Updater:* AndroidRuntime:E
[ "$(versione)" != versionCode=1 ] || esito=1
exit $esito
