/* ITPRO68 — Source de vérité unique des tarifs, règles de compatibilité et liens externes */
/* Modifiez un tarif, votre lien Google ou votre lien Calendrier ici : tout le site suit automatiquement. */
window.ITPRO68_DATA = {
  "config": {
    "brand": "ITPRO68",
    "owner": "Guillaume Kienlen",
    "legalName": "Guillaume KIENLEN",
    "city": "Bartenheim",
    "postalCode": "68870",
    "phoneDisplay": "06 51 51 41 60",
    "phoneHref": "+33651514160",
    "email": "guillaume@kienlen.com",
    "siret": "109 602 565 00011",
    "domain": "https://itpro68.fr",
    "googleReviewUrl": "https://g.page/r/A_CONFIGURER_SUR_GOOGLE_BUSINESS/review",
    "googleFallbackUrl": "https://www.google.com/search?q=ITPRO68+Bartenheim",
    "whatsappUrl": "https://wa.me/33651514160",
    "bookingCalendarUrl": "https://calendar.app.google/gSfFqUoC1kNNZ9mm9",
    "referralBonusEur": 10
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
        "serenite_annuel"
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
      "90": {
        "saturday": 2,
        "tour": 15,
        "urgent": 35,
        "area": "Territoire de Belfort"
      },
      "67": {
        "saturday": 4,
        "tour": 20,
        "urgent": 45,
        "area": "Bas-Rhin"
      }
    }
  }
};
