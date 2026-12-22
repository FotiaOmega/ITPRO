import { describe, expect, it } from "vitest";
import { chargerScripts } from "./charger-script.js";

const ctx = chargerScripts("services.js", "communes.js", "tarifs.js");
const DATA = ctx.window.ITPRO68_DATA;
const T = ctx.window.ITPRO68_TARIFS;
const catalogue = [...DATA.particuliers, ...DATA.pro];
const devis = (ids, commune = null, regulier = true) => T.calculerDevis(catalogue, DATA.travel, ids, commune, regulier);
const commune68 = km => ({ dept: "68", km });

describe("distanceKm", () => {
  it("vaut 0 au point d'origine", () => {
    expect(T.distanceKm(DATA.travel, DATA.travel.origin.lat, DATA.travel.origin.lon)).toBe(0);
  });
  it("applique le coefficient routier et arrondit au km", () => {
    // Mulhouse centre : 17,0 km à vol d'oiseau × 1,18 = 20,05 → 20 km (tranche 16–30 km, 10 €)
    expect(T.distanceKm(DATA.travel, 47.7494, 7.3253)).toBe(20);
  });
});

describe("fraisDeplacement", () => {
  it.each([[0, 0], [15, 0], [16, 10], [30, 10], [31, 15], [50, 15], [51, 20], [200, 20]])("68 à %i km → %i €", (km, frais) => {
    expect(T.fraisDeplacement(DATA.travel, commune68(km), true)).toBe(frais);
  });
  it.each([["90", true, 15], ["90", false, 35], ["67", true, 20], ["67", false, 45]])("tournée %s régulière=%s → %i €", (dept, reg, frais) => {
    expect(T.fraisDeplacement(DATA.travel, { dept, km: 999 }, reg)).toBe(frais);
  });
});

describe("calculerDevis", () => {
  it("sans prestation : total nul, libellé tiret", () => {
    const d = devis([]);
    expect(d.total).toBeNull();
    expect(T.libelleTotal(d)).toBe("—");
  });
  it("somme des packs + trajet", () => {
    const d = devis(["wifi", "nettoyage"], commune68(25));
    expect([d.totalPrestations, d.trajet, d.total]).toEqual([140, 10, 150]);
    expect(T.libelleTotal(d)).toBe("150 €");
  });
  it("commune manquante pour un pack sur place : en attente", () => {
    const d = devis(["wifi"]);
    expect(d.enAttente).toBe(true);
    expect(T.libelleTotal(d)).toBe("65 € + trajet");
  });
  it("pack à distance seul : aucun trajet, même sans commune", () => {
    const d = devis(["distance"]);
    expect([d.deplacement, d.enAttente, d.trajet, d.total]).toEqual([false, false, 0, 35]);
  });
  it("tournée 90 : forfait réduit ou individuel", () => {
    expect(devis(["wifi"], { dept: "90", km: 70 }).total).toBe(80);
    expect(devis(["wifi"], { dept: "90", km: 70 }, false).total).toBe(100);
  });
  it("prestation sur devis : pas de total chiffré, trajet indiqué à part", () => {
    expect(T.libelleTotal(devis(["diagnostic"], commune68(5)))).toBe("Sur devis");
    expect(T.libelleTotal(devis(["diagnostic"], commune68(25)))).toBe("Sur devis (+10 € de trajet)");
    expect(T.libelleTotal(devis(["diagnostic"]))).toBe("Sur devis + trajet");
    expect(devis(["diagnostic"], commune68(25)).total).toBeNull();
  });
  it("ignore un identifiant inconnu au lieu de planter ou d'accepter un prix", () => {
    expect(devis(["wifi", "pack-invente"], commune68(5)).total).toBe(65);
  });
  it("ne compte pas deux fois un pack répété", () => {
    expect(devis(["wifi", "wifi"], commune68(5)).total).toBe(65);
  });
});

describe("prix membre du Club (déplacement offert jusqu'à 30 km)", () => {
  const club = DATA.config.club;
  const membre = (ids, commune, regulier = true) => T.prixMembre(devis(ids, commune, regulier), commune, DATA.travel, club, regulier);
  it("la distance offerte aux membres est de 30 km, la remise de 30 %", () => {
    expect(club.freeTravelKm).toBe(30);
    expect(club.memberDiscount).toBe(0.3);
  });
  it.each([[0, 0], [15, 0], [16, 0], [30, 0], [31, 15], [50, 15], [51, 20]])("68 à %i km : déplacement membre %i €", (km, frais) => {
    expect(T.fraisDeplacementMembre(DATA.travel, commune68(km), true, club)).toBe(frais);
  });
  it.each([["90", true, 15], ["90", false, 35], ["67", true, 20], ["67", false, 45]])("tournée %s : tarif normal (régulière=%s) → %i €", (dept, reg, frais) => {
    expect(T.fraisDeplacementMembre(DATA.travel, { dept, km: 999 }, reg, club)).toBe(frais);
  });
  it("à 20 km : remise sur les prestations, déplacement offert (le non-membre paie 10 €)", () => {
    const m = membre(["wifi", "nettoyage"], commune68(20));
    expect(m).toEqual({ prestations: 98, deplacement: 0, total: 98 });
    expect(devis(["wifi", "nettoyage"], commune68(20)).total).toBe(150);
  });
  it("à 40 km : le déplacement reste au tarif normal", () => {
    expect(membre(["wifi"], commune68(40))).toEqual({ prestations: 46, deplacement: 15, total: 61 });
  });
  it("dans une tournée du 90 : remise sur les prestations, frais de tournée normaux", () => {
    expect(membre(["wifi"], { dept: "90", km: 60 })).toEqual({ prestations: 46, deplacement: 15, total: 61 });
  });
  it("à distance : pas de déplacement", () => {
    expect(membre(["distance"], null)).toEqual({ prestations: 25, deplacement: 0, total: 25 });
  });
  it("arrondi à l'euro, la moitié vers le haut : 165 € → 116 € (et non 115)", () => {
    expect(membre(["nettoyage", "ssd"], commune68(5))).toEqual({ prestations: 116, deplacement: 0, total: 116 });
  });
  it("oracle entier indépendant : tout montant de 0 à 3000 € (remise 30 %), et toute combinaison de packs", () => {
    const oracle = (total) => { const n = total * 7; return Math.floor(n / 10) + (n % 10 >= 5 ? 1 : 0); };
    for (let total = 1; total <= 3000; total++) {
      const d = { packs: [{}], surDevis: false, enAttente: false, totalPrestations: total, deplacement: false };
      expect(T.prixMembre(d, null, DATA.travel, club, true).prestations).toBe(oracle(total));
    }
    const ids = catalogue.map((s) => s.id);
    let comparees = 0;
    for (let masque = 1; masque < 1 << Math.min(ids.length, 12); masque++) {
      const choix = ids.filter((_, i) => masque & (1 << i));
      const d = devis(choix, commune68(5));
      if (d.surDevis || d.enAttente || !(d.totalPrestations > 0)) continue;
      expect(membre(choix, commune68(5)).prestations).toBe(oracle(d.totalPrestations));
      comparees++;
    }
    expect(comparees).toBeGreaterThan(100);
  });
  it("la remise ne s'applique jamais au déplacement : à 40 km il reste 15 € quel que soit l'arrondi", () => {
    expect(membre(["nettoyage", "ssd"], commune68(40))).toEqual({ prestations: 116, deplacement: 15, total: 131 });
  });
  it("aucun prix membre sans prestation, sur devis, ou commune manquante", () => {
    expect(membre([], null)).toBeNull();
    expect(membre(["wifi"], null)).toBeNull();
  });
});

describe("appliquerExclusions", () => {
  it("le pack ajouté retire ceux avec lesquels il est incompatible", () => {
    expect(T.appliquerExclusions(catalogue, "diagnostic", ["wifi", "nettoyage", "diagnostic"])).toEqual({ conserves: ["diagnostic"], retires: ["wifi", "nettoyage"] });
  });
  it("sans incompatibilité, rien n'est retiré", () => {
    expect(T.appliquerExclusions(catalogue, "wifi", ["wifi", "senior"]).retires).toEqual([]);
  });
});

describe("prochaineTournee (date en Europe/Paris)", () => {
  it("2e samedi du mois courant s'il n'est pas passé", () => {
    expect(T.prochaineTournee(2, { year: 2026, month: 12, day: 1 }).toISOString().slice(0, 10)).toBe("2026-12-12");
  });
  it("le jour même compte encore", () => {
    expect(T.prochaineTournee(2, { year: 2026, month: 12, day: 12 }).toISOString().slice(0, 10)).toBe("2026-12-12");
  });
  it("passe au mois suivant, y compris en changeant d'année", () => {
    expect(T.prochaineTournee(4, { year: 2026, month: 12, day: 27 }).toISOString().slice(0, 10)).toBe("2027-01-23");
  });
  it("mois commençant un samedi", () => {
    expect(T.prochaineTournee(1, { year: 2026, month: 8, day: 1 }).toISOString().slice(0, 10)).toBe("2026-08-01");
  });
});

describe("cohérence du catalogue", () => {
  it("identifiants uniques et prix entiers positifs", () => {
    const ids = catalogue.map(s => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of catalogue) if (!s.quote) expect(Number.isInteger(s.price) && s.price > 0, s.id).toBe(true);
  });
  it("chaque incompatibilité désigne un pack existant", () => {
    const ids = new Set(catalogue.map(s => s.id));
    for (const s of catalogue) for (const c of s.conflictsWith || []) expect(ids.has(c), `${s.id} → ${c}`).toBe(true);
  });
});

describe("resoudreCommune", () => {
  const rapides = DATA.travel.communesRapides;
  const annuaire = ctx.window.ITPRO68_COMMUNES || [];
  it("trouve une commune de la liste rapide, quelle que soit l'écriture du nom", () => {
    expect(T.resoudreCommune(rapides, annuaire, "68300", "saint louis")).toMatchObject({ nom: "Saint-Louis", dept: "68" });
  });
  it("commune inconnue ou code postal incohérent : null", () => {
    expect(T.resoudreCommune(rapides, annuaire, "68300", "Mulhouse")).toBeNull();
    expect(T.resoudreCommune(rapides, annuaire, "75001", "Paris")).toBeNull();
  });
});

describe("resoudreCommune avec l'annuaire complet", () => {
  const rapides = DATA.travel.communesRapides;
  const annuaire = ctx.window.ITPRO68_COMMUNES;
  it("une commune absente de la liste rapide vient de l'annuaire", () => {
    expect(T.resoudreCommune(rapides, annuaire, "68210", "Altenach")).toMatchObject({ dept: "68", lat: 47.6005, lon: 7.1077 });
  });
  it("pour une commune des deux listes, les coordonnées rapides priment (même tarif que la v8)", () => {
    const rapide = rapides.find(r => r[0] === "Altkirch");
    expect(T.resoudreCommune(rapides, annuaire, "68130", "Altkirch")).toMatchObject({ lon: rapide[3], lat: rapide[4] });
  });
});

describe("matrice d'acceptation de l'audit (montants attendus)", () => {
  const frais = (dept, km = 999) => ({ dept, km });
  const club = DATA.config.club;
  const membre = (ids, commune, regulier = true) => T.prixMembre(devis(ids, commune, regulier), commune, DATA.travel, club, regulier);
  it("Wi-Fi : Bartenheim et Rixheim 65 € (déplacement 0), Mulhouse 75 €, membre 46 €", () => {
    expect(devis(["wifi"], commune68(0)).total).toBe(65);
    expect(devis(["wifi"], commune68(15)).total).toBe(65);
    expect(devis(["wifi"], commune68(20)).total).toBe(75);
    expect(membre(["wifi"], commune68(20)).prestations).toBe(46);
  });
  it("Wi-Fi à Belfort : 80 € en tournée, 100 € individuel, membre en tournée 61 €", () => {
    expect(devis(["wifi"], frais("90"), true).total).toBe(80);
    expect(devis(["wifi"], frais("90"), false).total).toBe(100);
    expect(membre(["wifi"], frais("90"), true).total).toBe(61);
  });
  it("Wi-Fi à Strasbourg : 85 € en tournée, 110 € individuel", () => {
    expect(devis(["wifi"], frais("67"), true).total).toBe(85);
    expect(devis(["wifi"], frais("67"), false).total).toBe(110);
  });
  it("Nettoyage + SSD à Bartenheim : 165 €, estimation membre 116 €", () => {
    expect(devis(["nettoyage", "ssd"], commune68(0)).total).toBe(165);
    expect(membre(["nettoyage", "ssd"], commune68(0)).total).toBe(116);
  });
  it("une prestation sur devis ne crée aucun montant payable ni prix membre", () => {
    const d = devis(["pro_sur_mesure"], commune68(0));
    expect(d.surDevis).toBe(true);
    expect(d.total).toBeNull();
    expect(membre(["pro_sur_mesure"], commune68(0))).toBeNull();
  });
});
