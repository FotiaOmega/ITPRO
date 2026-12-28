import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyserHtml } from "../../scripts/verifier-publication.mjs";

// Référencement (D-043) : ce que chaque page annonce aux moteurs est exact, unique et visible par le visiteur.
const SITE = new URL("../../site/", import.meta.url);
const catalogue = JSON.parse(readFileSync(new URL("../../partage/catalogue.json", import.meta.url), "utf8"));
const lire = fichier => readFileSync(new URL(fichier, SITE), "utf8");
const objets = noeud => noeud === null || typeof noeud !== "object" ? [] : [noeud, ...Object.values(noeud).flatMap(objets)];
const texte = html => html.replace(/<[^>]+>/g, "").replaceAll("&nbsp;", " ").replaceAll("&amp;", "&").replace(/\s+/g, " ").trim();
const meta = (balises, nom) => balises.find(b => b.nom === "meta" && (b.attrs.name === nom || b.attrs.property === nom))?.attrs.content;

const pages = readdirSync(SITE).filter(f => f.endsWith(".html")).map(fichier => {
  const html = lire(fichier), balises = analyserHtml(html);
  const blocs = [...html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  return { fichier, html, balises, donnees: objets(blocs), titre: texte(html.match(/<title>([\s\S]*?)<\/title>/)[1]), description: meta(balises, "description") };
}).filter(({ balises }) => !meta(balises, "robots").includes("noindex"));
const page = fichier => pages.find(p => p.fichier === fichier);
const prix = id => catalogue.particuliers.find(p => p.id === id).price;

describe("accueil : la marque", () => {
  it("le nom du site est la marque, le même partout", () => {
    const { donnees, balises, titre } = page("index.html");
    const sites = donnees.filter(o => o["@type"] === "WebSite");
    expect(sites.map(o => o.name)).toEqual([catalogue.config.brand]);
    expect(sites[0].alternateName).toContain("itpro68.com");
    expect(meta(balises, "og:site_name")).toBe(catalogue.config.brand);
    expect(titre.startsWith(catalogue.config.brand)).toBe(true);
    expect(titre).toContain(catalogue.config.city);
  });
});

describe("toutes les pages indexables", () => {
  it.each(["titre", "description"])("chaque %s est unique", cle => {
    const valeurs = pages.map(p => p[cle]);
    expect(valeurs.filter((v, i) => valeurs.indexOf(v) !== i)).toEqual([]);
  });
  it.each(pages.map(p => [p.fichier, p]))("%s : titre court, un seul H1, partage identique", (_nom, p) => {
    expect(p.titre.length).toBeLessThanOrEqual(65);
    expect(p.balises.filter(b => b.nom === "h1")).toHaveLength(1);
    for (const nom of ["og:title", "twitter:title"]) expect(texte(meta(p.balises, nom))).toBe(p.titre);
    for (const nom of ["og:description", "twitter:description"]) expect(meta(p.balises, nom)).toBe(p.description);
  });
});

describe.each([
  ["cours-informatique-domicile.html", ["cours", "cours_carnet"]],
  ["depannage-informatique-distance.html", ["distance"]],
  ["installation-ordinateur-neuf.html", ["neuf"]],
  ["creation-site-internet.html", []] // sur devis : aucun prix à annoncer (D-044)
])("page de service %s", (fichier, ids) => {
  it("les prix annoncés aux moteurs sont ceux du catalogue, et visibles", () => {
    const { donnees, html, description } = page(fichier);
    const service = donnees.find(o => o["@type"] === "Service");
    expect((service.offers ?? []).map(o => Number(o.price))).toEqual(ids.map(prix));
    for (const id of ids) {
      expect(html).toContain(`data-price-id="${id}"`);
      expect(html).toContain(`/?pack=${id}#simulateur`);
    }
    for (const [, montant] of description.matchAll(/(\d+) €/g)) expect(ids.map(prix)).toContain(Number(montant));
  });
  it("chaque question annoncée aux moteurs est écrite sur la page, avec la même réponse", () => {
    const { donnees, html } = page(fichier);
    const visibles = [...html.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)].map(m => [texte(m[1]), texte(m[2])]);
    const annoncees = donnees.filter(o => o["@type"] === "Question").map(q => [q.name, q.acceptedAnswer.text]);
    expect(annoncees.length).toBeGreaterThan(2);
    expect(annoncees).toEqual(visibles);
  });
  it("l'accueil y mène", () => {
    expect(page("index.html").balises.some(b => b.nom === "a" && b.attrs.href === `/${fichier.replace(".html", "")}`)).toBe(true);
  });
});

describe("création de site internet (D-044)", () => {
  const ADRESSE = "/creation-site-internet";
  it("la page n'affiche aucun prix : tout passe par un devis", () => {
    expect(page("creation-site-internet.html").html.match(/<main[\s\S]*<\/main>/)[0]).not.toContain("€");
  });
  it.each(["index.html", "pro.html"])("%s : le menu d'ordinateur et le menu de téléphone y mènent", fichier => {
    for (const menu of [/<nav[^>]*class="desktop-nav"[\s\S]*?<\/nav>/, /<nav[^>]*id="mobile-drawer"[\s\S]*?<\/nav>/]) {
      expect(page(fichier).html.match(menu)[0]).toContain(`href="${ADRESSE}"`);
    }
  });
});
