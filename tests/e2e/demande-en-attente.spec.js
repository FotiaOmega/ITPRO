import { expect, test } from "@playwright/test";

// Demande gardée en file par le Worker (réponse 202, D-024) : Guillaume ne l'a pas encore, le site ne doit pas la
// présenter comme transmise. Une demande transmise (200) garde son message.
const reponse = statut => ({ status: statut, contentType: "application/json", body: JSON.stringify({ ok: true }) });
const TRANSMISE = reponse(200);
const EN_FILE = reponse(202);
const REFUSEE = reponse(502);

test.beforeEach(async ({ page }) => {
  await page.route(url => !url.href.startsWith("http://127.0.0.1:4173"), route => route.fulfill({ status: 204, body: "" }));
});

async function verifierEnAttente(retour) {
  await expect(retour).toBeVisible();
  await expect(retour).toContainText("enregistrée, mais pas encore transmise à Guillaume");
  await expect(retour).toContainText("L’envoi reprend automatiquement");
  await expect(retour).not.toContainText("Demande transmise");
  await expect(retour).not.toHaveClass(/alert-success|alert-error/);
}

for (const [chemin, pack] of [["/", "wifi"], ["/pro.html", "demi_journee"]]) {
  async function demanderRappel(page, ...resultats) {
    await page.route("**/envoyer", route => route.fulfill(resultats.shift()));
    await page.goto(chemin);
    await page.locator("#callback-name").fill("Jean");
    await page.locator("#callback-phone").fill("06 12 34 56 78");
    await page.locator("#callback-form button[type=submit]").click();
    return page.locator("#callback-result");
  }

  async function remplirDemande(page) {
    await page.goto(chemin);
    await page.locator(`.srv-check[data-id="${pack}"]`).check();
    await page.locator("#to-step-2").click();
    await page.locator('.quick-city[data-nom="Mulhouse"]').click();
    await page.locator("#to-step-3").click();
    await page.locator("#client-name").fill("Jean Dupont");
    await page.locator("#client-phone").fill("06 12 34 56 78");
  }

  test(`${chemin} : un rappel en file n'est pas annoncé comme transmis`, async ({ page }) => {
    const retour = await demanderRappel(page, EN_FILE);
    await verifierEnAttente(retour);
    await expect(retour).toContainText("06 51 51 41 60");
    await expect(page.locator("#callback-name")).toHaveValue("");
  });

  test(`${chemin} : un rappel refusé puis transmis garde ses messages`, async ({ page }) => {
    const retour = await demanderRappel(page, REFUSEE, TRANSMISE);
    await expect(retour).toContainText("Envoi non confirmé.");
    await expect(retour).toHaveClass(/alert-error/);
    await page.locator("#callback-form button[type=submit]").click();
    await expect(retour).toContainText("Demande transmise. Guillaume vous rappellera au numéro indiqué.");
    await expect(retour).toHaveClass(/alert-success/);
  });

  test(`${chemin} : une demande de rendez-vous en file n'est pas annoncée comme transmise`, async ({ page }) => {
    await page.route("**/envoyer", route => route.fulfill(EN_FILE));
    await remplirDemande(page);
    await page.locator("#submit-rdv-btn").click();
    const retour = page.locator("#form-feedback");
    await verifierEnAttente(retour);
    await expect(retour).toContainText("06 51 51 41 60");
    await expect(retour).toBeFocused();
    // Comme après un envoi réussi, le formulaire est vidé : la demande est enregistrée, elle n'est pas à refaire.
    await expect(page.locator(".srv-check:checked")).toHaveCount(0);
    await expect(page.locator("#client-name")).toHaveValue("");
  });

  test(`${chemin} : une demande de rendez-vous refusée puis transmise garde ses messages`, async ({ page }) => {
    const resultats = [REFUSEE, TRANSMISE];
    await page.route("**/envoyer", route => route.fulfill(resultats.shift()));
    await remplirDemande(page);
    await page.locator("#submit-rdv-btn").click();
    const retour = page.locator("#form-feedback");
    await expect(retour).toContainText("Envoi non confirmé. Vos informations sont conservées dans ce formulaire.");
    await expect(retour).toHaveClass(/alert-error/);
    await page.locator("#submit-rdv-btn").click();
    await expect(retour).toContainText("Demande transmise à ITPRO68.");
    await expect(retour).toHaveClass(/alert-success/);
  });

  for (const [etat, resultat] of [["mis en file", EN_FILE], ["réussi", TRANSMISE]]) {
    test(`${chemin} : une demande modifiée pendant un envoi ${etat} garde les changements et dit l'état`, async ({ page }) => {
      let repondre;
      await page.route("**/envoyer", route => { repondre = () => route.fulfill(resultat); });
      await remplirDemande(page);
      await page.locator("#submit-rdv-btn").click();
      await expect.poll(() => typeof repondre).toBe("function");
      await page.locator("#client-notes").fill("Ajout pendant l'envoi");
      await repondre();
      const retour = page.locator("#form-feedback");
      if (resultat === EN_FILE) await verifierEnAttente(retour);
      else {
        await expect(retour).toContainText("Demande initiale transmise.");
        await expect(retour).toHaveClass(/alert-success/);
      }
      await expect(retour).toContainText("Vos changements depuis l’envoi sont conservés ici. Ils n’ont pas été envoyés.");
      await expect(page.locator("#client-notes")).toHaveValue("Ajout pendant l'envoi");
    });
  }
}

test("sans script, la page de confirmation signale une demande en attente et n'annonce jamais une transmission à tort", async ({ browser }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false });
  const page = await contexte.newPage();
  const contenu = page.locator("main");
  const visible = { useInnerText: true };

  await page.goto("/merci.html#en-attente");
  await expect(contenu).toContainText("Elle n’est pas encore transmise à Guillaume", visible);
  await expect(page.locator("h1")).toBeInViewport();

  // Ouvrir le menu ou aller au contenu remplace l'ancre de l'adresse : le texte affiché doit rester juste.
  const ancres = await page.locator('a[href^="#"]').evaluateAll(liens => liens.map(lien => lien.getAttribute("href")));
  expect(ancres).toContain("#mobile-drawer");
  for (const ancre of ["", ...ancres]) {
    await page.goto("/merci.html" + ancre);
    await expect(contenu).toContainText("Merci, votre demande est enregistrée", visible);
    await expect(contenu).toContainText("Guillaume vous recontacte", visible);
    await expect(contenu).not.toContainText("transmise", visible);
  }
  await contexte.close();
});
