/* Aide au choix, rappel et accès hors connexion. Aucun envoi sans action du visiteur. */
(function () {
  "use strict";
  const get = id => document.getElementById(id);
  const data = window.ITPRO68_DATA;
  const pro = document.body.dataset.page === "pro";
  const callback = get("callback-form");
  const phone = get("callback-phone");
  const firstName = get("callback-name");
  const result = get("callback-result");

  callback.addEventListener("input", event => {
    event.target.setCustomValidity("");
    result.className = result.textContent = "";
  });
  callback.addEventListener("submit", async event => {
    event.preventDefault();
    const button = callback.querySelector("button");
    if (button.disabled || callback.elements.namedItem("bot-field").value) return;
    if (!firstName.value.trim()) firstName.setCustomValidity("Indiquez votre prénom.");
    if (!/^\+?[\d ()./-]+$/.test(phone.value.trim()) || !/^\d{8,15}$/.test(phone.value.replace(/\D/g, ""))) {
      phone.setCustomValidity("Vérifiez votre numéro de téléphone.");
    }
    if (!callback.reportValidity()) return;
    const body = new URLSearchParams({
      "form-name": callback.name,
      "bot-field": "",
      Prenom: firstName.value.trim(),
      Telephone: phone.value.trim()
    });
    const controller = window.AbortController ? new AbortController() : null;
    const timer = controller && setTimeout(() => controller.abort(), 15000);
    button.disabled = true;
    firstName.readOnly = phone.readOnly = true;
    result.textContent = "Envoi en cours…";
    try {
      if (!navigator.onLine || location.protocol === "file:") throw new Error();
      const response = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: controller ? controller.signal : undefined
      });
      if (!response.ok) throw new Error();
      callback.reset();
      result.className = "alert-box alert-success";
      result.textContent = "Demande transmise. Guillaume vous rappellera au numéro indiqué.";
    } catch (_) {
      result.className = "alert-box alert-error";
      result.textContent = "Envoi non confirmé. Réessayez en ligne ou appelez Guillaume au " +
        document.querySelector('[data-config="phoneDisplay"]').textContent + ".";
    } finally {
      clearTimeout(timer);
      button.disabled = firstName.readOnly = phone.readOnly = false;
      result.focus();
    }
  });

  if (!data || !data.travel) return;
  const catalog = pro ? data.pro : data.particuliers;
  const service = id => catalog.find(item => item.id === id);
  const price = item => item.fromPrice ? "À partir de " + item.fromPrice + " € sur devis" :
    item.quote ? "Prix à confirmer" : item.price + " €";
  function explain(item, target) {
    const card = document.querySelector(':is(.pack-card,.option-row,.project-row) .pick-service[data-srv="' + item.id + '"]').closest(".card");
    const title = document.createElement("h3");
    title.textContent = item.name;
    const amount = document.createElement("strong");
    amount.className = "text-emerald";
    amount.textContent = price(item) + (item.remote ? " · à distance" : " · hors déplacement");
    const copy = document.createElement("p");
    copy.className = "local-copy";
    copy.textContent = card.querySelector(".caption").textContent.trim();
    target.replaceChildren(title, amount, copy);
  }

  // Les tarifs, descriptions et incompatibilités proviennent du catalogue et des fiches visibles.
  const cases = pro ? [
    ["Installer des postes", "Combien de postes sont prévus ?", [
      ["Un poste", "poste_pro"], ["Deux ou trois", "demi_journee"], ["Quatre à six", "journee_samedi"],
      ["Plus de six", "pro_sur_mesure"]]],
    ["Protéger mes factures", "De quoi avez-vous besoin ?", [
      ["Première sauvegarde", "backup_pro"], ["Suivi régulier", "suivi_trimestriel"], ["Accès et messagerie", "phishing_tpe"]]],
    ["Partager les dossiers", "nas_reseau"], ["Réglage à distance", "pro_distance"],
    ["Faire le point sur le matériel", "bilan_parc"]
  ] : [
    ["Mon PC est lent", "Le PC chauffe-t-il ?", [
      ["Non, il est surtout lent", "nettoyage"], ["Oui, il chauffe", "grand_nettoyage"], ["Il ne démarre plus", "diagnostic"]], "pc-lent"],
    ["Internet ne marche plus", "Quel appareil est touché ?", [
      ["Un seul ou une pièce", "wifi"], ["Tous les appareils", "wifi"], ["Ma messagerie seulement", "distance"]], "wifi"],
    ["Imprimante bloquée", "wifi", null, "imprimante"],
    ["J’ai peur d’une arnaque", "senior", null, "arnaques"],
    ["Mes photos et fichiers", "sauvegarde", null, "sauvegarde"],
    ["J’aide un proche", "aidant"], ["Un nouvel appareil", "neuf"], ["Mes démarches en ligne", "senior", null, "aide-demarches-en-ligne"],
    ["Je ne sais pas", "diagnostic"]
  ];
  const symptom = get("symptom");
  const detail = get("detail-choice");
  const advice = get("advice");
  cases.forEach(([name], index) => symptom.add(new Option(name, String(index))));
  function recommend() {
    const row = cases[symptom.value];
    const id = row && (row[2] ? detail.value : row[1]);
    advice.replaceChildren();
    get("advice-actions").hidden = !id;
    if (!id) return;
    const item = service(id);
    explain(item, advice);
    let note = "";
    if (row[3] === "arnaques") note = "Ne rappelez pas le numéro affiché. Si vous avez transmis des données bancaires, appelez d’abord votre banque au numéro habituel.";
    if (row[3] === "wifi" && detail.selectedIndex === 2) note = "Vérifiez d’abord auprès de votre opérateur si une panne touche votre ligne.";
    if (note) {
      const p = document.createElement("p");
      p.className = "wizard-note";
      p.textContent = note;
      advice.prepend(p);
    }
    const choose = get("use-advice");
    choose.dataset.srv = id;
    choose.classList.add("pick-service");
    const link = get("advice-link");
    link.hidden = !row[3];
    if (row[3]) link.href = row[3] + ".html";
  }
  symptom.addEventListener("change", () => {
    const row = cases[symptom.value];
    get("clarify").hidden = !(row && row[2]);
    detail.replaceChildren(new Option("Préciser ma situation", ""));
    if (row && row[2]) {
      get("detail-question").textContent = row[1];
      row[2].forEach(([name, id]) => detail.add(new Option(name, id)));
    }
    recommend();
  });
  detail.addEventListener("change", recommend);
  get("guide").hidden = false;

  const selects = [get("compare-one"), get("compare-two")];
  const outputs = [get("compare-first"), get("compare-second")];
  function compare() {
    const [a, b] = selects.map(select => service(select.value));
    [a, b].forEach((item, index) => {
      explain(item, outputs[index]);
      const pick = document.createElement("button");
      pick.type = "button";
      pick.className = "btn btn-primary pick-service";
      pick.textContent = "Choisir cette prestation";
      pick.setAttribute("aria-label", pick.textContent + " · " + item.name);
      pick.dataset.srv = item.id;
      outputs[index].append(pick);
    });
    let text = a.id === b.id ? "Choisissez deux prestations différentes." :
      a.conflictsWith.includes(b.id) || b.conflictsWith.includes(a.id) ?
        "Ces prestations ne peuvent pas être cumulées." : "Vous pouvez cocher les deux prestations dans le simulateur.";
    if (a.id !== b.id && !a.quote && !b.quote) {
      const gap = Math.abs(a.price - b.price);
      text += gap ? " Écart hors déplacement : " + gap + " €." : " Même prix hors déplacement.";
    }
    get("comparison-note").textContent = text;
  }
  selects.forEach((select, i) => {
    catalog.forEach(item => select.add(new Option(item.name.replace(/^Pack /, ""), item.id)));
    select.value = (pro ? ["poste_pro", "demi_journee"] : ["nettoyage", "grand_nettoyage"])[i];
    select.addEventListener("change", compare);
  });
  get("toggle-compare").addEventListener("click", event => {
    const panel = get("compare-panel");
    panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) compare();
  });
  get("comparison").hidden = false;
})();

/* Copie volontaire des fichiers publics du simulateur. */
(async function () {
  "use strict";
  if (location.protocol === "file:" || !("serviceWorker" in navigator) || !window.caches || !window.isSecureContext) return;
  const toggle = document.getElementById("offline-toggle");
  const note = document.getElementById("offline-note");
  const cacheName = "itpro68-sim-v10";
  const workerURL = new URL("hors-ligne.js", document.baseURI);
  const scope = new URL("./", document.baseURI);
  const files = ["./", "pro.html", "styles.css?v=10", "services.js?v=10", "app.js?v=9",
    "tarifs.js?v=2", "simulateur.js?v=12", "parcours.js?v=12", "communes.js?v=10", "outils.js?v=9",
    "aide-informatique.html", "fiches.js?v=12", "fiches.css?v=12", "fiches-itpro68.pdf", "fiches-express-itpro68.pdf",
    "guillaume-kienlen.webp", "favicon.svg", "manifest.webmanifest", "icon-192.png", "apple-touch-icon.png"];
  const description = note.textContent;
  let active;
  let legacy = false;
  const warning = document.createElement("p");
  warning.className = "alert-box alert-error";
  warning.setAttribute("role", "status");
  warning.textContent = "Hors connexion. Vous pouvez préparer un devis. Les tarifs sont à confirmer et l’envoi sera possible une fois reconnecté.";
  document.querySelector("#simulateur .section-header").append(warning);
  const archive = document.querySelector('#telechargements a[download$=".zip"]');
  function showNetwork() {
    warning.hidden = navigator.onLine;
    archive.hidden = !navigator.onLine;
  }
  showNetwork();
  window.addEventListener("offline", showNetwork);
  window.addEventListener("online", showNetwork);
  function showState() {
    toggle.textContent = active ? "Supprimer la copie de ce navigateur" : "Garder une copie dans ce navigateur";
    note.textContent = active ? "Copie enregistrée dans ce navigateur. Rouvrez ce site ici, même sans Internet, pour consulter les fiches ou calculer un devis. Les tarifs restent à confirmer." : description;
    if (legacy) note.textContent = "Votre copie est ancienne. Pour inclure les deux nouveaux livrets, supprimez la copie puis préparez-en une nouvelle.";
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration(scope);
    if (registration && registration.active && registration.active.scriptURL !== workerURL.href) return;
    active = !!registration && await caches.has(cacheName);
    legacy = active && !(await caches.match("fiches-express-itpro68.pdf", { cacheName }));
    showState();
    document.getElementById("offline-tools").hidden = false;
  } catch (_) { return; }
  toggle.addEventListener("click", async () => {
    toggle.disabled = true;
    try {
      if (active) {
        const registration = await navigator.serviceWorker.getRegistration(scope);
        if (registration && registration.active && registration.active.scriptURL === workerURL.href) {
          await registration.unregister();
        }
        await caches.delete(cacheName);
      } else {
        note.textContent = "Enregistrement dans ce navigateur…";
        const cache = await caches.open(cacheName);
        await cache.addAll(files.map(path => new Request(new URL(path, scope), {cache: "reload"})));
        const registration = await navigator.serviceWorker.register(workerURL, {scope: scope.href});
        if (!registration.active) await navigator.serviceWorker.ready;
      }
      active = !active;
      legacy = false;
      showState();
    } catch (_) {
      if (!active) await caches.delete(cacheName).catch(() => {});
      note.textContent = "Ce navigateur n’a pas pu enregistrer la modification. Vérifiez la connexion et les autorisations de stockage. Vous pouvez aussi télécharger le ZIP ou le PDF en ligne.";
    } finally { toggle.disabled = false; }
  });
})();
