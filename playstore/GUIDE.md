# Publier Dourek sur le Play Store

L'appli Android est une « Trusted Web Activity » : une coque qui ouvre le site `https://dourek.onrender.com/app` en plein écran, sans barre de navigateur. Le code reste sur le site : une mise à jour du site apparaît dans l'appli sans nouvelle version sur le Play Store.

Ce qui est prêt dans ce dossier : la fiche (`LISTING.md`), les images (`assets/`), la configuration Android (`twa-manifest.json`), et côté site la politique de confidentialité (`/confidentialite`), la suppression de compte dans l'appli, la page hors connexion et le fichier de liaison `/.well-known/assetlinks.json`.

Ce qui n'a pas été fait : construire le fichier Android. L'environnement où Dourek a été écrit n'a pas accès aux outils Android de Google, donc cette étape se fait sur un ordinateur, avec le compte de l'ami.

## À décider avant de construire

1. **L'hébergement.** L'offre gratuite de Render met le site en veille et efface les données à chaque redémarrage. Avant de publier à de vrais salons, passer à un plan payant avec disque (ou à Postgres). Sinon, un salon qui a créé son compte le retrouve effacé.
2. **L'adresse du site.** L'appli Android est liée à l'adresse `dourek.onrender.com`. Si vous achetez un nom de domaine (par exemple en .tn), il faudra construire et publier une nouvelle version. Mieux vaut l'acheter avant.
3. **Une adresse e-mail de contact publique** pour la fiche et la politique de confidentialité. À donner à Claude pour qu'il la mette dans la variable `CONTACT_EMAIL` sur Render.
4. **Le nom « Dourek »** : vérifier qu'il n'est pas déjà pris sur le Play Store.

## Étapes

### 1. Construire l'appli Android (sur un ordinateur)

Deux routes, au choix.

**Bubblewrap** (outil officiel de Google Chrome, Node.js requis)

    npm i -g @bubblewrap/cli
    bubblewrap init --manifest=https://dourek.onrender.com/manifest.webmanifest
    bubblewrap build

`bubblewrap init` pose des questions : reprendre les valeurs de `twa-manifest.json` (identifiant `tn.dourek.app`, nom Dourek, adresse de départ `/app`). Il demande de créer une clé de signature : la **sauvegarder avec son mot de passe**, elle est irremplaçable. Le fichier à envoyer au Play Store est le `.aab` produit.

**PWABuilder** (pwabuilder.com) : coller l'adresse du site, choisir Android, puis suivre l'assistant. Sa documentation parle d'un paquet à signer, puis d'un fichier `assetlinks.json` à publier : c'est le rôle des variables ci-dessous.

L'identifiant `tn.dourek.app` ne peut plus changer après la première publication.

### 2. Créer l'appli dans la Play Console

Créer l'appli, remplir la fiche avec `LISTING.md` et les images de `assets/`, répondre aux questionnaires (liste en bas de `LISTING.md`), puis envoyer le `.aab` dans un test.

Si le compte de l'ami est un compte personnel créé après le 13 novembre 2023, Google demande d'abord un test fermé avec au moins 12 testeurs inscrits pendant au moins 14 jours consécutifs avant de pouvoir demander l'accès à la production ([page d'aide Google](https://support.google.com/googleplay/android-developer/answer/14151465)). Cela s'ajoute à l'attente d'activation du compte. À vérifier dans la Play Console.

### 3. Faire disparaître la barre du navigateur

Sans cette étape, l'appli s'ouvre avec une barre d'adresse en haut. Elle sert à prouver que le site et l'appli vont ensemble.

1. Dans la Play Console, ouvrir l'intégrité de l'appli (signature d'application) et copier l'empreinte **SHA-256 du certificat de signature de l'application**. Ajouter aussi celle de la clé d'envoi si vous testez avec une version installée à la main.
2. Dans Render, sur le service `dourek`, ajouter deux variables : `ANDROID_PACKAGE` = `tn.dourek.app` et `ANDROID_SHA256` = l'empreinte (plusieurs empreintes séparées par une virgule). Render redéploie.
3. Vérifier que `https://dourek.onrender.com/.well-known/assetlinks.json` affiche un contenu. Il est vide (erreur 404) tant que les variables ne sont pas là.

Claude peut faire les points 2 et 3 : il suffit de lui donner l'empreinte.

### 4. Publier

Envoyer pour examen. La relecture de Google prend en général quelques jours.

## Risques à connaître

- Google refuse parfois les appli qui ne sont qu'un site dans une coque. Dourek est un vrai outil de gestion avec compte, agenda et suppression de compte, et le site vous appartient, ce qui va dans le bon sens, mais il n'y a pas de garantie.
- Avec l'offre gratuite de Render, le premier chargement après une pause peut prendre une minute : l'appli semble figée. Un plan payant l'évite.
- Aucun envoi automatique de rappels et aucun paiement dans cette version : à ne pas promettre dans la fiche.
