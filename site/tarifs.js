/* Fichier généré par scripts/generer-partage.mjs : ne pas modifier, éditer partage/ puis lancer « npm run generer ». */
(function () {
  "use strict";
  /* ITPRO68 — Calcul des devis : fonctions pures, sans DOM ni réseau.
     SOURCE UNIQUE : partagée par le navigateur (copie générée dans site/tarifs.js)
     et par le serveur (app/src/lib/server/devis.ts). Après modification : npm run generer. */
  /** Distance routière estimée (km entiers) depuis l'origine : vol d'oiseau × coefficient. */
  function distanceKm(trajets, lat, lon) {
    var o = trajets.origin;
    var rad = Math.PI / 180;
    var a =
      Math.sin(((lat - o.lat) * rad) / 2) ** 2 +
      Math.cos(o.lat * rad) * Math.cos(lat * rad) * Math.sin(((lon - o.lon) * rad) / 2) ** 2;
    return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * trajets.factor);
  }

  /** Frais de déplacement pour une commune { dept, km }. `regulier` : tournée mensuelle (90, 67). */
  function fraisDeplacement(trajets, commune, regulier) {
    var tournee = trajets.tours[commune.dept];
    if (tournee) return regulier ? tournee.tour : tournee.urgent;
    return trajets.bands.find(function (b) {
      return b.maxKm === null || commune.km <= b.maxKm;
    }).fee;
  }

  /**
   * Frais de déplacement pour un membre du Club : offert jusqu'à `club.freeTravelKm` km autour de l'origine,
   * tarif normal au-delà. Les tournées (90, 67) restent au tarif normal : elles sont toujours plus loin.
   */
  function fraisDeplacementMembre(trajets, commune, regulier, club) {
    if (!trajets.tours[commune.dept] && commune.km <= club.freeTravelKm) return 0;
    return fraisDeplacement(trajets, commune, regulier);
  }

  /**
   * Estime le prix membre en appliquant la remise sur les prestations et le tarif de déplacement membre.
   * Les prix du simulateur sont indicatifs et non contractuels. Le serveur doit recalculer et valider
   * les montants avant d'établir un devis.
   * Renvoie `null` s'il n'y a rien à chiffrer (aucun pack, pack sur devis, commune manquante).
   */
  function prixMembre(devis, commune, trajets, club, regulier) {
    if (!devis.packs.length || devis.surDevis || devis.enAttente || devis.totalPrestations <= 0) return null;
    // Arithmétique entière (remise en dix-millièmes), arrondi à l'euro le plus proche, la moitié vers le haut :
    // 165 € avec 30 % de remise = 115,50 € → 116 €. Math.round sur un flottant donnait parfois 115.
    var remisePdm = Math.round(club.memberDiscount * 10000);
    var prestations = Math.floor((Math.round(devis.totalPrestations) * (10000 - remisePdm) + 5000) / 10000);
    var deplacement =
      devis.deplacement && commune ? fraisDeplacementMembre(trajets, commune, regulier !== false, club) : 0;
    return { prestations: prestations, deplacement: deplacement, total: prestations + deplacement };
  }

  function indexer(catalogue) {
    var index = {};
    catalogue.forEach(function (s) {
      index[s.id] = s;
    });
    return index;
  }

  /**
   * Calcule un devis à partir d'identifiants de packs (jamais de prix fournis par l'appelant).
   * Identifiants inconnus ignorés, doublons comptés une fois.
   * `total` vaut null s'il n'y a rien à chiffrer (aucun pack, pack sur devis ou commune manquante).
   */
  function calculerDevis(catalogue, trajets, ids, commune, regulier) {
    var index = indexer(catalogue);
    var vus = {};
    var packs = [];
    ids.forEach(function (id) {
      if (index[id] && !vus[id]) {
        vus[id] = true;
        packs.push(index[id]);
      }
    });
    var totalPrestations = packs.reduce(function (somme, s) {
      return somme + (s.quote ? 0 : s.price);
    }, 0);
    var deplacement = packs.some(function (s) {
      return !s.remote;
    });
    var surDevis = packs.some(function (s) {
      return s.quote;
    });
    var enAttente = deplacement && !commune;
    var tournee = deplacement && commune ? trajets.tours[commune.dept] || null : null;
    var trajet = deplacement && commune ? fraisDeplacement(trajets, commune, regulier !== false) : 0;
    var total = packs.length && !surDevis && !enAttente ? totalPrestations + trajet : null;
    return {
      packs: packs,
      totalPrestations: totalPrestations,
      deplacement: deplacement,
      surDevis: surDevis,
      enAttente: enAttente,
      tournee: tournee,
      trajet: trajet,
      total: total
    };
  }

  /** Libellé du total tel qu'affiché au visiteur. */
  function libelleTotal(devis) {
    if (!devis.packs.length) return "—";
    var libelle = devis.surDevis ? "Sur devis" : devis.totalPrestations + devis.trajet + " €";
    if (devis.enAttente) return libelle + " + trajet";
    if (devis.surDevis && devis.trajet) return libelle + " (+" + devis.trajet + " € de trajet)";
    return libelle;
  }

  /** Le pack `ajoute` retire de la sélection les packs listés dans son `conflictsWith`. */
  function appliquerExclusions(catalogue, ajoute, selection) {
    var pack = indexer(catalogue)[ajoute];
    var conflits = pack && Array.isArray(pack.conflictsWith) ? pack.conflictsWith : [];
    var conserves = [];
    var retires = [];
    selection.forEach(function (id) {
      if (id !== ajoute && conflits.indexOf(id) !== -1) retires.push(id);
      else conserves.push(id);
    });
    return { conserves: conserves, retires: retires };
  }

  /**
   * Date (minuit UTC) de la prochaine tournée : `rang`-ième samedi du mois.
   * `aujourdhui` = { year, month (1-12), day } exprimé en Europe/Paris ; le jour même compte.
   */
  function prochaineTournee(rang, aujourdhui) {
    for (var m = 0; m <= 1; m++) {
      var date = new Date(Date.UTC(aujourdhui.year, aujourdhui.month - 1 + m, 1));
      var jour = 1 + (6 - date.getUTCDay()) + (rang - 1) * 7;
      if (m === 0 && jour < aujourdhui.day) continue;
      date.setUTCDate(jour);
      return date;
    }
  }

  /** Date du jour en Europe/Paris, sous la forme { year, month, day }. */
  function aujourdhuiParis(maintenant) {
    var parties = {};
    new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(maintenant || new Date())
      .forEach(function (p) {
        parties[p.type] = Number(p.value);
      });
    return { year: parties.year, month: parties.month, day: parties.day };
  }

  /** Normalise un nom de commune pour la comparaison (accents, casse, tirets, apostrophes). */
  function normaliserNom(texte) {
    return String(texte || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/œ/g, "oe")
      .replace(/[-’'\s]+/g, " ")
      .trim();
  }

  /**
   * Retrouve une commune { nom, cp, dept, lat, lon } par code postal et nom, comme le simulateur :
   * les coordonnées de la liste rapide priment sur l'annuaire pour un même nom et département.
   * Lignes au format [nom, cp, dept, lon, lat]. Retourne null si la commune est inconnue.
   */
  function resoudreCommune(rapides, annuaire, cp, nom) {
    var cle = normaliserNom(nom);
    var trouver = function (lignes) {
      return lignes.find(function (r) {
        return r[1] === String(cp) && normaliserNom(r[0]) === cle;
      });
    };
    var ligne = trouver(rapides) || trouver(annuaire);
    if (!ligne) return null;
    var rapide = rapides.find(function (r) {
      return r[2] === ligne[2] && normaliserNom(r[0]) === cle;
    });
    var source = rapide || ligne;
    return { nom: ligne[0], cp: ligne[1], dept: ligne[2], lon: source[3], lat: source[4] };
  }

  window.ITPRO68_TARIFS = { distanceKm, fraisDeplacement, fraisDeplacementMembre, prixMembre, calculerDevis, libelleTotal, appliquerExclusions, prochaineTournee, aujourdhuiParis, normaliserNom, resoudreCommune };
})();
