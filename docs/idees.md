# Idées techniques et d'organisation (2026-12-16)

Document interne (non publié). Pour chaque idée : ce qu'elle apporte, la difficulté, qui fait quoi.
Les montants ne sont pas indiqués : les vérifier chez chaque fournisseur au moment de choisir.

| # | Idée | Difficulté | Qui | Statut |
|---|---|---|---|---|
| 1 | Facture électronique (réforme) | Faible | Guillaume (inscription), Claude (comparatif, adaptation de l'application) | À faire en priorité |
| 2 | Anti-spam Cloudflare Turnstile sur les formulaires | Faible | Claude | En cours |
| 3 | Google Search Console et Bing Webmaster Tools | Faible | Guillaume (compte), Claude (preuve DNS) | À faire |
| 4 | Alertes : site injoignable, demande bloquée | Faible à moyenne | Guillaume (UptimeRobot), Claude (alerte demande bloquée) | En cours (alerte) |
| 5 | Dépannage à distance avec relais RustDesk à soi | Moyenne à élevée | Guillaume (serveur), Claude (guide, configuration, page de téléchargement) | Plus tard |
| 6 | Supervision du parc des clients d'infogérance (RMM) | Élevée | Guillaume (serveur ou abonnement), Claude (plan d'installation et de sécurité) | À partir de 3 ou 4 clients |
| 7 | Mise en ligne de l'application (espace client, paiement, planning) | Élevée | Guillaume (hébergeur, clés), Claude (déploiement, tests) | Après Stripe |
| 8 | Résumé quotidien (demandes, agenda, avis, relances) | Moyenne | Claude, après connexion Gmail, Agenda, Google Business Profile | Plus tard |

## 1. Facture électronique

- Calendrier connu (à revérifier sur impots.gouv.fr, il a déjà été décalé) : réception obligatoire pour toutes les entreprises depuis le 1er septembre 2026 ; émission obligatoire pour les petites entreprises et micro-entrepreneurs à partir du 1er septembre 2027.
- Concerne les clients professionnels (infogérance, packs entreprise). Les particuliers ne sont pas concernés.
- Il faut une plateforme agréée (PDP). Plusieurs proposent une offre pour micro-entrepreneurs. Les factures Stripe ne suffisent pas pour les clients professionnels.

## 2. Turnstile

Vérification anti-robot invisible de Cloudflare sur les formulaires, en plus du champ piège et de la limite par adresse IP. Gratuit.

## 3. Search Console et Bing

Voir sur quelles recherches le site apparaît, être prévenu des erreurs, envoyer le plan du site (`sitemap.xml` existe déjà). Preuve de propriété : un enregistrement TXT ajouté dans la zone Cloudflare itpro68.com.

## 4. Alertes

- Site injoignable : service de surveillance gratuit (par exemple UptimeRobot) qui prévient par e-mail ou SMS.
- Demande bloquée : si une demande reste en file plus d'une heure (Brevo en panne), e-mail à Guillaume par un canal indépendant de Brevo, avec la demande.

## 5. RustDesk avec relais à soi

- Problème : la version gratuite de TeamViewer est réservée à l'usage personnel ; le pack « Coup de Pouce À Distance » est un usage professionnel.
- Solution : RustDesk (libre) avec son propre serveur relais.
- Étapes : louer un petit serveur (VPS) chez un hébergeur européen ; créer `relais.itpro68.com` dans Cloudflare ; installer le serveur RustDesk avec Docker ; configurer le logiciel client (adresse du relais et clé publique) ; le proposer au téléchargement sur le site ; tenir le serveur à jour.
- Difficulté : administration d'un serveur Linux (SSH, pare-feu, mises à jour).

## 6. Supervision des clients d'infogérance (RMM)

- But : voir l'état des postes des clients (disques, mises à jour, antivirus, sauvegardes) et recevoir des alertes avant la panne.
- Voie payante clé en main (NinjaOne, Atera…) ou voie libre hébergée soi-même (Tactical RMM).
- Points durs de Tactical RMM : serveur, domaine et certificats, mises à jour, déploiement des agents, et surtout sécurité (cet outil donne la main sur tous les postes de tous les clients : double authentification obligatoire, accès restreint).
- Conseil : commencer sans outil, passer à la supervision à partir de 3 ou 4 clients.

## 7. Mise en ligne de l'application

- Le code existe dans `app/` (comptes, commandes, paiement Stripe, anti-IDOR, tests).
- Il faut : un hébergement Node.js en Europe avec PostgreSQL géré (sauvegardes), l'adresse `espace.itpro68.com`, l'envoi des e-mails par Brevo, Stripe en réel avec son webhook, conditions de vente et registre RGPD à jour.
- Ordre : Stripe en test, puis hébergement, puis tests complets, puis ouverture.

## 8. Résumé quotidien

Tâche planifiée chaque matin : nouvelles demandes, rendez-vous du jour, avis Google à traiter, relances. Nécessite les connexions Gmail, Google Agenda et Google Business Profile.

## À installer par Guillaume sur son ordinateur

- Maintenant : RustDesk (côté technicien), un gestionnaire de mots de passe (par exemple Bitwarden), une application de double authentification sur le téléphone.
- Plus tard : rien d'autre ; les serveurs se louent en ligne.
