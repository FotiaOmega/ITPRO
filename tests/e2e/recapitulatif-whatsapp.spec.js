import { expect, test } from "@playwright/test";

// Une adresse https://wa.me/… part chez un tiers et reste dans l'historique du navigateur : elle ne contient aucune
// donnée saisie par le visiteur. Le récapitulatif complet se copie par une action explicite.
const NOM = "Jeanne Martin", TELEPHONE = "06 12 34 56 78", MESSAGE = "Mon ordinateur affiche un écran bleu", EMAIL = "jeanne@exemple.fr";
const PAGES = [
  { chemin: "/", pack: "wifi", total: "75 €", identite: ["Jeanne", "Martin", "Dupont", "Un proche"] },
  { chemin: "/pro.html", pack: "demi_journee", total: "305 €", identite: ["Jeanne", "Martin", "Garage Durand"] }
];
// Le navigateur arrête son défilement au pixel entier : un demi-pixel du message, haut de 26 px au moins, peut rester dehors.
const VISIBLE = { ratio: 0.98 };

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

async function remplir(page, { chemin, pack }) {
  await page.goto(chemin);
  await page.locator(`.srv-check[data-id="${pack}"]`).check();
  await page.locator("#to-step-2").click();
  await page.locator('.quick-city[data-nom="Mulhouse"]').click();
  await page.locator("#to-step-3").click();
  await page.locator("#client-name").fill(NOM);
  await page.locator("#client-phone").fill(TELEPHONE);
  await page.locator("#client-email").fill(EMAIL);
  await page.locator("#client-notes").fill(MESSAGE);
  if (chemin === "/") {
    await page.locator("#client-parrain").fill("M. Dupont");
    await page.locator('input[name="pour_qui"]').nth(1).check();
  } else await page.locator("#client-company").fill("Garage Durand");
}
const adresse = async (page, id) => new URL(await page.locator(id).getAttribute("href"));

for (const cas of PAGES) {
  const { chemin, total, identite } = cas;
  const saisie = [...identite, TELEPHONE, MESSAGE];

  test(`${chemin} : le lien WhatsApp garde la demande sans aucune donnée saisie`, async ({ page }) => {
    await remplir(page, cas);
    const lien = await adresse(page, "#direct-whatsapp-link");
    expect(lien.origin + lien.pathname).toBe("https://wa.me/33651514160");
    const texte = lien.searchParams.get("text");
    for (const utile of ["Mulhouse", total, "Créneau", "Packs"]) expect(texte).toContain(utile);
    for (const donnee of [...saisie, EMAIL, "0612345678", "Parrainage", "Contact", "Tél", "Détails"]) expect(decodeURIComponent(lien.href)).not.toContain(donnee);
  });

  test(`${chemin} : les liens E-mail et SMS, adressés à Guillaume, gardent les coordonnées`, async ({ page }) => {
    await remplir(page, cas);
    const corpsMail = (await adresse(page, "#direct-email-link")).searchParams.get("body");
    for (const donnee of saisie) expect(corpsMail).toContain(donnee);
    expect(decodeURIComponent(await page.locator("#direct-sms-link").getAttribute("href"))).toContain(NOM);
  });

  test(`${chemin} : le lien de réponse envoyé à Guillaume ne contient pas le nom du client`, async ({ page }) => {
    await remplir(page, cas);
    const lien = new URL(await page.locator("#hidden-whatsapp").inputValue());
    // Le numéro reste : c'est l'adresse même de la conversation.
    expect(lien.pathname).toBe("/33612345678");
    expect(lien.searchParams.get("text")).toContain("Bonjour, c'est Guillaume d'ITPRO68.");
    for (const donnee of [...identite, EMAIL, MESSAGE]) expect(decodeURIComponent(lien.href)).not.toContain(donnee);
  });

  test(`${chemin} : « Copier le récapitulatif » copie la demande complète`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await remplir(page, cas);
    const bouton = page.getByRole("button", { name: "Copier le récapitulatif" });
    // Bouton en bas de l'écran, juste au-dessus de la barre d'actions fixe des mobiles : le cas le moins favorable.
    await bouton.evaluate(e => window.scrollBy({ top: e.getBoundingClientRect().bottom - innerHeight + 110, behavior: "instant" }));
    await bouton.click();
    await expect(page.locator("#copy-status")).toHaveText("Le récapitulatif est copié : vous pouvez le coller dans WhatsApp.");
    await expect(page.locator("#copy-status")).toBeInViewport(VISIBLE);
    // Ni recouverte par la barre d'actions fixe des mobiles.
    await expect.poll(() => page.locator("#copy-status").evaluate(e => {
      const { left, bottom } = e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(left + 5, bottom - 2));
    })).toBe(true);
    await expect(bouton).toBeFocused();
    await expect(bouton).toBeInViewport();
    const copie = await page.evaluate(() => navigator.clipboard.readText());
    for (const attendu of [...saisie, "Mulhouse", total]) expect(copie).toContain(attendu);

    // Après un changement, au clavier ou par un bouton, la confirmation disparaît : la copie n'est plus à jour.
    const changements = [
      () => page.locator("#client-notes").fill("Autre message"),
      async () => {
        await page.locator("#back-to-2").click();
        await page.locator('.quick-city[data-nom="Strasbourg"]').click();
      }
    ];
    for (const changer of changements) {
      await bouton.click();
      await expect(page.locator("#copy-status")).toContainText("Le récapitulatif est copié");
      await changer();
      await expect(page.locator("#copy-status")).toHaveText("");
    }
  });

  test(`${chemin} : à 320 px, texte agrandi, le bouton de copie garde ses mots entiers et reste à l'écran avec sa confirmation`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(() => localStorage.setItem("itpro68_text_scale", "1"));
    await remplir(page, cas);
    const bouton = page.locator("#copy-recap");
    const lignes = await bouton.evaluate(e => {
      const mot = document.createRange();
      mot.setStart(e.firstChild, e.textContent.indexOf("récapitulatif"));
      mot.setEnd(e.firstChild, e.textContent.length);
      return mot.getClientRects().length;
    });
    expect(lignes, "nombre de lignes occupées par « récapitulatif »").toBe(1);
    await bouton.click();
    await expect(page.locator("#copy-status")).toBeInViewport(VISIBLE);
    await expect(bouton).toBeInViewport({ ratio: 1 });
  });
}

test("copie : sans presse-papiers moderne la méthode ancienne prend le relais, et un refus est annoncé", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
    window.__copies = [];
    window.__accepter = true;
    document.execCommand = () => { window.__copies.push(document.activeElement.value); return window.__accepter; };
  });
  await remplir(page, PAGES[0]);
  const bouton = page.locator("#copy-recap"), etat = page.locator("#copy-status");
  const zones = await page.locator("textarea").count();
  await bouton.click();
  await expect(etat).toContainText("Le récapitulatif est copié");
  expect(await page.evaluate(() => window.__copies)).toEqual([expect.stringContaining(NOM)]);
  await expect(bouton).toBeFocused();

  await page.evaluate(() => { window.__accepter = false; });
  await bouton.click();
  await expect(etat).toHaveText("Votre navigateur a refusé la copie. Utilisez le bouton E-mail, qui reprend votre demande avec vos coordonnées.");
  await expect(page.locator("textarea")).toHaveCount(zones);
});
