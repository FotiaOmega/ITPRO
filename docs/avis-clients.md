# Demander un avis après une intervention

Interne, non publié. Objectif : obtenir de vrais avis Google, sans en inventer ni en acheter.

## Règles
- Demander à la fin de l'intervention, quand le client vient de refaire le geste qui posait problème. Le message part le jour même ou le lendemain.
- Une seule demande par client, pas de relance. Ne rien offrir en échange d'un avis (c'est interdit et ça fausse la note).
- Ne jamais écrire un avis à la place du client ni publier un avis qu'il n'a pas rédigé lui-même.
- Un avis ne s'affiche dans la section « Ce que disent mes clients » du site qu'avec l'accord du client, saisi à la main dans `partage/catalogue.json` (`config.reviews`), avec le prénom et la commune seulement, puis `npm run generer`.

## Lien d'avis
- Lien actuellement utilisé : celui de la fiche Google (`googleReviewUrl` dans `partage/catalogue.json`).
- Mieux : le lien direct de dépôt d'avis (forme `https://g.page/r/…/review`). Dans Google Business Profile : option de partage du formulaire d’avis (« Obtenir plus d’avis » ou « Demander des avis » selon l’écran), puis copier le lien. Le coller dans `googleReviewUrl`, puis `npm run generer`. Le site n'a rien d'autre à changer.

## Message SMS (à envoyer depuis le téléphone)
> Bonjour [Prénom], c'est Guillaume d'ITPRO68. Merci de m'avoir reçu aujourd'hui. Si vous êtes satisfait, un petit avis m'aiderait beaucoup : [lien]. Cela prend une minute. Bonne soirée !

## Message e-mail
Objet : Votre avis sur mon intervention

> Bonjour [Prénom],
>
> Merci de m'avoir accueilli [aujourd'hui / hier]. J'espère que [le problème résolu : l'imprimante, le Wi-Fi…] fonctionne bien.
>
> Si vous avez 1 minute, un avis sur ma fiche Google aide d'autres personnes à me trouver : [lien]
>
> Si quelque chose ne va pas, répondez simplement à ce message ou appelez-moi au 06 51 51 41 60 : je reviens vers vous.
>
> Guillaume Kienlen, ITPRO68

## Fiche mémo imprimable
Pas modifiée : la fiche mémo laissée sur place est le guide du geste à refaire. Une ligne « Un avis sur Google m'aide » avec le lien est possible, mais le client n'a alors qu'un lien papier à recopier. Le SMS est plus simple pour lui. À décider par Guillaume.
