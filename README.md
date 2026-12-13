# Dourek (دورك)

Agenda de réservation en ligne pour les salons de coiffure, barbiers et instituts de beauté.
Pensé d'abord pour la Tunisie (français + arabe, de droite à gauche), prêt pour l'Algérie et le Maroc.

Le salon crée son agenda en 2 minutes, partage un lien (Instagram, WhatsApp, affiche avec QR code),
ses clients réservent un créneau libre sans appeler, et le salon envoie les rappels en un appui via WhatsApp.

## Lancer en local

Node 22.13 ou plus récent.

    npm install
    npm start          # http://localhost:3000
    npm test           # 12 tests (réservation, anti double-réservation, traductions)

Variables d'environnement :

| Variable | Rôle | Défaut |
|---|---|---|
| `PORT` | port HTTP | 3000 |
| `DATA_DIR` | dossier de la base SQLite | `./data` |
| `SESSION_SECRET` | clé de signature des sessions | générée et gardée dans `DATA_DIR/session.secret` |
| `NODE_ENV=production` | cookie `Secure`, derrière un proxy HTTPS | |
| `CONTACT_EMAIL` | adresse affichée dans la politique de confidentialité (`/confidentialite`) | non affichée |
| `ANDROID_PACKAGE`, `ANDROID_SHA256` | publient `/.well-known/assetlinks.json` pour l'appli Android (empreintes séparées par des virgules) | 404 |

## Ce que fait la v0.1

- Inscription du salon, services de départ prêts selon le métier (sans prix : le salon ajoute les siens), horaires, pauses, équipe.
- Page client `/s/<nom-du-salon>` : service, personne, jour, heure, nom et téléphone. Ticket `/b/<code>` : calendrier (.ics), itinéraire, écrire au salon, annuler.
- Agenda du salon : jour par jour, rendez-vous manuel, blocage de temps, statuts (terminé, absent, annulé), notes, fiche clients.
- Rappels : un bouton ouvre WhatsApp avec le message déjà écrit (modifiable). L'envoi reste un appui du salon.
- Anti double-réservation (transaction SQLite), préavis minimum, horizon de réservation, 3 rendez-vous à venir maximum par téléphone et par salon.
- Numéros tunisiens, algériens, marocains, français ; chiffres arabes acceptés.
- Affiche à imprimer avec QR code, bilingue.
- Suppression du compte dans l'appli (Salon, Infos), politique de confidentialité en français et en arabe, page hors connexion.

## Ce que la v0.1 ne fait pas encore

- **Pas de paiement** (Flouci, Konnect, D17 : à brancher). Gratuit pendant le lancement.
- **Pas d'envoi automatique** de rappels : WhatsApp Business API est payant par message et demande un compte validé par Meta.
- Arabe standard simple, pas de dialecte tunisien.
- Pas d'application mobile native : le dossier `playstore/` contient tout pour en publier une (fiche, images, guide), mais le fichier Android n'a pas été construit ni testé sur un vrai téléphone.
- Pas de mot de passe oublié, pas de vérification d'e-mail.

## Déployer

SQLite écrit dans un fichier : sur un hébergeur gratuit sans disque (Render free par exemple), les données disparaissent
à chaque redémarrage. Deux options :

1. Un plan avec disque persistant (`render.yaml` fourni : plan `starter` + disque 1 Go sur `/var/data`).
2. Passer à Postgres : tout l'accès aux données est dans `src/db.js`, `src/booking.js` et `src/routes-*.js`.

Derrière un proxy HTTPS, `trust proxy` est réglé sur 1.

## Structure

    server.js            application Express, pages, erreurs
    src/db.js            schéma SQLite, transactions
    src/booking.js       moteur de créneaux, création de rendez-vous
    src/routes-owner.js  API du salon (connecté)
    src/routes-public.js API publique (clients)
    src/auth.js          mots de passe scrypt, sessions signées, limitation de débit
    src/phone.js         normalisation des numéros
    public/              pages et scripts sans étape de build (landing, /app, /s, /b)
    test/                tests de bout en bout et de traduction
    playstore/           fiche, images et guide pour publier sur le Play Store

## Avant de lancer pour de vrai

La demande réelle n'est pas validée. Faites-le tester par 5 à 10 salons autour de vous avant de dépenser quoi que ce soit.
Le nom « Dourek » n'a pas été vérifié (marque, nom de domaine).
