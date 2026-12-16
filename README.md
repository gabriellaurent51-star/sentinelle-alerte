# Sentinelle Alerte

Application citoyenne d'alertes et de signalements pour le Gabon : carte des alertes (sécurité, météo,
coupures, routes, santé…), signalements des habitants, veille automatique de la presse gabonaise,
concours et examens, numéros d'urgence.

- **Android** : télécharger la dernière version dans [Releases](../../releases/latest)
  ou directement [`release/Sentinelle-Alerte.apk`](release/Sentinelle-Alerte.apk).
  Une fois installée, l'application se met à jour depuis ce dépôt :
  **Réglages → Mise à jour de l'application → Rechercher une mise à jour**.
- **iPhone et navigateur** : https://sentinelle-alerte.pages.dev (se met à jour toute seule).
- **Console de modération** : https://sentinelle-alerte.pages.dev/console/

## Contenu du dépôt

| Dossier | Rôle |
|---|---|
| `web/` | La page de l'application (carte 3D, Mapbox, alertes), partagée par Android et la version web |
| `android/` | L'application Android (WebView, notifications Firebase, mise à jour depuis GitHub) |
| `console/` | La console des modérateurs et partenaires |
| `pwa/` | La version web installable, publiée sur Cloudflare Pages |
| `supabase/functions/` | Le robot de veille de la presse (`veille-presse`) et l'envoi des notifications (`envoi-push`) |
| `release/` | La dernière version Android publiée (`version.json` + APK), lue par le bouton de mise à jour |

## Publier une nouvelle version Android

1. Augmenter `versionCode` et `versionName` dans `android/app/src/main/AndroidManifest.xml`.
2. `android/publier.sh 0.9.11 "Ce qui change"` : construit l'AAB du Play Store, l'APK GitHub,
   et met à jour `release/`.
3. Envoyer sur GitHub (`git push`) : une Release est créée automatiquement, et les téléphones
   proposent la mise à jour.

Les clés de signature, mots de passe et `google-services.json` ne sont **jamais** dans ce dépôt.

La version Play Store (canal `play`) ne contient pas la mise à jour depuis GitHub : sur le Play Store,
les mises à jour passent par le Play Store.

Prévisions météo : [Open-Meteo](https://open-meteo.com/) (CC BY 4.0).
