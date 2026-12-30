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
  echo "Pulsante non trovato: $1"; schermo; return 1
}
schermo() { # cosa c'è sullo schermo, leggibile dal log
  adb shell dumpsys activity activities | grep -m3 -E 'ResumedActivity|topResumed'
  adb shell uiautomator dump /sdcard/u.xml; adb shell cat /sdcard/u.xml | grep -oE 'text="[^"]+"' | head -20
}
versione() { adb shell dumpsys package $APP | grep -m1 -o 'versionCode=[0-9]*'; }

prova() { # $1 = versione di partenza
  echo "== Da v$1"
  adb uninstall $APP >/dev/null
  curl -sfL -o vecchio.apk "$R/download/v$1/cucina-matta.apk" && adb install vecchio.apk || return 1
  adb shell appops set $APP REQUEST_INSTALL_PACKAGES allow
  adb logcat -c
  adb shell am start -W -n $APP/.MainActivity >/dev/null
  sleep 12; foto "v$1-avvio"
  if adb logcat -d -s Updater:* | grep 'Gioco aggiornato'; then return 0; fi
  tocca Aggiorna || return 1
  sleep 8; foto "v$1-conferma"; schermo
  [ "$(versione)" != "versionCode=$1" ] || tocca 'Update|Install|Update anyway' 
  for _ in $(seq 10); do [ "$(versione)" != "versionCode=$1" ] && break; sleep 2; done
  versione
  adb logcat -d | grep -iE 'cucinamatta|packageinstaller|Updater|AndroidRuntime' | grep -viE 'chromium|cr_|[ID] AndroidRuntime' | tail -40 | cut -c1-250
  [ "$(versione)" != "versionCode=$1" ]
}
# Altrimenti l'avviso di Android sullo schermo intero copre i pulsanti.
adb shell settings put secure immersive_mode_confirmations confirmed
esito=0
for v in $BASI; do if prova "$v"; then echo "ESITO v$v: ok"; else echo "ESITO v$v: fallito"; esito=1; fi; done
exit $esito
