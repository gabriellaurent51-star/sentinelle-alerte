#!/bin/bash
# Construit la console de modération (console/dist/index.html)
set -e
cd "$(dirname "$0")"
[ -d node_modules/@supabase ] || npm install --silent
mkdir -p dist
npx -y esbuild@0.24.0 console.js --bundle --format=iife --minify --target=chrome80 --log-level=warning --outfile=dist/bundle.js
python3 - <<'PY'
s=open('shell.html').read();b=open('dist/bundle.js').read()
open('dist/index.html','w').write(s.replace('__BUNDLE__',b.replace('</script','<\\/script')))
PY
rm -f dist/bundle.js
ls -la dist/index.html
