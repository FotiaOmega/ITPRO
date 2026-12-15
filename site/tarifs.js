/* global module */
/* ITPRO68 — Calcul des devis : fonctions pures, sans DOM.
   Utilisé par simulateur.js dans le navigateur et destiné à être repris tel quel côté serveur (S-07).
   Les données (catalogue, trajets) viennent de services.js. */
(function (racine, fabrique) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = fabrique();
  else racine.ITPRO68_TARIFS = fabrique();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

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

  return {
    distanceKm: distanceKm,
    fraisDeplacement: fraisDeplacement,
    calculerDevis: calculerDevis,
    libelleTotal: libelleTotal,
    appliquerExclusions: appliquerExclusions,
    prochaineTournee: prochaineTournee,
    aujourdhuiParis: aujourdhuiParis
  };
});
