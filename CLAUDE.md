# ITPRO — règles permanentes du projet

## Contexte
Site + espace client + paiement en ligne + CRM/facturation + planning pour un service à domicile.
Fuseau métier : Europe/Paris. Données stockées en UTC.

## Stack
État au 2026-12-15 (audit) :
- Site statique : HTML5 + CSS + JavaScript vanilla (ES2017+), aucun framework, aucune dépendance, aucun bundler.
- Hébergement : Netlify (publication de la racine du dépôt, config dans `netlify.toml` : redirections, CSP, en-têtes de cache).
- Formulaires : Netlify Forms (`data-netlify="true"`, honeypot `bot-field`), envoi en `fetch` POST sur `/`.
- Données métier : tarifs et configuration codés en dur dans `services.js` (`window.ITPRO68_DATA`), communes dans `communes.js`, repli sur geo.api.gouv.fr.
- Hors ligne : service worker `hors-ligne.js` (réseau prioritaire, cache sur demande).
- Base de données : aucune. Back-end : aucun. Gestionnaire de paquets : aucun (Node 22 disponible localement).
- Cible (espace client, paiement, CRM, planning) : stack back-end **à décider** — voir docs/decisions.md (D-010).

## Commandes
- Installer : aucune dépendance aujourd'hui (pas de `package.json`). À créer en tâche S-01.
- Lint : non configuré. Provisoire : `npx --yes html-validate "*.html"` et `node --check <fichier>.js`.
- Tests unitaires : aucun. À mettre en place en tâche S-01.
- Tests end-to-end : aucun. À mettre en place en tâche S-01 (Playwright).
- Build : aucun ; Netlify publie la racine telle quelle. Local : `npx --yes serve .` (sans les formulaires Netlify).
- Migrations : sans objet (pas de base). À définir avec la stack back-end.

## Règles non négociables
- Ne jamais manipuler de numéros de carte. Paiement uniquement via Stripe Checkout ou Mollie.
- Ne jamais faire confiance à un montant ou un prix envoyé par le client : recalcul serveur.
- Tout webhook : vérification de signature + idempotence.
- Mots de passe : Argon2id. Cookies : HttpOnly, Secure, SameSite.
- Toute lecture/écriture de ressource vérifie que l'utilisateur connecté en est propriétaire (anti-IDOR), avec un test.
- Une facture émise n'est jamais modifiée ni supprimée. Correction = avoir. Numérotation sans trou.
- Migrations versionnées et réversibles. Jamais de modification manuelle en production.
- Aucun secret dans le dépôt. Variables d'environnement uniquement.
- Aucune donnée personnelle dans les journaux.

## Méthode de travail
- Avant de coder une fonctionnalité : écrire le test qui la décrit (TDD) pour la logique métier.
- Une tâche = une branche = une pull request. Un commit par étape cohérente.
- Avant de déclarer une tâche finie : lint, tests et build passent. Montrer la sortie.
- Ne jamais désactiver un test pour le faire passer.
- Si une décision engage le produit, la sécurité ou l'argent, la noter dans docs/decisions.md et demander confirmation.

## Fichiers de suivi
- docs/ROADMAP.md : tâches, statut, ce qui reste.
- docs/decisions.md : choix techniques et leur raison.
- docs/CHANGELOG.md : ce qui a été livré, par date.
