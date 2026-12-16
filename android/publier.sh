#!/bin/bash
# Construit une nouvelle version Android :
#  - l'AAB du Play Store (canal « play »), signé avec la clé de publication ;
#  - l'APK du canal « github », qui sait se mettre à jour depuis ce dépôt (signé avec la clé de test,
#    la même que les APK déjà installés, sinon Android refuserait la mise à jour) ;
#  - release/version.json et release/Sentinelle-Alerte.apk, lus par le bouton « Rechercher une mise à jour ».
# Usage : android/publier.sh 0.9.11 "Ce qui change"   (changer d'abord versionCode et versionName dans app/src/main/AndroidManifest.xml)
# Les clés ne sont pas dans le dépôt : dossier $SENTINELLE_CLES (publication.jks, mdp-publication.txt, mapbox.txt,
# sentinelle-test.jks, mdp.txt, google-services.json). Le SDK Android est dans $ANDROID_HOME.
set -e
V=$1; NOTES=${2:-}
[ -n "$V" ] || { echo "Usage : android/publier.sh VERSION \"notes\""; exit 1; }
cd "$(dirname "$0")"
CLES=${SENTINELLE_CLES:-/home/claude/apk/cle}
SDK=${ANDROID_HOME:-/home/claude/apk/sdk-gradle}
BT=$SDK/build-tools/36.1.0
grep -q "versionName=\"$V\"" app/src/main/AndroidManifest.xml || { echo "versionName du manifeste différent de $V"; exit 1; }
CODE=$(grep -o 'versionCode="[0-9]*"' app/src/main/AndroidManifest.xml | grep -o '[0-9]*')
echo "sdk.dir=$SDK" > local.properties
cp "$CLES/google-services.json" app/google-services.json
../web/construire.sh >/dev/null
grep -q 'mapbox-gl-js' ../web/dist/index.html || { echo "page de l'application incorrecte"; exit 1; }
gradle --no-daemon -q :app:bundlePlayRelease :app:assembleGithubRelease 2>&1 | grep -v -E "^Picked up|License for package|Checking the license|^Note:|^\s*$|^\[=*" || true
AAB=app/build/outputs/bundle/playRelease/app-play-release.aab
APK=app/build/outputs/apk/github/release/app-github-release-unsigned.apk
test -s $AAB && test -s $APK
mkdir -p sorties
cp $AAB "sorties/Sentinelle-Alerte-v$V.aab"
jarsigner -keystore "$CLES/publication.jks" -storepass:file "$CLES/mdp-publication.txt" -sigalg SHA256withRSA -digestalg SHA-256 "sorties/Sentinelle-Alerte-v$V.aab" publication >/dev/null
$BT/zipalign -f -p 4 $APK sorties/aligne.apk
$BT/apksigner sign --ks "$CLES/sentinelle-test.jks" --ks-key-alias sentinelle --ks-pass "file:$CLES/mdp.txt" --out "sorties/Sentinelle-Alerte-test-v$V.apk" sorties/aligne.apk
rm -f sorties/aligne.apk sorties/*.idsig
# Fichiers lus par le bouton de mise à jour de l'application
cp "sorties/Sentinelle-Alerte-test-v$V.apk" ../release/Sentinelle-Alerte.apk
SHA=$(sha256sum ../release/Sentinelle-Alerte.apk | cut -d' ' -f1)
python3 - "$V" "$CODE" "$SHA" "$NOTES" <<'PY'
import json,sys,datetime
v,code,sha,notes=sys.argv[1:5]
json.dump({"versionName":v,"versionCode":int(code),"sha256":sha,"notes":notes,
  "apk":"https://raw.githubusercontent.com/gabriellaurent51-star/sentinelle-alerte/main/release/Sentinelle-Alerte.apk",
  "date":datetime.date.today().isoformat()},open('../release/version.json','w'),ensure_ascii=False,indent=2)
PY
$BT/aapt2 dump badging "sorties/Sentinelle-Alerte-test-v$V.apk" 2>/dev/null | grep -E "^package"
cat ../release/version.json
ls -la sorties/*$V*
