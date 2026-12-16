#!/bin/bash
# Construit la page de l'application (web/dist/index.html), utilisée par l'APK et la version web.
# La carte (données des lieux et image satellite) est injectée dans le code avant l'assemblage.
set -e
cd "$(dirname "$0")"
[ -d node_modules/three ] || npm install --silent
mkdir -p dist
python3 - <<'PY'
import base64
data=open('carte/donnees.json').read()
sat=base64.b64encode(open('carte/satellite.jpg','rb').read()).decode()
import os
cle=os.environ.get('MAPBOX_TOKEN') or open(os.path.join(os.environ.get('SENTINELLE_CLES','/home/claude/apk/cle'),'mapbox.txt')).read().strip()
assert cle.startswith('pk.'), 'clé publique Mapbox (pk.) attendue'
a=open('app.js').read().replace('__DATA__',data,1).replace('__SAT__',sat,1).replace("'__MAPBOX__'",repr(cle),1)
open('dist/app_full.js','w').write(a)
PY
npx -y esbuild@0.24.0 dist/app_full.js --bundle --format=iife --minify --target=chrome80 --log-level=warning --outfile=dist/bundle.js
python3 - <<'PY'
s=open('shell.html').read();b=open('dist/bundle.js').read()
assert s.count('__BUNDLE__')==1
open('dist/index.html','w').write(s.replace('__BUNDLE__',b.replace('</script','<\\/script')))
PY
rm -f dist/app_full.js dist/bundle.js
ls -la dist/index.html
