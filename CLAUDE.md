# ITPRO — règles permanentes du projet

## Contexte
Site + espace client + paiement en ligne + CRM/facturation + planning pour un service à domicile.
Fuseau métier : Europe/Paris. Données stockées en UTC.

## Stack
- Site public statique dans `site/` : HTML5 + CSS + JavaScript vanilla (ES2022), sans framework ni bundler. Seul `site/` est publié.
- Hébergement : Worker Cloudflare « site » (https://itpro68.com, D-028 ; aussi site.guigui68870.workers.dev) avec ressources statiques (D-022, `wrangler.jsonc`), relié au dépôt GitHub par Workers Builds : chaque fusion dans `main` lance `npm run build:cloudflare` (dossier `dist-cloudflare/`) puis `npx wrangler deploy`. Les règles (CSP, en-têtes, redirections) restent écrites dans `netlify.toml`, source unique, et sont converties en `_headers` / `_redirects`. Les réponses que le Worker écrit lui-même pour l'espace client reprennent ces valeurs dans `PRIVE` (`worker/espace.js`) ; un test les compare (D-041).
- Formulaires : envoi en `fetch` POST sur `/envoyer` (honeypot `bot-field`), reçus par le Worker (`worker/index.js`, `worker/formulaires.js`) qui les transmet par e-mail via Brevo (secrets `BREVO_API_KEY`, `EMAIL_DESTINATAIRE`, `EMAIL_EXPEDITEUR` dans Cloudflare), envoie un accusé de réception au client et garde dans KV (`FILE`, 7 jours) les demandes dont l'envoi échoue, reprises toutes les 15 minutes (D-024) ; alerte e-mail à Guillaume par la liaison Cloudflare `ALERTE` si une demande attend plus d'une heure (D-031). Journaux Workers Logs limités aux messages JSON du code, sans journaux d'appel ni traces (D-032). Anti-robot Cloudflare Turnstile (`site/anti-robot.js`, clé de site `turnstileSiteKey` du catalogue, secret `TURNSTILE_SECRET` obligatoire : sans lui, les formulaires répondent 503, D-030).
- Données métier : **source unique dans `partage/`** (`catalogue.json` : tarifs, configuration, trajets ; `communes.json` ; `tarifs.js` : calcul des devis). `site/services.js`, `site/communes.js` et `site/tarifs.js` sont **générés** (`npm run generer`) et ne se modifient jamais à la main ; le build échoue s'ils sont périmés. Le serveur (`app/src/lib/server/devis.ts`) importe directement `partage/`.
- Fiches pratiques : `site/aide-informatique.html` (30 fiches) ; recherche dans `site/fiches.js` ; PDF régénérés par `npm run pdf:fiches`. Copie hors ligne supprimée (D-021) : `site/hors-ligne.js` ne sert plus qu'à désinstaller l'ancien service worker.
- Outillage (racine, jamais publié) : Node 22, npm (`package-lock.json`), ESLint 10, html-validate, Vitest, Playwright + axe-core, CI GitHub Actions (`.github/workflows/qualite.yml`) avec gitleaks et vérification du paquet Cloudflare ; Dependabot mensuel (`.github/dependabot.yml`).
- Application (espace client, paiement, CRM, planning) dans `app/` (D-010) : SvelteKit 3 + Svelte 5 (TypeScript, rendu serveur, adaptateur Node), PostgreSQL 16 via `pg`, migrations SQL réversibles node-pg-migrate, Argon2id via `@node-rs/argon2`, paiement Stripe Checkout + factures Stripe via le SDK officiel `stripe` (D-020, remplace Mollie). Hébergement UE.
- Particularités SvelteKit 3 : configuration dans `app/vite.config.ts` (pas de svelte.config.js) ; imports `#lib/...` avec extension (`#lib/server/journal.ts`) ; types des hooks dans `@sveltejs/kit/hooks` ; contrôle d'origine CSRF actif par défaut.

## Arborescence
- `app/` : application serveur (`src/lib/server/` : configuration, base, journal, limiteur ; `migrations/` ; `e2e/`).
- `site/` : tout ce qui est servi publiquement, à la racine du domaine. Une page a une seule adresse, sans « .html » (D-042) : liens internes `/page` et `/` pour l'accueil ; la redirection 301 depuis `/page.html` est générée pour chaque page.
- `partage/` : données et calcul communs au site et au serveur.
- `scripts/` : `generer-partage.mjs` (génère les fichiers du site depuis partage/), `generer-pdf-fiches.mjs` (PDF des fiches), `generer-cloudflare.mjs` (publication Cloudflare), `verifier-publication.mjs` (vérification du dossier publié, lancée par `npm run build` et `npm run build:cloudflare`), `serveur-local.mjs` (serveur local avec les en-têtes de netlify.toml et les redirections publiées).
- `tests/unit/` (Vitest), `tests/e2e/` (Playwright).
- `docs/` : suivi du projet (privé, non publié).

## Commandes
- Installer : `npm ci`
- Lint : `npm run lint` (ESLint + html-validate)
- Tests unitaires : `npm test`
- Tests end-to-end : `npm run test:e2e` (démarre `scripts/serveur-local.mjs` sur le port 4173 ; inclut axe WCAG 2.2 AA). Le test de l'espace client (`portail.spec.js`) lit la page construite : lancer `npm run build:cloudflare` après toute modification du portail.
- Modifier un tarif ou une donnée légale (identité, mention de TVA, hébergeur, médiateur) : éditer `partage/catalogue.json`, puis `npm run generer`, qui recopie aussi les valeurs dans les éléments `data-config` de `site/*.html` (D-040).
- Modifier ou ajouter une fiche : éditer `site/aide-informatique.html` (et `site/fiches.js` pour la recherche), puis `npm run pdf:fiches` ; les tests vérifient numérotation, liste, données structurées et nombre de pages des PDF.
- Build : `npm run build` (vérifie que les fichiers générés sont à jour, puis site/ : aucun fichier privé, scripts inline couverts par la CSP, liens locaux et redirections valides)
- Tout vérifier : `npm run check`
- Serveur local : `npm run serve` puis http://127.0.0.1:4173
- Application (`cd app`) : `npm ci`, `npm run check` (types), `npm test` (unitaires + base PostgreSQL de test), `npm run test:e2e` (avec un faux Stripe local, webhooks signés), `npm run build`, puis démarrage `node serveur.js`.
- Migrations (`cd app`, variable `DATABASE_URL`) : `npm run migrer`, `npm run migrer:annuler` (une étape), `npm run migration:creer -- nom`. Chaque fichier SQL contient `-- Up Migration` et `-- Down Migration`.
- Variables de l'application : voir `app/.env.example` (`DATABASE_URL`, `ORIGIN`, `SMTP_URL`, `ADDRESS_HEADER`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`…).
- Base locale : `service postgresql start` ; bases `itpro_dev` et `itpro_test` (voir `app/.env.example`).
- Après modification d'un script inline : recalculer son hash sha256 dans la CSP de `netlify.toml` (le build échoue sinon).

## Règles non négociables
- Ne jamais manipuler de numéros de carte. Paiement uniquement via Stripe Checkout (D-020 : Mollie retiré).
- Ne jamais faire confiance à un montant ou un prix envoyé par le client : recalcul serveur (`calculerDevisServeur`, montants en centimes).
- Tout webhook : vérification de signature + idempotence.
- Mots de passe : Argon2id. Cookies : HttpOnly, Secure, SameSite.
- Toute lecture/écriture de ressource vérifie que l'utilisateur connecté en est propriétaire (anti-IDOR), avec un test.
- Une facture émise n'est jamais modifiée ni supprimée. Correction = avoir. Numérotation sans trou.
- Migrations versionnées et réversibles. Jamais de modification manuelle en production.
- Aucun secret dans le dépôt. Variables d'environnement uniquement.
- Aucune donnée personnelle dans les journaux.

## Direction artistique (D-023)
Aucun de ces signes sur le site : flèches décoratives, points ornementaux, surtitres au-dessus des titres, fond crème, mot isolé en italique, étincelles, tout en cartes, mot « simple », sections numérotées décoratives, rond vert de statut, halo flou, Instrument Serif, bordure colorée à gauche, trois blocs identiques par réflexe, pastilles, mot « vrai », chiffres inventés (utiliser `[À RENSEIGNER]`), phrases de deux mots, apparition au défilement, effet pixel. Exceptions fonctionnelles : flèches d'un enchaînement d'étapes dans une fiche, numéros d'étapes et de fiches renvoyés dans le texte, cases à cocher, onglets et filtres, offres à comparer, « Mode simplifié » (réglage d'accessibilité).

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
