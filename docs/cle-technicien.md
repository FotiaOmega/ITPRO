# Clé USB technicien ITPRO68 — préparation et procédures

Document interne, non publié. Usage : dépannage à domicile sur le matériel du client, avec son accord.

## Règle d'or : autorisation avant tout

Avant de toucher à un accès (mot de passe, session, disque) :

- Faire signer l'autorisation sur le bon d'intervention : « Le client, propriétaire de l'appareil, autorise ITPRO68 à réinitialiser le mot de passe de sa session et à intervenir sur son système. »
- Réinitialiser un mot de passe rend l'accès au propriétaire ; ce n'est pas lire ses données. Ne pas ouvrir les fichiers personnels sans raison liée à la panne.
- Noter sur le bon ce qui a été fait (ex. « session passée en compte local, nouveau mot de passe remis au client »).
- Ne jamais intervenir sur un appareil dont le client n'est pas le propriétaire légitime (matériel d'un tiers, machine volée présumée : refuser).

## Contenu de la clé

Base : **Ventoy** sur une clé de 64 Go ou plus. On dépose des fichiers ISO sur la clé ; Ventoy affiche un menu de démarrage. Pour ajouter ou retirer un outil, copier ou supprimer son ISO.

Installation de Ventoy : télécharger depuis le site officiel (ventoy.net), lancer `Ventoy2Disk`, choisir la clé, Install. **Efface la clé** : la préparer à vide. Garder une partition de données pour y mettre les ISO et vos utilitaires portables.

### Outils à déposer (ISO)

| Besoin | Outil | Note |
|---|---|---|
| Mot de passe (comptes **locaux**) | Hiren's BootCD PE | Contient NTPWEdit et Lazesoft. Le plus complet. |
| Mot de passe, variante légère | Offline NT Password & Registry Editor | Secours si Hiren's ne démarre pas. |
| Mémoire vive | MemTest86 | Laisser tourner au moins un passage complet. |
| État du disque (SMART) | Inclus dans Hiren's PE (CrystalDiskInfo) | Vérifier avant de promettre une réparation. |
| Antivirus de secours amorçable | ESET SysRescue **ou** Kaspersky Rescue Disk | Pour une machine trop infectée pour démarrer. |
| Sauvegarde / récupération de données | Ubuntu Live (ou autre Linux live) | Copier photos et documents avant toute manipulation. |
| Partitions | GParted | |
| Clonage de disque | Clonezilla | Avant remplacement de disque ou SSD. |

Garder aussi, sur la partition de données : les versions portables de vos outils Windows habituels (nettoyage, pilotes, navigateur), et un dossier avec vos modèles de bon d'intervention.

## Procédure : réinitialiser un mot de passe de session (compte local)

1. **Vérifier d'abord trois choses** (voir « Pièges » plus bas) : compte local ou Microsoft ? disque chiffré BitLocker ? Secure Boot ?
2. Démarrer sur la clé : insérer, allumer, appuyer sur la touche du menu de démarrage (souvent F12, F9, Échap ou F2 selon la marque). Choisir la clé USB, puis l'outil dans le menu Ventoy.
3. Avec Hiren's PE : ouvrir NTPWEdit ou Lazesoft Password, sélectionner le disque Windows, choisir le compte, effacer ou remplacer le mot de passe.
4. Redémarrer sans la clé, vérifier l'ouverture de session.
5. Remettre un mot de passe choisi par le client (ne pas laisser la session sans mot de passe), le lui noter, lui faire changer s'il préfère.
6. Réactiver Secure Boot dans le BIOS si vous l'aviez désactivé.
7. Noter l'intervention sur le bon.

## Pièges fréquents

- **Compte Microsoft (en ligne).** Sur beaucoup de PC récents, la session est liée à une adresse Microsoft, pas à un compte local. On ne la réinitialise pas hors ligne : soit passer la session en compte local, soit guider le client vers account.microsoft.com depuis un autre appareil. Prévenir le client : pas de fausse promesse.
- **BitLocker (disque chiffré).** Sans la **clé de récupération** (48 chiffres, liée au compte Microsoft du client ou notée par lui), aucun outil ne contourne le chiffrement, et c'est normal : c'est une sécurité. La demander au client avant de commencer. Si le disque est chiffré et la clé introuvable, ne pas insister.
- **Secure Boot.** Peut empêcher de démarrer sur la clé. Le désactiver dans le BIOS le temps de l'intervention, puis le réactiver.
- **Démarrage USB désactivé.** Certains BIOS exigent d'activer le démarrage USB ou de changer l'ordre de démarrage.

## Entretien de la clé

- Mettre à jour les ISO (surtout l'antivirus de secours) régulièrement : un antivirus de secours périmé ne sert à rien.
- Vérifier la clé après chaque intervention (une clé USB s'use) ; en garder une deuxième prête.
- Ne pas y stocker de données de clients entre deux visites ; effacer la partition de données après usage.
