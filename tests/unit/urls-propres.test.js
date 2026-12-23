import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyserHtml } from "../../scripts/verifier-publication.mjs";

// Une page a une seule adresse : celle que Cloudflare sert directement, sans « .html » (D-042).
const SITE = new URL("../../site/", import.meta.url);
const DOMAINE = "https://itpro68.com";
const lire = fichier => readFileSync(new URL(fichier, SITE), "utf8");
const pages = readdirSync(SITE).filter(f => f.endsWith(".html"));
const adresse = page => (page === "index.html" ? "/" : `/${page.replace(/\.html$/, "")}`);
const pageDe = new Map(pages.map(page => [adresse(page), page]));

/** Toutes les chaînes d'un bloc de données structurées, avec leur clé. */
function chaines(noeud, cle = "") {
  if (typeof noeud === "string") return [[cle, noeud]];
  if (Array.isArray(noeud)) return noeud.flatMap(n => chaines(n, cle));
  return Object.entries(noeud ?? {}).flatMap(([c, n]) => chaines(n, c));
}

/** Tous les objets d'un bloc de données structurées. */
const objets = noeud => noeud === null || typeof noeud !== "object" ? [] : [noeud, ...Object.values(noeud).flatMap(objets)];

const site = new Map(pages.map(page => {
  const html = lire(page);
  const balises = analyserHtml(html);
  const blocs = [...html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  return [page, {
    balises,
    canonical: balises.filter(b => b.nom === "link" && b.attrs.rel === "canonical").map(b => b.attrs.href),
    ogUrl: balises.filter(b => b.nom === "meta" && b.attrs.property === "og:url").map(b => b.attrs.content),
    indexable: !balises.some(b => b.nom === "meta" && b.attrs.name === "robots" && b.attrs.content.includes("noindex")),
    objets: objets(blocs),
    donnees: chaines(blocs).filter(([, valeur]) => valeur.startsWith(DOMAINE)),
    ids: new Set(balises.map(b => b.attrs.id).filter(Boolean))
  }];
}));

/** Adresses du site citées par une page : liens, métadonnées et données structurées. */
function citees(page) {
  const { balises, donnees } = site.get(page);
  const attributs = balises.flatMap(b => ["href", "content"].map(cle => [cle, b.attrs[cle]]))
    .filter(([cle, valeur]) => valeur && (cle === "href" || valeur.startsWith(DOMAINE)));
  return [...attributs, ...donnees]
    .map(([cle, valeur]) => ({ cle, valeur, url: new URL(valeur.replaceAll("&amp;", "&"), DOMAINE + adresse(page)) }))
    .filter(({ url }) => url.origin === DOMAINE);
}

describe("adresses publiques sans .html", () => {
  it.each(pages)("%s : l'adresse de référence et l'adresse de partage sont celles de la page", page => {
    const { canonical, ogUrl } = site.get(page);
    expect(canonical).toEqual([DOMAINE + adresse(page)]);
    expect(ogUrl).toEqual([DOMAINE + adresse(page)]);
  });

  it.each(pages)("%s : aucun lien, aucune métadonnée ni donnée structurée ne passe par une adresse en .html", page => {
    expect(citees(page).filter(({ url }) => url.pathname.endsWith(".html")).map(({ valeur }) => valeur)).toEqual([]);
  });

  it.each(pages)("%s : chaque adresse du site citée mène à une page ou à un fichier publié, et à une ancre présente", page => {
    const fautes = citees(page).filter(({ cle, url }) => {
      const cible = pageDe.get(url.pathname);
      if (!cible) return url.pathname.endsWith("/") || !existsSync(new URL(`.${url.pathname}`, SITE));
      // Un « @id » nomme une donnée, pas un endroit de la page.
      return cle !== "@id" && url.hash.length > 1 && url.hash !== "#top" && !site.get(cible).ids.has(decodeURIComponent(url.hash.slice(1)));
    });
    expect(fautes.map(({ cle, valeur }) => `${cle} : ${valeur}`)).toEqual([]);
  });

  // L'entreprise et le site sont décrits à l'accueil ; toute autre donnée structurée décrit la page qui la porte.
  it.each(pages)("%s : les données structurées décrivent cette page, pas une autre", page => {
    const fautes = site.get(page).objets.filter(o => o["@type"]).flatMap(o => {
      const types = [o["@type"]].flat();
      const sujet = DOMAINE + (types.some(type => type === "LocalBusiness" || type === "WebSite") ? "/" : adresse(page));
      const adresses = [o["@id"]?.split("#")[0]];
      // Une offre et une ligne de liste mènent où elles veulent.
      if (!types.some(type => type === "Offer" || type === "ListItem")) adresses.push(o.url);
      if (types.includes("BreadcrumbList")) adresses.push(o.itemListElement.at(-1).item);
      return adresses.filter(a => a !== undefined && a !== sujet).map(a => `${types.join("+")} : ${a}`);
    });
    expect(fautes).toEqual([]);
  });

  it("le domaine est toujours écrit https://itpro68.com : ni http, ni www, ni adresse technique", () => {
    const textes = readdirSync(SITE, { recursive: true }).filter(f => /\.(html|js|css|xml|txt|webmanifest)$/.test(f));
    const adresses = textes.flatMap(f => [...lire(f).matchAll(/(?:https?:)?\/\/[\w.-]*(?:itpro68\.\w+|workers\.dev|netlify\.app)/gi)].map(([a]) => ({ f, a })));
    expect(adresses.length).toBeGreaterThan(pages.length);
    expect(adresses.filter(({ a }) => a !== DOMAINE && a !== "https://espace.itpro68.com")).toEqual([]);
  });

  it("le plan du site donne l'adresse de chaque page indexable, une seule fois", () => {
    const plan = [...lire("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    const attendues = pages.filter(page => site.get(page).indexable).map(page => DOMAINE + adresse(page));
    expect(plan.toSorted()).toEqual(attendues.toSorted());
  });
});
