import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lire = f => readFileSync(new URL(`../../site/${f}`, import.meta.url), "utf8");
const aide = lire("aide-informatique.html");
const fichesJs = lire("fiches.js");
const ids = [...aide.matchAll(/<article class="card help-sheet"[^>]*\sid="([^"]+)"/g)].map(m => m[1]);
const TOTAL = 30;

/** Nombre de pages d'un PDF (objets /Type /Page, hors /Pages). */
const pages = f => (readFileSync(new URL(`../../site/${f}`, import.meta.url)).toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;

describe("fiches pratiques (aide-informatique.html)", () => {
  it(`compte ${TOTAL} fiches, sans doublon`, () => {
    expect(ids).toHaveLength(TOTAL);
    expect(new Set(ids).size).toBe(TOTAL);
  });

  it("chaque fiche porte son numéro « Fiche n / total » en haut, au recto et au verso", () => {
    const articles = aide.split('<article class="card help-sheet"').slice(1);
    articles.forEach((article, i) => {
      const numeros = [...article.matchAll(/Fiche (\d+) \/ (\d+)/g)].map(m => `${Number(m[1])}/${m[2]}`);
      expect(numeros, ids[i]).toEqual(Array(3).fill(`${i + 1}/${TOTAL}`));
    });
  });

  it("chaque fiche a la même structure : 4 étapes, vérification, mise en garde, 3 cas au verso et un exemple d’appel", () => {
    const articles = aide.split('<article class="card help-sheet"').slice(1).map(a => a.split("</article>")[0]);
    articles.forEach((a, i) => {
      const id = ids[i];
      expect(a, id).toContain(`id="titre-${id}"`);
      expect((a.match(/<ol>([\s\S]*?)<\/ol>/)?.[1].match(/<li>/g) || []).length, id).toBe(4);
      for (const bloc of ['class="outcome"', 'class="caution"', 'class="paper-side sheet-back"', 'class="call-example"', 'class="status-line"'])
        expect(a, `${id} ${bloc}`).toContain(bloc);
      expect((a.match(/class="case"/g) || []).length, id).toBe(3);
    });
  });

  it("la liste des fiches reprend toutes les fiches, dans l’ordre, numérotées", () => {
    const liste = aide.split('<nav class="sheet-list"')[1].split("</nav>")[0];
    const liens = [...liste.matchAll(/href="#([^"]+)"[^>]*><span aria-hidden="true">(\d+)<\/span>/g)];
    expect(liens.map(m => m[1])).toEqual(ids);
    expect(liens.map(m => Number(m[2]))).toEqual(ids.map((_, i) => i + 1));
  });

  it("les données structurées (schema.org) listent les mêmes fiches", () => {
    const json = JSON.parse(aide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const liste = json["@graph"].find(n => n["@type"] === "WebPage").mainEntity;
    expect(liste.numberOfItems).toBe(TOTAL);
    expect(liste.itemListElement.map(e => e.url.split("#")[1])).toEqual(ids);
  });

  it("la recherche connaît le titre et des mots-clés de chaque fiche", () => {
    const bloc = nom => fichesJs.split(`const ${nom} = {`)[1].split("};")[0];
    for (const id of ids) {
      expect(bloc("titles"), id).toMatch(new RegExp(`(^|[\\s,{])"?${id}"?:`));
      expect(bloc("keywords"), id).toMatch(new RegExp(`(^|[\\s,{])"?${id}"?:`));
    }
  });

  it("aucune page n’annonce un nombre de fiches périmé", () => {
    for (const f of readdirSync(new URL("../../site/", import.meta.url)).filter(f => /\.(html|js)$/.test(f))) {
      const texte = lire(f);
      for (const m of texte.matchAll(/(\d+) fiches/g)) expect(Number(m[1]), `${f} : « ${m[0]} »`).toBe(TOTAL);
    }
  });

  it("les deux PDF à imprimer contiennent toutes les fiches (2 pages ou 1 page par fiche)", () => {
    expect(pages("fiches-itpro68.pdf")).toBe(2 * TOTAL);
    expect(pages("fiches-express-itpro68.pdf")).toBe(TOTAL);
  });

  it("les boutons de téléchargement annoncent le bon nombre de pages", () => {
    for (const f of ["index.html", "pro.html", "aide-informatique.html"]) {
      const texte = lire(f);
      for (const m of texte.matchAll(/Livret détaillé · (\d+) pages/g)) expect(Number(m[1]), f).toBe(2 * TOTAL);
      for (const m of texte.matchAll(/Version courte · (\d+) pages/g)) expect(Number(m[1]), f).toBe(TOTAL);
    }
  });
});
