/* ITPRO68 — Tarifs, règles de compatibilité et liens externes. Fichier généré par scripts/generer-partage.mjs : ne pas modifier, éditer partage/ puis lancer « npm run generer ». */
window.ITPRO68_DATA = {
  "config": {
    "brand": "ITPRO68",
    "owner": "Guillaume Kienlen",
    "legalName": "Guillaume Kienlen",
    "statut": "Entrepreneur individuel (micro-entreprise, régime spécial BNC)",
    "adresse": "12 rue des Muguets, 68870 Bartenheim, France",
    "city": "Bartenheim",
    "postalCode": "68870",
    "phoneDisplay": "06 51 51 41 60",
    "phoneHref": "+33651514160",
    "email": "contact@itpro68.com",
    "siren": "109 602 565",
    "siret": "109 602 565 00011",
    "codeApe": "62.02A",
    "mentionTva": "TVA non applicable, art. 293 B du CGI",
    "hebergeur": "Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, États-Unis",
    "hebergeurUrl": "https://www.cloudflare.com",
    "mediateurNom": "[À COMPLÉTER]",
    "mediateurSite": "[À COMPLÉTER]",
    "mediateurAdresse": "[À COMPLÉTER]",
    "dureeJournalBrevo": "[À COMPLÉTER]",
    "domain": "https://itpro68.com",
    "googleReviewUrl": "https://share.google/7KRQOUzUWUwb8N7RQ",
    "assurance": "",
    "reviews": [],
    "googleFallbackUrl": "https://www.google.com/search?q=ITPRO68+Bartenheim",
    "whatsappUrl": "https://wa.me/33651514160",
    "turnstileSiteKey": "0x4AAAAAAGz0EwMvmjAuRnhQ",
    "bookingCalendarUrl": "https://calendar.app.google/gSfFqUoC1kNNZ9mm9",
    "referralBonusEur": 10,
    "club": {
      "monthlyPrice": 19,
      "memberDiscount": 0.3,
      "freeTravelKm": 30
    },
    "infogerance": {
      "essentielMensuel": 59,
      "serenitMensuel": 119
    }
  },
  "particuliers": [
    {
      "id": "distance",
      "name": "Pack Coup de Pouce À Distance",
      "price": 35,
      "remote": true,
      "quote": false,
      "cat": "distance",
      "essential": false,
      "conflictsWith": [
        "diagnostic"
      ]
    },
    {
      "id": "senior",
      "name": "Pack Sérénité Senior & Anti-Arnaques",
      "price": 55,
      "remote": false,
      "quote": false,
      "cat": "essentiel",
      "essential": true,
      "conflictsWith": [
        "diagnostic"
      ]
    },
    {
      "id": "wifi",
      "name": "Pack Box Internet, Wi-Fi & Imprimante",
      "price": 65,
      "remote": false,
      "quote": false,
      "cat": "essentiel",
      "essential": true,
      "conflictsWith": [
        "diagnostic"
      ]
    },
    {
      "id": "sauvegarde",
      "name": "Pack Sauvegarde Photos & Fichiers",
      "price": 65,
      "remote": false,
      "quote": false,
      "cat": "familles",
      "essential": false,
      "conflictsWith": [
        "diagnostic"
      ]
    },
    {
      "id": "neuf",
      "name": "Pack Mise en Route PC / Tablette Neuf",
      "price": 70,
      "remote": false,
      "quote": false,
      "cat": "essentiel",
      "essential": false,
      "conflictsWith": [
        "diagnostic"
      ]
    },
    {
      "id": "nettoyage",
      "name": "Pack Nettoyage & Accélération PC Lent",
      "price": 75,
      "remote": false,
      "quote": false,
      "cat": "essentiel",
      "essential": true,
      "conflictsWith": [
        "grand_nettoyage",
        "diagnostic",
        "serenite_annuel"
      ]
    },
    {
      "id": "aidant",
      "name": "Pack Aidant (Visite pour un Proche)",
      "price": 75,
      "remote": false,
      "quote": false,
      "cat": "familles",
      "essential": false,
      "conflictsWith": [
        "diagnostic"
      ]
    },
    {
      "id": "grand_nettoyage",
      "name": "Pack Grand Nettoyage Complet",
      "price": 89,
      "remote": false,
      "quote": false,
      "cat": "essentiel",
      "essential": false,
      "conflictsWith": [
        "nettoyage",
        "diagnostic",
        "serenite_annuel"
      ]
    },
    {
      "id": "famille",
      "name": "Pack Famille / Multi-Appareils",
      "price": 99,
      "remote": false,
      "quote": false,
      "cat": "familles",
      "essential": false,
      "conflictsWith": [
        "diagnostic"
      ]
    },
    {
      "id": "serenite_annuel",
      "name": "Forfait Sérénité Annuel (2 passages / an)",
      "price": 129,
      "remote": false,
      "quote": false,
      "cat": "familles",
      "essential": false,
      "conflictsWith": [
        "nettoyage",
        "grand_nettoyage",
        "diagnostic"
      ]
    },
    {
      "id": "cours",
      "name": "Cours particulier à domicile (1 h)",
      "price": 40,
      "remote": false,
      "quote": false,
      "cat": "familles",
      "essential": false,
      "conflictsWith": [
        "diagnostic"
      ],
      "description": "À votre rythme : les bases, les démarches en ligne, le smartphone, les photos ou éviter les arnaques."
    },
    {
      "id": "cours_carnet",
      "name": "Carnet de 5 cours particuliers",
      "price": 170,
      "remote": false,
      "quote": false,
      "cat": "familles",
      "essential": false,
      "conflictsWith": [
        "diagnostic"
      ],
      "description": "Cinq séances d'une heure pour progresser dans la durée (34 € la séance)."
    },
    {
      "id": "demenagement",
      "name": "Pack Déménagement Numérique",
      "price": 89,
      "remote": false,
      "quote": false,
      "cat": "familles",
      "essential": false,
      "conflictsWith": [
        "diagnostic"
      ],
      "description": "Après un déménagement : box, Wi-Fi, imprimante, télé et appareils rebranchés et fonctionnels."
    },
    {
      "id": "ssd",
      "name": "Option : Remplacement par disque rapide SSD (hors pièce)",
      "price": 90,
      "remote": false,
      "quote": false,
      "cat": "option",
      "essential": false,
      "conflictsWith": [
        "diagnostic"
      ]
    },
    {
      "id": "diagnostic",
      "name": "Je ne sais pas encore / Diagnostic sur place ou par téléphone",
      "price": 0,
      "remote": false,
      "quote": true,
      "cat": "simple_only",
      "essential": true,
      "conflictsWith": [
        "distance",
        "senior",
        "wifi",
        "sauvegarde",
        "neuf",
        "nettoyage",
        "aidant",
        "grand_nettoyage",
        "famille",
        "ssd",
        "serenite_annuel",
        "demenagement",
        "cours",
        "cours_carnet"
      ]
    }
  ],
  "pro": [
    {
      "id": "pro_distance",
      "name": "Dépannage Express À Distance Pro",
      "price": 55,
      "remote": true,
      "quote": false,
      "cat": "postes",
      "conflictsWith": [
        "pro_sur_mesure"
      ]
    },
    {
      "id": "poste_pro",
      "name": "Pack Installation Poste Pro Clé en Main",
      "price": 120,
      "remote": false,
      "quote": false,
      "cat": "postes",
      "conflictsWith": [
        "journee_samedi",
        "pro_sur_mesure"
      ]
    },
    {
      "id": "backup_pro",
      "name": "Pack Sauvegarde Devis & Factures",
      "price": 160,
      "remote": false,
      "quote": false,
      "cat": "postes",
      "conflictsWith": [
        "journee_samedi",
        "pro_sur_mesure"
      ]
    },
    {
      "id": "phishing_tpe",
      "name": "Pack Sécurité Mail & Mots de Passe TPE",
      "price": 200,
      "remote": false,
      "quote": false,
      "cat": "postes",
      "conflictsWith": [
        "journee_samedi",
        "pro_sur_mesure"
      ]
    },
    {
      "id": "demi_journee",
      "name": "Forfait Demi-Journée Installation (Samedi)",
      "price": 295,
      "remote": false,
      "quote": false,
      "cat": "samedi",
      "conflictsWith": [
        "journee_samedi",
        "bilan_parc",
        "suivi_trimestriel",
        "pro_sur_mesure"
      ]
    },
    {
      "id": "nas_reseau",
      "name": "Pack Réseau Bureau, Wi-Fi & NAS Partagé",
      "price": 330,
      "remote": false,
      "quote": false,
      "cat": "samedi",
      "conflictsWith": [
        "journee_samedi",
        "pro_sur_mesure"
      ]
    },
    {
      "id": "suivi_trimestriel",
      "name": "Forfait Suivi & Tranquillité Pro (3 mois)",
      "price": 385,
      "remote": false,
      "quote": false,
      "cat": "suivi",
      "conflictsWith": [
        "journee_samedi",
        "demi_journee",
        "bilan_parc",
        "pro_sur_mesure"
      ]
    },
    {
      "id": "bilan_parc",
      "name": "Bilan Complet & Remise à Niveau TPE",
      "price": 425,
      "remote": false,
      "quote": false,
      "cat": "suivi",
      "conflictsWith": [
        "journee_samedi",
        "demi_journee",
        "suivi_trimestriel",
        "pro_sur_mesure"
      ]
    },
    {
      "id": "journee_samedi",
      "name": "Forfait Journée Complète Samedi (Tout-en-un)",
      "price": 520,
      "remote": false,
      "quote": false,
      "cat": "samedi",
      "conflictsWith": [
        "demi_journee",
        "bilan_parc",
        "suivi_trimestriel",
        "poste_pro",
        "backup_pro",
        "phishing_tpe",
        "nas_reseau",
        "pro_sur_mesure"
      ]
    },
    {
      "id": "pro_sur_mesure",
      "name": "Installation sur-mesure / Parc > 6 postes",
      "price": 0,
      "remote": false,
      "quote": true,
      "cat": "option",
      "conflictsWith": [
        "pro_distance",
        "poste_pro",
        "backup_pro",
        "phishing_tpe",
        "demi_journee",
        "nas_reseau",
        "suivi_trimestriel",
        "bilan_parc",
        "journee_samedi"
      ],
      "fromPrice": 750
    }
  ],
  "travel": {
    "origin": {
      "lat": 47.6347,
      "lon": 7.4753
    },
    "factor": 1.18,
    "bands": [
      {
        "maxKm": 15,
        "fee": 0
      },
      {
        "maxKm": 30,
        "fee": 10
      },
      {
        "maxKm": 50,
        "fee": 15
      },
      {
        "maxKm": null,
        "fee": 20
      }
    ],
    "tours": {
      "67": {
        "saturday": 4,
        "tour": 20,
        "urgent": 45,
        "area": "Bas-Rhin"
      },
      "90": {
        "saturday": 2,
        "tour": 15,
        "urgent": 35,
        "area": "Territoire de Belfort"
      }
    },
    "communesRapides": [
      [
        "Bartenheim",
        "68870",
        "68",
        7.4753,
        47.6347
      ],
      [
        "Sierentz",
        "68510",
        "68",
        7.4561,
        47.6553
      ],
      [
        "Blotzheim",
        "68730",
        "68",
        7.4956,
        47.6014
      ],
      [
        "Kembs",
        "68680",
        "68",
        7.5036,
        47.6889
      ],
      [
        "Saint-Louis",
        "68300",
        "68",
        7.5631,
        47.5894
      ],
      [
        "Huningue",
        "68330",
        "68",
        7.5833,
        47.5917
      ],
      [
        "Village-Neuf",
        "68128",
        "68",
        7.5697,
        47.6067
      ],
      [
        "Hégenheim",
        "68220",
        "68",
        7.5261,
        47.5619
      ],
      [
        "Habsheim",
        "68440",
        "68",
        7.4192,
        47.7294
      ],
      [
        "Rixheim",
        "68170",
        "68",
        7.4044,
        47.7422
      ],
      [
        "Mulhouse",
        "68100",
        "68",
        7.3359,
        47.7508
      ],
      [
        "Sausheim",
        "68390",
        "68",
        7.3728,
        47.7867
      ],
      [
        "Altkirch",
        "68130",
        "68",
        7.2392,
        47.6231
      ],
      [
        "Colmar",
        "68000",
        "68",
        7.3585,
        48.0794
      ],
      [
        "Belfort",
        "90000",
        "90",
        6.8628,
        47.638
      ],
      [
        "Delle",
        "90100",
        "90",
        6.9981,
        47.5072
      ],
      [
        "Beaucourt",
        "90500",
        "90",
        6.9256,
        47.4861
      ],
      [
        "Valdoie",
        "90300",
        "90",
        6.8414,
        47.6672
      ],
      [
        "Strasbourg",
        "67000",
        "67",
        7.7521,
        48.5734
      ],
      [
        "Sélestat",
        "67600",
        "67",
        7.4542,
        48.2594
      ],
      [
        "Obernai",
        "67210",
        "67",
        7.4819,
        48.4622
      ],
      [
        "Illkirch-Graffenstaden",
        "67400",
        "67",
        7.7144,
        48.5292
      ],
      [
        "Haguenau",
        "67500",
        "67",
        7.7906,
        48.8156
      ]
    ]
  }
};
