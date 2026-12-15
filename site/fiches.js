/* Recherche locale : seul le nom d’une fiche connue peut être ajouté à l’adresse. */
(function () {
  "use strict";
  const form = document.querySelector(".help-search");
  if (!form) return;
  const input = form.querySelector("input");
  const response = form.querySelector(".help-response");
  const sheets = Array.from(document.querySelectorAll(".help-sheet"));
  const home = !sheets.length;
  const destination = home ? "aide-informatique.html#" : "#";
  const titles = {
    internet: "Internet et Wi-Fi", imprimante: "Imprimante", lenteur: "Ordinateur lent",
    son: "Son et volume", mail: "Réception des e-mails", envoi: "Envoi des e-mails",
    zoom: "Taille du texte", ecran: "Écran noir", clavier: "Clavier", souris: "Souris",
    fichier: "Retrouver un fichier", stockage: "Espace plein", photos: "Sauvegarder les photos",
    pdf: "Ouvrir un PDF", visio: "Micro et caméra", scanner: "Scanner un document",
    bloque: "Logiciel bloqué", "mot-de-passe": "Mot de passe refusé", arnaque: "Alerte suspecte",
    rustdesk: "Rendez-vous RustDesk"
  };
  const keywords = {
    internet: "internet wifi connexion connection box reseau fibre livebox freebox deconnecte",
    imprimante: "imprimante imprime imprimer impression encre cartouche photocopie bourrage",
    lenteur: "lent lente lentement lenteur ralenti ralentit rame ramer demarrage",
    son: "sons volume audio ecouteurs enceinte muet muette casque hautparleurs",
    mail: "mel mail mails email emails messagerie courrier outlook gmail courriels courriel boite",
    envoi: "envoyer envoi expedier destinataire",
    zoom: "zoom agrandir grossir reduire minuscule minuscules loupe dezoomer",
    ecran: "allume demarre noir noire demarrer alimentation",
    clavier: "clavier touche touches majuscule majuscules qwerty azerty lettres chiffres",
    souris: "souris pointeur curseur clic molette",
    fichier: "retrouve perdu retrouver disparus disparue disparu introuvable telechargements corbeille",
    stockage: "stockage plein pleine espace memoire place sature saturee",
    photos: "sauvegarde sauvegarder copier copie sauvegardes transferer",
    pdf: "pdf",
    visio: "webcam camera micro microphone visio zoomvideo teams videocall skype",
    scanner: "scanner numeriser scanne scan numerisation",
    bloque: "bloque bloquee fige figee gele plante plantee bug beug freeze",
    "mot-de-passe": "mdp identifiant",
    arnaque: "arnaque arnaques fraude frauduleux suspect suspecte douteux pirate piratage virus hameconnage phishing rancon",
    rustdesk: "rustdesk"
  };
  const phrases = {
    internet: /wi fi|hors ligne|pas de reseau|pages? (ne )?se charg/,
    imprimante: /imprim|feuille (ne )?sort|papier coinc/,
    lenteur: /prend (trop )?de temps|met (tres )?longtemps|tourne au ralenti/,
    son: /(?:plus|pas|aucun|sans|le|du|de|mon) son\b|\bson$|entend[s]? (?:rien|plus|pas)|haut parleur|sourdine/,
    mail: /recois|recevoir|reception|boite (aux lettres|de messagerie)|boite mail/,
    envoi: /n arrive (?:pas|plus) a envoyer|ne part(?:ent)? (?:pas|plus)|reste en attente|boite d envoi|envoi impossible/,
    zoom: /trop (?:petit|grand|gros)|texte (?:petit|grand)|ecriture|ecran agrandi/,
    ecran: /ecran (?:reste |tout |est )?(?:noir|eteint)|aucun signal|rien ne s affiche|ne (?:s )?allume (?:plus|pas)|ne demarre (?:plus|pas)/,
    clavier: /pave numerique|a la place du [aq]|tape (?:un )?[aq] /,
    souris: /pave tactile|double clic/,
    fichier: /(?:perdu|retrouve|disparu|cherche|trouve plus).*?(?:fichier|document|photo|dossier)|ou (?:est|sont).*?(?:document|fichier|photo)/,
    stockage: /manque de place|plus de place|espace insuffisant|disque (?:est )?plein/,
    photos: /mettre .*sur (?:un|une|ma|mon) (?:cle|disque)|proteger mes (?:photos|documents)/,
    visio: /on (?:ne )?m entend|on (?:ne )?me voit|appel video|video conference|visioconference/,
    scanner: /scann?er|numeris/,
    bloque: /ne (?:me )?repond (?:pas|plus)|ne bouge (?:pas|plus)|reste (?:fige|bloque)/,
    "mot-de-passe": /mot[s]? de passe|motdepasse|code (?:refuse|oublie)|identification impossible/,
    rustdesk: /rust desk|aide a distance|assistance a distance|depannage a distance|rendez vous a distance/
  };
  function normalize(value) {
    return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim()
      .replace(/\be mails?\b/g, "email").replace(/\bwifi\b/g, "wi fi");
  }
  // Une faute de frappe ou deux lettres inversées, sur les mots assez longs seulement.
  function near(a, b) {
    if (Math.min(a.length, b.length) < 6 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (a.length !== b.length) return a.length > b.length ?
      a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
    return a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  function search(query) {
    const words = new Set(query.split(" "));
    if (/fume|etincelle|odeur de brule|batterie (?:a |est )?gonfl|liquide renverse|(?:eau|cafe|the|liquide) (?:sur|dans)|tres chaud|brulant/.test(query)) return ["danger"];
    if (/arnaqu|fraud|suspect|douteu|pirat|virus|phishing|inconnu|faux (?:sms|technicien|support|mail)|alerte|escro|code bancaire|me demande.*(?:code|payer|appeler|installer|acces|telecharger)|(?:appel|message|sms).*?(?:etrange|urgent|bizarre)|(?:fenetre|ecran).*numero|appel(?:er|ez) (?:un |le |ce )?numero|appel(?:er|ez) (?:le )?[0-9]|(?:bloque|fenetre|appel).*microsoft|(?:technicien|support).*demande/.test(query)) return ["arnaque"];
    const scores = {};
    for (const [id, list] of Object.entries(keywords)) {
      let score = phrases[id] && phrases[id].test(query) ? 5 : 0;
      for (const term of new Set(list.split(" "))) {
        if (words.has(term)) score += 3;
        else if (term.length >= 6 && [...words].some(word => near(term, word))) score++;
      }
      scores[id] = score;
    }
    if (scores.arnaque) return ["arnaque"];
    if (scores.rustdesk) return ["rustdesk"];
    if (scores.envoi && scores.mail) scores.envoi += 7;
    if (scores.scanner) scores.scanner += 6;
    if (scores.visio) scores.visio += 5;
    if (scores.imprimante && !scores.scanner) scores.imprimante += 5;
    if (scores["mot-de-passe"]) scores["mot-de-passe"] += 6;
    if (scores.souris || scores.clavier || scores.imprimante) scores.bloque = 0;
    if (scores.fichier && scores["mot-de-passe"]) scores.fichier = 0;
    if (scores.stockage && /plein|satur|plus de place/.test(query)) scores.stockage += 5;
    const ranked = Object.keys(scores).filter(id => scores[id]).sort((a,b) => scores[b] - scores[a]);
    return ranked.filter(id => scores[id] >= scores[ranked[0]] - 2).slice(0, 3);
  }

  function showMessage(message, choices) {
    response.replaceChildren();
    const paragraph = document.createElement("p");
    paragraph.textContent = message;
    response.append(paragraph);
    for (const id of choices) {
      const link = document.createElement("a");
      link.className = "btn btn-secondary";
      link.href = destination + id;
      link.textContent = titles[id] || "Voir les 20 fiches";
      response.append(link);
    }
    response.focus();
  }
  function displaySheet() {
    const key = location.hash.slice(1);
    const selected = sheets.find(item => item.id === key);
    sheets.forEach(item => { item.hidden = item !== selected; });
    if (selected) {
      response.replaceChildren();
      selected.focus({preventScroll:true});
      selected.scrollIntoView({block:"start"});
    } else if (["assistance","repertoire","top"].includes(key)) {
      document.getElementById(key).scrollIntoView({block:"start"});
      if (key === "top") input.focus({preventScroll:true});
    }
  }
  input.addEventListener("input", () => response.replaceChildren());
  form.addEventListener("submit", event => {
    event.preventDefault();
    const ids = search(normalize(input.value));
    if (!home && (ids.length !== 1 || ids[0] === "danger")) {
      sheets.forEach(item => { item.hidden = true; });
      history.replaceState(null, "", "#top");
    }
    if (ids[0] === "danger") {
      showMessage("Arrêtez les essais. Ne touchez pas un appareil qui fume, qui est mouillé ou brûlant. Éloignez-vous. En cas de danger immédiat, appelez le 18 ou le 112.", []);
    } else if (!ids.length) {
      showMessage("Je n’ai pas trouvé de fiche précise. Essayez le nom de l’appareil et ce que vous voyez, ou choisissez un sujet dans la liste.", ["repertoire"]);
    } else if (ids.length > 1) {
      showMessage("Plusieurs fiches peuvent vous aider. Laquelle correspond à votre problème ?", ids);
    } else if (!home && location.hash === "#" + ids[0]) {
      displaySheet();
    } else {
      location.assign(destination + ids[0]);
    }
  });
  form.hidden = false;
  if (home) return;
  for (const sheet of sheets) {
    for (const button of sheet.querySelectorAll(".print-help, .print-full")) {
      button.hidden = false;
      button.addEventListener("click", () => {
        document.body.classList.toggle("short-print", button.classList.contains("print-help"));
        window.print();
      });
    }
  }
  window.addEventListener("afterprint", () => document.body.classList.remove("short-print"));
  window.addEventListener("hashchange", displaySheet);
  displaySheet();
})();
