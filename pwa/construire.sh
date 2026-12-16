#!/bin/bash
# Version web installable (Cloudflare Pages) : la page de l'application + manifeste + service worker,
# et la console de modération sur /console/
set -e
cd "$(dirname "$0")"
../web/construire.sh >/dev/null
../console/construire.sh >/dev/null
python3 - <<'PY'
s=open('../web/dist/index.html').read()
tete='''<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#1D56A5">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Sentinelle">
<link rel="apple-touch-icon" href="icone-180.png">
<link rel="icon" type="image/png" sizes="192x192" href="icone-192.png">
'''
assert s.count('</title>')==1
open('public/index.html','w').write(s.replace('</title>','</title>\n'+tete,1))
PY
mkdir -p public/console
cp ../console/dist/index.html public/console/index.html
ls -la public public/console
