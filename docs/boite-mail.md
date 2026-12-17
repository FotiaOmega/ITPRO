# Boîte contact@itpro68.com dans Gmail

Document interne (non publié). Objectif : recevoir **et** répondre en `contact@itpro68.com` depuis le Gmail de Guillaume, gratuitement, sans seconde boîte à surveiller.

## Comment ça marche aujourd'hui

- **Réception** : Cloudflare Email Routing transfère `contact@itpro68.com` vers le Gmail de Guillaume (D-029). Rien à changer.
- **Envoi** : à mettre en place ci-dessous. Gmail envoie les messages « en tant que » `contact@itpro68.com` en passant par le relais SMTP de Brevo. Le domaine itpro68.com y est déjà authentifié (DKIM `brevo1`/`brevo2`, DMARC), donc les messages ne finissent pas en indésirables.
- Le site envoie déjà ses e-mails depuis `contact@itpro68.com`. Depuis la PR 21, quand un client répond à l'accusé de réception, sa réponse arrive sur `contact@itpro68.com` et non plus sur l'adresse Gmail personnelle.

## 1. Créer une clé SMTP dans Brevo (5 minutes)

1. Se connecter sur https://app.brevo.com.
2. Menu en haut à droite (nom du compte) → **SMTP et API** → onglet **SMTP**.
3. Noter le **serveur** (`smtp-relay.brevo.com`), le **port** (`587`) et l'**identifiant** affiché (il ressemble à `xxxxxx@smtp-brevo.com`).
4. **Générer une nouvelle clé SMTP**, la nommer `Gmail contact`, la copier.

Cette clé est un mot de passe : elle ne s'envoie à personne (ni par chat, ni par e-mail) et ne s'enregistre nulle part ailleurs que dans Gmail à l'étape suivante. Si elle fuit : la supprimer dans Brevo et en générer une autre.

## 2. Ajouter l'adresse dans Gmail (sur ordinateur)

L'application mobile ne permet pas ce réglage : le faire depuis un navigateur.

1. Gmail → roue dentée → **Voir tous les paramètres** → onglet **Comptes et importation**.
2. Ligne **Envoyer des e-mails en tant que** → **Ajouter une autre adresse e-mail**.
3. Nom : `Guillaume Kienlen - ITPRO68` ; adresse : `contact@itpro68.com` ; laisser **Traiter comme un alias** coché → **Étape suivante**.
4. Serveur SMTP : `smtp-relay.brevo.com` ; port : `587` ; nom d'utilisateur : l'identifiant Brevo de l'étape 1 ; mot de passe : la clé SMTP ; **Connexion sécurisée TLS** → **Ajouter un compte**.
5. Gmail envoie un e-mail de confirmation à `contact@itpro68.com`, qui arrive dans ce même Gmail par le transfert : cliquer sur le lien (ou recopier le code).
6. Toujours dans **Comptes et importation**, ligne **Lorsque vous répondez à un message** : choisir **Répondre à partir de l'adresse à laquelle le message a été envoyé**.

Résultat : un message reçu sur `contact@` repart de `contact@` ; un message perso reçu sur le Gmail repart du Gmail.

### Les demandes du site

Les demandes du formulaire arrivent sur l'adresse Gmail (secret `EMAIL_DESTINATAIRE`, qui doit rester une adresse vérifiée de Cloudflare pour l'alerte D-031). En y répondant, Gmail proposerait donc le Gmail comme expéditeur : **cliquer sur le champ « De » et choisir `contact@itpro68.com`** avant d'envoyer. Si le Gmail sert surtout au travail, on peut à la place mettre `contact@` **par défaut** (lien « Utiliser par défaut ») et choisir **Toujours répondre à partir de l'adresse par défaut** : tous les messages partiront alors de `contact@`, y compris les messages personnels.

Sur téléphone (application Gmail), le choix de l'expéditeur se fait en touchant le champ **De** d'un nouveau message ou d'une réponse.

## 3. Vérifier que tout est en ordre

1. Écrire depuis `contact@itpro68.com` à une **autre** adresse (celle d'un proche, ou une adresse Outlook ou Yahoo).
2. Chez le destinataire : le message est dans la boîte de réception, pas dans les indésirables, et l'expéditeur affiché est `contact@itpro68.com`.
3. Dans Gmail, sur un message reçu de `contact@` : menu ⋮ → **Afficher l'original** → les lignes **SPF**, **DKIM** et **DMARC** indiquent `PASS`.

## 4. Signature

Gmail → **Voir tous les paramètres** → **Général** → **Signature** → **Créer** → nom `ITPRO68`, coller le texte ci-dessous, puis sous **Paramètres par défaut des signatures** choisir l'adresse `contact@itpro68.com` et la signature `ITPRO68` pour les nouveaux messages et les réponses. Enregistrer en bas de page.

```text
Guillaume Kienlen
ITPRO68 · Dépannage informatique à domicile
06 51 51 41 60 · itpro68.com
Bartenheim (68870)
```

Texte seul, sans image ni logo : les signatures avec images passent plus souvent en indésirables et s'affichent mal sur téléphone.

## 5. Libellés et filtres (tri automatique)

Dans la barre de recherche Gmail, taper la requête, cliquer sur l'icône de réglages à droite de la barre → **Créer un filtre** → cocher les actions indiquées → **Créer le filtre**.

| Requête à taper | Actions | Pour |
|---|---|---|
| `to:contact@itpro68.com` | Appliquer le libellé **ITPRO68** (nouveau libellé) ; Toujours marquer comme important | Tout ce qui arrive sur l'adresse pro |
| `from:contact@itpro68.com subject:"[ITPRO68"` | Appliquer le libellé **ITPRO68/Demandes du site** ; Activer le suivi (étoile) ; Toujours marquer comme important | Demandes de rappel, de rendez-vous et de devis envoyées par le site |
| `subject:"Demande bloquée"` | Appliquer le libellé **ITPRO68/Alertes** ; Toujours marquer comme important | Alerte quand une demande attend depuis plus d'une heure (D-031) |

Ne jamais cocher « Supprimer » ni « Ignorer la boîte de réception » sur ces filtres : une demande de client doit rester visible.

## 6. Limites à connaître

- Le compte Brevo gratuit permet 300 e-mails par jour **en tout** : ceux du site (demandes, accusés de réception) et ceux envoyés depuis Gmail en `contact@`. Largement suffisant pour l'activité actuelle ; un envoi groupé (newsletter) se fait par une campagne Brevo, pas depuis Gmail.
- Brevo garde un journal technique des envois (déjà mentionné dans la page de confidentialité).
- Plus tard, une fois les envois réguliers et sans rejet : passer DMARC de `p=none` à `p=quarantine` (D-029).

## 7. Ménage de sécurité restant

- Supprimer dans Brevo l'ancienne clé « MCP » qui ne sert plus (**SMTP et API** → onglet **Clés API**).
- Révoquer le jeton Netlify, le site Netlify étant fermé.
