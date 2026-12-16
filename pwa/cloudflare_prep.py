#!/usr/bin/env python3
"""Prépare une mise en ligne de la version web sur Cloudflare Pages (projet sentinelle-alerte).

Étapes d'une mise en ligne :
1. ./construire.sh (copie la page à jour dans public/)
2. python3 cloudflare_prep.py            -> écrit /tmp/cf_manifest.json et /tmp/cf_files.json, affiche le manifeste
3. Connecteur Cloudflare (execute) : GET /accounts/{id}/pages/projects/sentinelle-alerte/upload-token -> jwt
4. Écrire ce jwt dans /tmp/cf_jwt, puis : python3 cloudflare_prep.py envoyer
5. Connecteur Cloudflare (execute) : POST /accounts/{id}/pages/projects/sentinelle-alerte/deployments
   (FormData : manifest = le manifeste affiché, branch = main, _headers = contenu de public/_headers)
"""
import os, sys, json, base64, mimetypes, urllib.request
import blake3

mimetypes.add_type('application/manifest+json', '.webmanifest')
PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'public')


def preparer():
    man, files = {}, []
    noms = sorted(os.path.relpath(os.path.join(d, f), PUB) for d, _, fs in os.walk(PUB) for f in fs)
    for f in noms:
        if os.path.basename(f).startswith('_'):
            continue
        b = open(os.path.join(PUB, f), 'rb').read()
        b64 = base64.b64encode(b).decode()
        ext = os.path.splitext(f)[1][1:]
        h = blake3.blake3((b64 + ext).encode()).hexdigest()[:32]
        man['/' + f] = h
        files.append({'key': h, 'value': b64, 'metadata': {'contentType': mimetypes.guess_type(f)[0] or 'application/octet-stream'}, 'base64': True})
    json.dump(man, open('/tmp/cf_manifest.json', 'w'))
    json.dump(files, open('/tmp/cf_files.json', 'w'))
    print(json.dumps(man))
    print(json.dumps(open(os.path.join(PUB, '_headers')).read()))


def envoyer():
    jwt = open('/tmp/cf_jwt').read().strip()
    base = 'https://api.cloudflare.com/client/v4/pages/assets/'

    def post(p, body):
        r = urllib.request.Request(base + p, data=json.dumps(body).encode(), method='POST',
                                   headers={'Authorization': 'Bearer ' + jwt, 'Content-Type': 'application/json'})
        return json.loads(urllib.request.urlopen(r, timeout=120).read())

    man = json.load(open('/tmp/cf_manifest.json'))
    files = json.load(open('/tmp/cf_files.json'))
    hs = list(man.values())
    manq = post('check-missing', {'hashes': hs})['result']
    if manq:
        r = post('upload', [f for f in files if f['key'] in manq])
        print('envoyés :', len(manq), r['success'])
    else:
        print('rien de nouveau à envoyer')
    print('upsert :', post('upsert-hashes', {'hashes': hs})['success'])
    os.remove('/tmp/cf_jwt')


if __name__ == '__main__':
    envoyer() if sys.argv[1:] == ['envoyer'] else preparer()
