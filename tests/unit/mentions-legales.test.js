// Mentions légales, conditions et TVA (lot 3, D-040) : une seule source (partage/catalogue.json), reprise à l'identique
// sur toutes les pages, et textes officiels du code de la consommation recopiés mot pour mot.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import catalogue from "../../partage/catalogue.json" with { type: "json" };
import { fichiersGeneres, remplirConfig } from "../../scripts/generer-partage.mjs";

const lire = f => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
const lister = (dossier, motif) => readdirSync(new URL(`../../${dossier}/`, import.meta.url), { recursive: true })
  .map(f => `${dossier}/${f}`.replaceAll("\\", "/")).filter(f => motif.test(f));
const c = catalogue.config;
const officiels = JSON.parse(lire("tests/unit/textes-officiels.json"));
const pages = lister("site", /\.html$/);
const A_COMPLETER = "[À COMPLÉTER]";

/** Texte lu par le visiteur : sans balises ni commentaires, apostrophes, guillemets et espaces uniformisés. */
const texte = html => html
  .replace(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<svg\b[\s\S]*?<\/svg>/g, " ")
  .replace(/<\/?(?:p|li|ul|ol|div|h[1-6]|section|br|button)\b[^>]*>/g, "\n").replace(/<[^>]+>/g, "")
  .replaceAll("&nbsp;", " ").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
const uni = t => t.replaceAll("’", "'").replace(/[ \u00a0\u202f\t\r\n]+/g, " ").trim();
const bloc = (html, id) => {
  const debut = html.search(new RegExp(`<(\\w+)\\b[^>]*\\bid="${id}"`));
  if (debut < 0) return "";
  const nom = html.slice(debut + 1).match(/^\w+/)[0];
  let niveau = 0;
  for (const m of html.slice(debut).matchAll(new RegExp(`<(/?)${nom}\\b[^>]*>`, "g"))) {
    niveau += m[1] ? -1 : 1;
    if (!niveau) return html.slice(debut, debut + m.index + m[0].length);
  }
  return html.slice(debut);
};
const pied = html => (html.match(/<footer>[\s\S]*?<\/footer>/) || [""])[0];
const fenetre = html => bloc(html, "legal-modal");

describe("données légales : une seule source", () => {
  it("le catalogue porte l’identité validée par Guillaume", () => {
    expect(c).toMatchObject({
      brand: "ITPRO68",
      owner: "Guillaume Kienlen",
      legalName: "Guillaume Kienlen",
      statut: "Entrepreneur individuel (micro-entreprise, régime spécial BNC)",
      adresse: "12 rue des Muguets, 68870 Bartenheim, France",
      siren: "109 602 565",
      siret: "109 602 565 00011",
      codeApe: "62.02A",
      mentionTva: "TVA non applicable, art. 293 B du CGI",
      hebergeur: "Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, États-Unis",
      hebergeurUrl: "https://www.cloudflare.com"
    });
    expect(c.siret.startsWith(c.siren)).toBe(true);
  });

  it("le médiateur et la durée du journal Brevo sont renseignés, ou visiblement à compléter", () => {
    for (const cle of ["mediateurNom", "mediateurSite", "mediateurAdresse", "dureeJournalBrevo"]) expect(c[cle], cle).toMatch(/\S/);
  });

  it("« npm run generer » recopie la valeur du catalogue dans chaque élément data-config", () => {
    const config = { siret: "1 & 2", prix: 19, vide: "" };
    expect(remplirConfig('<b data-config="siret">ancien</b> <i class="x" data-config="prix">?</i>', config)).toBe('<b data-config="siret">1 &amp; 2</b> <i class="x" data-config="prix">19</i>');
    expect(remplirConfig('<span data-config="vide">ancien</span>', config)).toBe('<span data-config="vide"></span>');
    expect(remplirConfig("<p>siret</p>", config)).toBe("<p>siret</p>");
  });

  it("changer la mention de TVA la change aussi dans les données structurées de la page", () => {
    const page = mention => `<p>Franchise : <span data-config="mentionTva">${mention}</span>.</p><script type="application/ld+json">{"text":"Franchise : ${mention}."}</script><script>"${mention}"</script>`;
    expect(remplirConfig(page("ancienne"), { mentionTva: "nouvelle" })).toBe(page("nouvelle").replace('<script>"nouvelle"', '<script>"ancienne"'));
  });

  it("une clé inconnue ou un élément data-config qui contient d’autres balises est refusé", () => {
    expect(() => remplirConfig('<b data-config="siert">x</b>', { siret: "1" })).toThrow(/siert/);
    expect(() => remplirConfig('<b data-config="siret"><i>x</i></b>', { siret: "1" })).toThrow(/siret/);
  });

  it("toutes les pages sont vérifiées par le build", () => {
    expect(Object.keys(fichiersGeneres())).toEqual(expect.arrayContaining(pages));
    expect(pages.length).toBeGreaterThanOrEqual(26);
  });

  it("chaque [À COMPLÉTER] vient du catalogue : un seul fichier à remplir", () => {
    for (const page of pages) {
      const libre = lire(page).replace(/<(\w+)\b[^>]*\bdata-config="\w+"[^>]*>[^<]*<\/\1>/g, "");
      expect(libre.includes(A_COMPLETER), page).toBe(false);
    }
  });
});

describe("mention de TVA : une rédaction, une constante", () => {
  const sources = [...lister("site", /\.(html|js)$/), ...lister("worker", /\.js$/), ...lister("app/src", /\.(ts|svelte)$/), ...lister("partage", /\.(js|json)$/)];

  it("aucune autre rédaction dans le site, le Worker, le portail et l’application", () => {
    for (const f of sources) {
      const t = lire(f);
      expect(t.replaceAll(c.mentionTva, ""), f).not.toMatch(/293\s*B|CIBS|L\.?\s*223-3|TVA (?:est )?non applicable/i);
    }
  });

  it("le code lit la mention dans le catalogue, il ne la recopie pas", () => {
    const code = sources.filter(f => !f.endsWith(".html") && !/\.spec\.ts$/.test(f) && !["partage/catalogue.json", "site/services.js"].includes(f));
    for (const f of code) expect(lire(f).includes(c.mentionTva), f).toBe(false);
  });

  it("dans les pages, seules les données structurées la portent en dehors d’un élément data-config", () => {
    for (const page of pages) {
      const html = lire(page).replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/<(\w+)\b[^>]*\bdata-config="mentionTva"[^>]*>[^<]*<\/\1>/g, "");
      expect(html.includes("TVA non applicable"), page).toBe(false);
    }
  });
});

describe("mentions légales sur chaque page", () => {
  it.each(pages)("%s : la fenêtre porte toutes les mentions obligatoires", page => {
    const t = uni(texte(fenetre(lire(page))));
    for (const attendu of [
      "Éditeur et directeur de la publication", c.owner, c.statut, `nom commercial ${c.brand}`, c.adresse, c.siren, c.siret, `Code APE ${c.codeApe}`,
      c.phoneDisplay, c.email, `Hébergement : ${c.hebergeur}`, c.hebergeurUrl, c.mentionTva
    ]) expect(t, attendu).toContain(uni(attendu));
  });

  it.each(pages)("%s : le pied de page donne l’identité, la TVA et les liens légaux", page => {
    const html = pied(lire(page));
    const t = uni(texte(html));
    expect(t).toContain("ITPRO68 — Guillaume Kienlen (EI)");
    expect(t).toContain(c.siret);
    expect(t).toContain(c.mentionTva);
    for (const lien of ["conditions.html", "confidentialite.html", "garantie.html"]) expect(html, lien).toMatch(new RegExp(`href="/?${lien.replace(".", "\\.")}"`));
  });

  it("le nom s’écrit d’une seule façon", () => {
    for (const f of [...pages, "site/simulateur.js", "site/services.js", "app/src/routes/+layout.svelte"]) expect(lire(f).includes("KIENLEN"), f).toBe(false);
  });

  it("l’adresse postale reste dans les textes légaux : ni pied de page, ni données structurées", () => {
    for (const page of pages) {
      const html = lire(page);
      expect(pied(html).includes("Muguets"), page).toBe(false);
      for (const [script] of html.matchAll(/<script\b[\s\S]*?<\/script>/g)) expect(script.includes("Muguets"), page).toBe(false);
    }
  });
});

describe("conditions.html : textes officiels et données du catalogue", () => {
  const html = pages.includes("site/conditions.html") ? lire("site/conditions.html") : "";
  const t = uni(texte(html));

  it("la page existe et figure dans le plan du site", () => {
    expect(pages).toContain("site/conditions.html");
    expect(lire("site/sitemap.xml")).toContain("<loc>https://itpro68.com/conditions.html</loc>");
  });

  it("l’encadré de la garantie légale reprend l’annexe à l’article D. 211-2 mot pour mot", () => {
    const encadre = uni(texte(bloc(html, "encadre-garantie-legale")));
    expect(encadre).toBe(uni(officiels.garantieLegale.lignes.join(" ")));
  });

  it("le formulaire de rétractation reprend l’annexe à l’article R. 221-1 mot pour mot, avec les coordonnées de Guillaume", () => {
    const formulaire = uni(texte(bloc(html, "formulaire-retractation")));
    const attendu = officiels.formulaireRetractation.lignes.join(" ")
      .replace(/\[le professionnel insère ici[^\]]*\]/, `${c.owner}, ${c.brand}, ${c.adresse}, ${c.email}`);
    expect(formulaire).toBe(uni(attendu));
  });

  it("l’information sur la rétractation reprend l’annexe à l’article R. 221-3, avec les options des prestations de services", () => {
    const a = officiels.avisRetractation;
    const attendu = a.lignes.filter(l => l !== "(5)").map(l => l
      .replace("le jour (1).", `le jour ${a.option1a}`)
      .replace("nous notifier (2)", `nous notifier (${c.owner}, ${c.brand}, ${c.adresse}, ${c.phoneDisplay}, ${c.email})`)
      .replace("obligatoire (3).", "obligatoire.").replace("frais pour vous (4).", "frais pour vous.")
      .replace(/^\(6\)$/, a.option6.replace(" ou la fourniture d'eau/de gaz/d'électricité/de chauffage urbain [supprimer les mentions inutiles]", "")));
    expect(uni(texte(bloc(html, "avis-retractation")))).toBe(uni(attendu.join(" ")));
    expect(attendu.join(" ")).not.toMatch(/\(\d\)|\[/);
  });

  it("les abonnements sont au prix du catalogue", () => {
    const club = uni(texte(bloc(html, "club")));
    expect(club).toContain(`${c.club.monthlyPrice} € par mois, sans engagement`);
    expect(club).toContain(`${c.club.memberDiscount * 100} % de remise`);
    expect(club).toContain(`jusqu'à ${c.club.freeTravelKm} km`);
    const pro = uni(texte(bloc(html, "professionnels")));
    expect(pro).toContain(`Essentiel, ${c.infogerance.essentielMensuel} € par mois`);
    expect(pro).toContain(`Sérénité, ${c.infogerance.serenitMensuel} € par mois`);
  });

  it("le médiateur du catalogue est affiché sur les conditions et sur la page garantie", () => {
    for (const page of ["site/conditions.html", "site/garantie.html"]) {
      const m = bloc(lire(page), "mediation-coordonnees");
      for (const cle of ["mediateurNom", "mediateurSite", "mediateurAdresse"]) expect(m, `${page} ${cle}`).toContain(`data-config="${cle}"`);
    }
    expect(t).toContain("dans l'année qui suit votre réclamation écrite");
  });

  it("aucun lien vers la plateforme européenne de règlement des litiges, fermée le 20 juillet 2025", () => {
    for (const page of pages) expect(lire(page), page).not.toMatch(/ec\.europa\.eu\/consumers\/odr|webgate\.ec\.europa\.eu\/odr/);
  });
});
