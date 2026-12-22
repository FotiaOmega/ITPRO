/* ITPRO68 — Estimation, contacts et pré-devis. Exécuté après services.js et app.js. */
(function () {
  "use strict";
  var DATA = window.ITPRO68_DATA;
  var TARIFS = window.ITPRO68_TARIFS;
  if (!DATA || !DATA.travel || !TARIFS) return;
  var isProPage = document.body.dataset.page === "pro";
  var CATALOGUE = isProPage ? DATA.pro : DATA.particuliers;
  var serviceMap = Object.create(null);
  CATALOGUE.forEach(function (item) {
    serviceMap[item.id] = item;
  });
  var CFG = DATA.config || {};
  var CFG_EMAIL = CFG.email;
  var CFG_PHONE_HREF = CFG.phoneHref;
  var CFG_PHONE_DISP = CFG.phoneDisplay;
  var CFG_SIRET = CFG.siret;
  var CFG_DOMAIN = CFG.domain;
  var CFG_WA = CFG.whatsappUrl;
  var bookingForm = document.querySelector("#booking-form");
  var estimateNotice = "Estimation indicative et non contractuelle.";
  var estimateReview = "Avant tout devis, le montant reste à valider et peut être recalculé côté serveur.";

  /* Helper scroll respectant prefers-reduced-motion */
  function safeScrollIntoView(el, block) {
    if (!el || typeof el.scrollIntoView !== "function") return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: block || "start"
    });
  }

  if (bookingForm && DATA.travel) initSimulator();
  function initSimulator() {
    /* 4. Communes et tournées */
    // Liste rapide (partage/catalogue.json) : ses coordonnées priment pour garder les mêmes tarifs.
    var communes = DATA.travel.communesRapides.map(function (r) {
      return { nom: r[0], cp: r[1], dept: r[2], lon: r[3], lat: r[4] };
    });

    // La recherche ne transmet jamais la commune saisie à un service externe.
    // Les coordonnées rapides de la v8 sont prioritaires pour garder le même tarif.
    var directoryReady = false;
    var directoryLoad;
    var directoryInfo = document.getElementById("commune-db-info");
    var commonCodes = new Set([
      "68600",
      "68210",
      "68130",
      "68280",
      "68320",
      "68700",
      "68220",
      "68150",
      "68390",
      "68740",
      "68490",
      "68870",
      "68480",
      "68630",
      "68500",
      "68560",
      "68127",
      "68580",
      "68730",
      "68540",
      "68650",
      "68290",
      "68380",
      "68780",
      "68440",
      "68530",
      "68520",
      "68720",
      "68420",
      "68190",
      "68140",
      "68640",
      "68470",
      "68240",
      "68990",
      "68690",
      "68510",
      "68760",
      "68970",
      "68250",
      "68230",
      "68680",
      "68820",
      "68610",
      "68800",
      "68660",
      "68550",
      "68890",
      "68960",
      "68570",
      "68120",
      "68340",
      "68590",
      "68128",
      "68270",
      "68160",
      "68920",
      "90400",
      "90150",
      "90170",
      "90800",
      "90200",
      "90500",
      "90160",
      "90100",
      "90110",
      "90140",
      "90130",
      "90340",
      "90300",
      "90360",
      "90120",
      "67320",
      "67220",
      "67310",
      "67440",
      "67270",
      "67490",
      "67120",
      "67260",
      "67140",
      "67390",
      "67250",
      "67600",
      "67130",
      "67500",
      "67930",
      "67230",
      "67210",
      "67170",
      "67370",
      "67360",
      "67720",
      "67800",
      "67340",
      "67870",
      "67240",
      "67350",
      "67650",
      "67530",
      "67150",
      "67860",
      "67330",
      "67420",
      "67570",
      "67470",
      "67430",
      "67730",
      "67160",
      "67510",
      "67770",
      "67110",
      "67190",
      "67117",
      "67410",
      "67700",
      "67550",
      "67680",
      "67290",
      "67640",
      "67480",
      "67580",
      "67690",
      "67850",
      "67880",
      "67520",
      "67450",
      "67630",
      "67670",
      "67280",
      "67590",
      "67560"
    ]);
    function normStr(s) {
      return String(s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/œ/g, "oe")
        .replace(/[-’'\s]+/g, " ")
        .trim();
    }
    function indexCommunes(list) {
      list.forEach(function (c) {
        c.key = normStr(c.nom);
        c.label = c.cp + " " + c.key;
      });
    }
    indexCommunes(communes);

    function calcKm(lat, lon) {
      return TARIFS.distanceKm(DATA.travel, lat, lon);
    }

    function mergeDirectory(rows) {
      var known = new Set(
        communes.map(function (c) {
          return c.label;
        })
      );
      var additions = [];
      rows.forEach(function (r) {
        if (!Array.isArray(r)) return;
        var [nom, cp, dept, lon, lat] = r;
        if (
          typeof nom !== "string" ||
          !nom.trim() ||
          !/^\d{5}$/.test(cp) ||
          !["68", "90", "67"].includes(dept) ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          lat < 46 ||
          lat > 50 ||
          lon < 5 ||
          lon > 9
        )
          return;
        var key = cp + " " + normStr(nom);
        if (known.has(key)) return;
        var normalized = normStr(nom);
        var same = communes.find(function (c) {
          return c.key === normalized && dept === c.dept;
        });
        additions.push({
          nom: nom,
          cp: String(cp),
          dept: dept,
          lat: same ? same.lat : lat,
          lon: same ? same.lon : lon
        });
        known.add(key);
      });
      indexCommunes(additions);
      communes = communes.concat(additions);
      return additions.length;
    }

    async function recoverDirectory() {
      // Recours si le fichier local est absent. Une réponse partielle conserve les villes connues.
      if (!window.fetch || navigator.onLine === false || !window.AbortController || location.protocol === "file:")
        return;
      var ctrl = new AbortController();
      var timer = setTimeout(function () {
        ctrl.abort();
      }, 5000);
      try {
        await Promise.all(
          ["68", "90", "67"].map(async function (dept) {
            try {
              var res = await fetch(
                "https://geo.api.gouv.fr/departements/" + dept + "/communes?fields=nom,codesPostaux,centre",
                { signal: ctrl.signal, credentials: "omit" }
              );
              if (!res.ok) return;
              var list = await res.json();
              if (!Array.isArray(list)) return;
              var rows = [];
              list.forEach(function (entry) {
                if (
                  !entry ||
                  !entry.centre ||
                  !Array.isArray(entry.centre.coordinates) ||
                  !Array.isArray(entry.codesPostaux)
                )
                  return;
                entry.codesPostaux.forEach(function (cp) {
                  rows.push([entry.nom, cp, dept, ...entry.centre.coordinates]);
                });
              });
              mergeDirectory(rows);
            } catch (_) {
              /* La liste locale reste utilisable. */
            }
          })
        );
      } finally {
        clearTimeout(timer);
      }
    }
    function ensureCommunesLoaded() {
      if (directoryLoad) return directoryLoad;
      directoryInfo.textContent = "Chargement de la liste des communes…";
      directoryLoad = new Promise(function (resolve) {
        var script = document.createElement("script");
        script.src = "communes.js?v=10";
        var timer = setTimeout(resolve, 4000);
        script.onload = script.onerror = function () {
          clearTimeout(timer);
          resolve();
        };
        document.head.appendChild(script);
      }).then(async function () {
        var rows = window.ITPRO68_COMMUNES;
        if (!Array.isArray(rows) || !mergeDirectory(rows)) await recoverDirectory();
        directoryReady = true;
        var count = new Set(
          communes.map(function (c) {
            return c.dept + c.key;
          })
        ).size;
        directoryInfo.textContent =
          count >= 981
            ? "Communes du 68, du 90 et du 67 disponibles."
            : "Liste partielle. Si votre ville manque, appelez Guillaume au " + CFG_PHONE_DISP + ".";
        if (document.activeElement === communeInput && communeDirty && !dismissed) showSuggestions();
      });
      return directoryLoad;
    }

    function nextTourDate(dept) {
      return TARIFS.prochaineTournee(DATA.travel.tours[dept].saturday, TARIFS.aujourdhuiParis()).toLocaleDateString("fr-FR", {
        timeZone: "UTC",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      });
    }

    var activeCommune = null;
    var communeInput = document.getElementById("commune-input");
    var communeList = document.getElementById("commune-list");
    var communeErr = document.getElementById("commune-error");
    var hint = document.getElementById("commune-status");
    var communeDirty = false;
    var dismissed = false;
    var suggestions = [];
    var current = -1;
    var revision = 0;
    function closeSuggestions() {
      dismissed = true;
      current = -1;
      communeInput.removeAttribute("aria-activedescendant");
      communeInput.setAttribute("aria-expanded", "false");
      communeList.classList.remove("open");
      hint.textContent = "";
    }
    function clearCommuneError() {
      communeInput.removeAttribute("aria-invalid");
      communeErr.className = "alert-box";
      communeErr.textContent = "";
    }
    function setChosenCommune(item) {
      revision++;
      activeCommune = Object.assign({}, item, { km: calcKm(item.lat, item.lon) });
      communeInput.value = item.cp + " " + item.nom + " (" + item.dept + ")";
      closeSuggestions();
      clearCommuneError();
      communeDirty = false;
      updateSummary();
    }
    function findBestCommuneMatch(raw) {
      var q = normStr(raw).replace(/ \((68|67|90)\)$/, "");
      if (!q || commonCodes.has(q)) return null;
      var matches = communes.filter(function (c) {
        return q === c.cp || q === c.label || q === c.key;
      });
      if (
        matches.length === 1 ||
        (matches.length &&
          matches.every(function (c) {
            return c.key === matches[0].key && c.dept === matches[0].dept;
          }))
      )
        return matches[0];
      return null;
    }
    function resolveTypedCommuneIfNeeded() {
      if (!getQuoteState().needsTravel) return true;
      if (activeCommune && !communeDirty) return true;
      var match = findBestCommuneMatch(communeInput.value);
      if (match) {
        setChosenCommune(match);
        return true;
      }
      communeInput.setAttribute("aria-invalid", "true");
      communeErr.className = "alert-box alert-error";
      communeErr.textContent = !communeInput.value.trim()
        ? "Indiquez le lieu de l’intervention ou choisissez une ville ci-dessous."
        : "Choisissez votre commune dans la liste. Si plusieurs villages ont le même code postal, précisez le nom.";
      return false;
    }

    function showSuggestions() {
      var q = normStr(communeInput.value).replace(/ \((68|67|90)\)$/, "");
      var previous = suggestions[current];
      closeSuggestions();
      dismissed = false;
      if (q.length < 2) return;
      suggestions = communes
        .filter(function (c) {
          return c.label.startsWith(q) || c.key.includes(q);
        })
        .sort(function (a, b) {
          function score(c) {
            return c.label === q || c.key === q ? 0 : c.key.startsWith(q) ? 1 : 2;
          }
          return score(a) - score(b);
        })
        .slice(0, 20);
      if (!suggestions.length) {
        hint.textContent = directoryReady ? "Aucune commune trouvée. Vérifiez le nom ou le code postal." : "";
        return;
      }
      communeList.replaceChildren();
      suggestions.forEach(function (c, i) {
        var option = document.createElement("div");
        option.className = "commune-btn";
        option.id = "commune-option-" + i;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        option.textContent =
          c.cp +
          " " +
          c.nom +
          " (" +
          c.dept +
          ")" +
          (c.dept === "68" ? " · environ " + calcKm(c.lat, c.lon) + " km" : " · tournée mensuelle");
        option.addEventListener("mousedown", function (e) {
          e.preventDefault();
        });
        option.addEventListener("click", function () {
          setChosenCommune(c);
          communeInput.focus({ preventScroll: true });
        });
        communeList.appendChild(option);
      });
      communeList.classList.add("open");
      communeInput.setAttribute("aria-expanded", "true");
      hint.textContent = suggestions.length + (suggestions.length === 1 ? " proposition." : " propositions.");
      if (previous && suggestions.includes(previous)) selectOption(suggestions.indexOf(previous));
    }
    function selectOption(index) {
      if (current >= 0) communeList.children[current].setAttribute("aria-selected", "false");
      current = index;
      var option = communeList.children[current];
      option.setAttribute("aria-selected", "true");
      communeInput.setAttribute("aria-activedescendant", option.id);
      option.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
    document.querySelectorAll(".quick-city").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var item = findBestCommuneMatch(btn.dataset.cp + " " + btn.dataset.nom);
        if (item) setChosenCommune(item);
      });
    });
    communeInput.addEventListener("focus", ensureCommunesLoaded);
    communeInput.addEventListener("input", function () {
      revision++;
      communeDirty = true;
      activeCommune = null;
      clearCommuneError();
      ensureCommunesLoaded();
      current = -1;
      showSuggestions();
      updateSummary();
    });
    communeInput.addEventListener("keydown", function (e) {
      if (e.isComposing) return;
      var open = communeList.classList.contains("open");
      if (e.key === "Escape" && open) {
        e.preventDefault();
        e.stopPropagation();
        closeSuggestions();
        return;
      }
      if (e.key === "Tab") {
        closeSuggestions();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (open && current >= 0) setChosenCommune(suggestions[current]);
        else if (!resolveTypedCommuneIfNeeded()) showSuggestions();
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      if (!open) showSuggestions();
      if (!communeList.classList.contains("open")) return;
      var n = suggestions.length;
      selectOption(e.key === "ArrowDown" ? (current + 1) % n : current <= 0 ? n - 1 : current - 1);
    });
    document.addEventListener("click", function (e) {
      if (e.target !== communeInput && !communeList.contains(e.target)) closeSuggestions();
    });

    /* 5. Gestion des exclusions mutuelles (empêche les devis incohérents) */
    var conflictNotice = document.getElementById("conflict-notice");

    function showConflictNotice(msg) {
      if (!conflictNotice) return;
      if (!msg) {
        conflictNotice.classList.remove("visible");
        conflictNotice.textContent = "";
        return;
      }
      conflictNotice.textContent = msg;
      conflictNotice.classList.add("visible");
    }

    function enforceServiceExclusions(changedCheckbox) {
      if (!changedCheckbox || !changedCheckbox.checked) {
        showConflictNotice("");
        return;
      }
      var id = changedCheckbox.dataset.id;
      var srv = serviceMap[id];
      var conflicts = srv && Array.isArray(srv.conflictsWith) ? srv.conflictsWith : [];
      if (!conflicts.length) {
        showConflictNotice("");
        return;
      }

      var checkedIds = Array.from(document.querySelectorAll(".srv-check:checked")).map(function (cb) {
        return cb.dataset.id;
      });
      var removed = TARIFS.appliquerExclusions(CATALOGUE, id, checkedIds).retires;
      var uncheckedNames = [];
      document.querySelectorAll(".srv-check:checked").forEach(function (other) {
        if (removed.indexOf(other.dataset.id) !== -1) {
          other.checked = false;
          uncheckedNames.push(other.dataset.name);
        }
      });

      if (uncheckedNames.length > 0) {
        showConflictNotice(
          "Pour garder un devis cohérent, « " +
            changedCheckbox.dataset.name +
            " » remplace automatiquement : " +
            uncheckedNames.join(", ") +
            "."
        );
      } else {
        showConflictNotice("");
      }
    }

    /* 6. Calcul temps réel */
    function getQuoteState() {
      var checked = Array.from(document.querySelectorAll(".srv-check:checked"));
      var choice = document.querySelector('input[name="tourChoice"]:checked');
      var regular = !choice || choice.value === "tour";
      var devis = TARIFS.calculerDevis(
        CATALOGUE,
        DATA.travel,
        checked.map(function (cb) {
          return cb.dataset.id;
        }),
        activeCommune,
        regular
      );
      var zoneDesc = "Intervention à distance";
      if (!devis.packs.length) zoneDesc = "Aucune prestation";
      else if (devis.enAttente) zoneDesc = "Commune à préciser";
      else if (devis.deplacement) {
        zoneDesc = activeCommune.nom + " (" + activeCommune.cp + ")";
        if (devis.tournee) zoneDesc += regular ? " — Tournée mensuelle" : " — Déplacement individuel";
        else zoneDesc += ", environ " + activeCommune.km + " km";
      }
      return {
        checked: checked,
        srvTotal: devis.totalPrestations,
        needsTravel: devis.deplacement,
        hasQuoteOnly: devis.surDevis,
        tour: devis.tournee,
        regular: regular,
        pending: devis.enAttente,
        travel: devis.trajet,
        zoneDesc: zoneDesc,
        member: CFG.club ? TARIFS.prixMembre(devis, activeCommune, DATA.travel, CFG.club, regular) : null,
        totalLabel: TARIFS.libelleTotal(devis)
      };
    }

    function displayTravel(state) {
      var remote = state.checked.length > 0 && !state.needsTravel;
      document.getElementById("remote-notice").hidden = !remote;
      document.getElementById("commune-selector-block").hidden = remote;
      var slot = document.getElementById("client-slot");
      var tourDate = state.tour ? nextTourDate(activeCommune.dept) : "";
      var monthly = state.tour && state.regular;
      var saturdayOnly = state.checked.some(function (cb) {
        return cb.dataset.id === "journee_samedi" || cb.dataset.id === "demi_journee";
      });
      var allowed = remote ? ["remote"] : monthly ? ["tour"] : saturdayOnly ? ["saturday"] : ["week", "saturday"];
      var options = Array.from(slot.options);
      options.forEach(function (option) {
        var type = option.dataset.slot;
        option.disabled = option.hidden = !allowed.includes(type);
        if (type === "tour" && monthly) {
          option.textContent = "Tournée " + activeCommune.dept;
          option.value = option.textContent + " – " + tourDate + " (à confirmer)";
        }
      });
      if (slot.selectedIndex < 0 || slot.options[slot.selectedIndex].disabled) {
        slot.selectedIndex = options.findIndex(function (option) { return !option.disabled; });
      }
      document.getElementById("slot-help").textContent = monthly
        ? "Le " + tourDate + ", à confirmer. Pour une visite hors tournée, revenez à l’étape 2."
        : remote
          ? "Vous pouvez préciser vos disponibilités dans le message."
          : saturdayOnly ? "Ce forfait est proposé le samedi." : "Guillaume vous rappellera pour fixer l’heure.";
      var notice = document.getElementById("tour-notice");
      notice.hidden = !state.tour;
      if (state.tour) {
        var dept = activeCommune.dept;
        document.getElementById("tour-notice-title").textContent =
          "Tournée dans le " + state.tour.area + " (" + dept + ")";
        document.getElementById("tour-notice-text").textContent =
          "Date prévue, à confirmer avec Guillaume : " + tourDate + ".";
        notice.querySelectorAll("label span").forEach(function (el, i) {
          el.textContent =
            i === 0
              ? "Tournée mensuelle (+" + state.tour.tour + " €)"
              : "Déplacement individuel (+" + state.tour.urgent + " €)";
        });
      }
    }

    function updateSummary() {
      var state = getQuoteState();
      displayTravel(state);
      var listEl = document.getElementById("summary-items");
      if (!listEl) return;
      listEl.textContent = "";

      if (!state.checked.length) {
        var empty = document.createElement("div");
        empty.className = "summary-line";
        empty.textContent = "Aucun pack sélectionné";
        listEl.appendChild(empty);
      } else {
        state.checked.forEach(function (cb) {
          var row = document.createElement("div");
          row.className = "summary-line";
          var left = document.createElement("span");
          left.textContent = cb.dataset.name;
          var right = document.createElement("strong");
          right.textContent = cb.dataset.quote === "true" ? "Sur devis" : cb.dataset.price + " €";
          row.appendChild(left);
          row.appendChild(right);
          listEl.appendChild(row);
        });
      }

      var zoneTxtEl = document.getElementById("summary-zone-txt");
      var travelEl = document.getElementById("summary-travel-val");
      var grandEl = document.getElementById("summary-grand-total");
      if (zoneTxtEl) zoneTxtEl.textContent = "Déplacement : " + state.zoneDesc;
      if (travelEl) {
        travelEl.textContent =
          state.pending || !state.checked.length
            ? "—"
            : state.travel === 0
              ? "0 € (Offert)"
              : "+" + state.travel + " €";
        travelEl.style.color = state.travel === 0 ? "var(--emerald)" : "var(--cyan)";
      }
      if (grandEl && grandEl.textContent !== state.totalLabel) grandEl.textContent = state.totalLabel;
      var memberLine = document.getElementById("summary-member-line");
      if (memberLine) {
        var showMember = !isProPage && state.member && state.checked.length;
        memberLine.hidden = !showMember;
        if (showMember) {
          document.getElementById("summary-member-val").textContent = state.member.total + " €";
        }
      }
      var names = state.checked.map(function (cb) { return cb.dataset.name; });
      var summary = [names.join(", "), state.zoneDesc, state.totalLabel].filter(Boolean).join(" · ");
      document.getElementById("final-summary").textContent =
        summary + (state.checked.length && !state.pending ? ". " + estimateNotice + " " + estimateReview : "");
      updateContactFields(state);
    }

    /* Récapitulatif complet (coordonnées et message compris) : liens E-mail et SMS, bouton de copie. */
    var fullRecap = "";
    function updateContactFields(state) {
      state = state || getQuoteState();
      // La confirmation de copie ne vaut que pour le récapitulatif copié.
      var copyStatus = document.getElementById("copy-status");
      if (copyStatus) copyStatus.textContent = "";

      var step2Btn = document.getElementById("to-step-2");
      if (step2Btn) {
        step2Btn.textContent =
          !state.needsTravel && state.checked.length > 0
            ? "0 € déplacement — Passer au devis"
            : "Continuer vers ma commune";
      }

      var srvSummary =
        state.checked
          .map(function (c) {
            return c.dataset.name + " (" + (c.dataset.quote === "true" ? "Sur devis" : c.dataset.price + " €") + ")";
          })
          .join(" ; ") || "Aucun";

      function formatPhonePretty(raw) {
        var digits = String(raw || "").replace(/\D/g, "");
        if (digits.length === 10 && digits.charAt(0) === "0") {
          return digits.replace(/(\d{2})(?=\d)/g, "$1 ").trim();
        }
        if (digits.length === 11 && digits.indexOf("33") === 0) {
          var nat = "0" + digits.slice(2);
          return nat.replace(/(\d{2})(?=\d)/g, "$1 ").trim();
        }
        return String(raw || "").trim();
      }

      function buildClientWhatsAppUrl(phoneRaw, zoneLabel) {
        var digits = String(phoneRaw || "").replace(/\D/g, "");
        var intl = "";
        if (digits.length === 10 && (digits.indexOf("06") === 0 || digits.indexOf("07") === 0)) {
          intl = "33" + digits.slice(1);
        } else if (digits.length === 11 && (digits.indexOf("336") === 0 || digits.indexOf("337") === 0)) {
          intl = digits;
        }
        if (!intl) return "";
        // Le numéro est l'adresse de la conversation ; le nom, lui, n'a rien à faire dans une adresse web.
        var txt =
          "Bonjour, c'est Guillaume d'ITPRO68. J'ai bien reçu votre demande (" +
          zoneLabel +
          "). Quand êtes-vous disponible pour confirmer votre créneau ?";
        return "https://wa.me/" + intl + "?text=" + encodeURIComponent(txt);
      }

      var nameVal = ((document.getElementById("client-name") || {}).value || "").trim();
      var companyVal = !isProPage ? "" : ((document.getElementById("client-company") || {}).value || "").trim();
      var phoneRaw = ((document.getElementById("client-phone") || {}).value || "").trim();
      var phonePretty = formatPhonePretty(phoneRaw);
      var emailVal = ((document.getElementById("client-email") || {}).value || "").trim();
      var slotVal = ((document.getElementById("client-slot") || {}).value || "").trim();
      var parrainVal = isProPage ? "" : ((document.getElementById("client-parrain") || {}).value || "").trim();
      var notesVal = ((document.getElementById("client-notes") || {}).value || "").trim();
      var pourQuiEl = document.querySelector('input[name="pour_qui"]:checked');
      var pourQuiVal = pourQuiEl ? pourQuiEl.value : "";

      var NL = "\n";
      if (!state.checked.length || state.pending) {
        fullRecap = "";
        document.getElementById("direct-whatsapp-link").href = CFG_WA;
        document.getElementById("direct-sms-link").href = "sms:" + CFG_PHONE_HREF;
        document.getElementById("direct-email-link").href = "mailto:" + CFG_EMAIL;
        bookingForm.querySelectorAll('[id^="hidden-"]').forEach(function (el) {
          el.value = "";
        });
        return;
      }
      var cityShort = state.needsTravel ? activeCommune.nom + " (" + activeCommune.cp + ")" : "À distance";
      var displayClient = companyVal ? companyVal + (nameVal ? " — " + nameVal : "") : nameVal || "Client";
      var subjectText =
        (isProPage ? "[ITPRO68 PRO] " : "[ITPRO68] ") + displayClient + " – " + cityShort + " – Estimation " + state.totalLabel;

      var clientLines = [];
      if (companyVal) clientLines.push("Entreprise : " + companyVal);
      clientLines.push("Nom : " + (nameVal || "Non renseigné") + (pourQuiVal ? " (" + pourQuiVal + ")" : ""));
      clientLines.push("Téléphone : " + (phonePretty || "Non renseigné"));
      var clientBlock = clientLines.join(NL);

      var prestLines = state.checked.map(function (c) {
        return "• " + c.dataset.name + " : " + (c.dataset.quote === "true" ? "Sur devis" : c.dataset.price + " €");
      });
      prestLines.push(
        "• Déplacement (" +
          state.zoneDesc +
          ") : " +
          (state.travel === 0 ? "0 € (Offert)" : "+" + state.travel + " €")
      );
      prestLines.push("----------------------------------------");
      prestLines.push("TOTAL ESTIMÉ : " + state.totalLabel);
      var prestBlock = prestLines.join(NL);

      var clientWaReply = buildClientWhatsAppUrl(phoneRaw, cityShort);

      var elSubj = document.getElementById("hidden-subject");
      var elCli = document.getElementById("hidden-client");
      var elMail = document.getElementById("hidden-email");
      var elPrest = document.getElementById("hidden-prestations");
      var elCren = document.getElementById("hidden-creneau");
      var elPar = document.getElementById("hidden-parrainage");
      var elMsg = document.getElementById("hidden-message");
      var elWa = document.getElementById("hidden-whatsapp");

      if (elSubj) elSubj.value = subjectText;
      if (elCli) elCli.value = clientBlock;
      if (elMail) elMail.value = emailVal;
      if (elPrest) elPrest.value = prestBlock;
      if (elCren) elCren.value = slotVal;
      if (elPar)
        elPar.value = parrainVal ? parrainVal + " (-" + CFG.referralBonusEur + " € chacun à confirmer)" : "";
      if (elMsg) elMsg.value = notesVal;
      if (elWa) elWa.value = clientWaReply;

      var prefix = isProPage
        ? "Bonjour Guillaume, demande de devis PRO ITPRO68 :"
        : "Bonjour Guillaume, demande de devis ITPRO68 :";
      // WhatsApp : adresse web d'un tiers, gardée dans l'historique. Aucune donnée saisie par le visiteur n'y entre.
      var neutralRecap =
        prefix +
        NL +
        "- Zone : " +
        state.zoneDesc +
        NL +
        "- Estimation indicative et non contractuelle : " +
        state.totalLabel +
        NL +
        estimateReview +
        NL +
        "- Créneau : " +
        slotVal +
        NL +
        "- Packs : " +
        srvSummary;
      fullRecap =
        neutralRecap +
        (parrainVal ? NL + "- Parrainage (-" + CFG.referralBonusEur + " € à confirmer) : " + parrainVal : "") +
        (companyVal ? NL + "- Entreprise : " + companyVal : "") +
        (nameVal ? NL + "- Contact : " + nameVal : "") +
        (phonePretty ? NL + "- Tél : " + phonePretty : "") +
        (pourQuiVal ? NL + "- Pour : " + pourQuiVal : "") +
        (notesVal ? NL + "- Détails : " + notesVal : "");

      function encodedMessage(text, limit) {
        // Ne pas couper un caractère Unicode en deux (ex. emoji).
        var chars = Array.from(text);
        return encodeURIComponent(chars.length > limit ? chars.slice(0, limit - 1).join("") + "…" : text);
      }
      var mailLink = document.getElementById("direct-email-link");
      var smsLink = document.getElementById("direct-sms-link");
      var waLink = document.getElementById("direct-whatsapp-link");
      if (mailLink) {
        mailLink.href =
          "mailto:" +
          CFG_EMAIL +
          "?subject=" +
          encodeURIComponent(isProPage ? "Demande devis Entreprise ITPRO68" : "Demande de rendez-vous ITPRO68") +
          "&body=" +
          encodedMessage(fullRecap, 1200);
      }
      if (smsLink) {
        smsLink.href = "sms:" + CFG_PHONE_HREF + "?body=" + encodedMessage(fullRecap, 480);
      }
      if (waLink) {
        waLink.href = CFG_WA + "?text=" + encodedMessage(neutralRecap, 750);
      }
    }

    /* 7. Stepper 3 étapes — ARIA complet + clavier (Flèches, Home, End) */
    var stepTabs = Array.from(document.querySelectorAll(".step-tab[data-step]"));

    function requireServices() {
      if (document.querySelector(".srv-check:checked")) return true;
      goToStep(1, true, true);
      showConflictNotice("Choisissez une prestation. Si vous hésitez, cochez la première ligne.");
      return false;
    }
    function requireCommune() {
      if (resolveTypedCommuneIfNeeded()) return true;
      goToStep(2, false, false);
      communeInput.focus();
      if (communeDirty) showSuggestions();
      return false;
    }
    function goToStep(step, shouldScroll, focusTab) {
      if (step > 1 && !requireServices()) return;
      if (step === 3 && !requireCommune()) return;
      if (step === 3) updateSummary();
      closeSuggestions();
      if (step === 2 && getQuoteState().needsTravel) ensureCommunesLoaded();
      stepTabs.forEach(function (tab) {
        var n = Number(tab.dataset.step);
        var active = n === step;
        var pane = document.getElementById("pane-" + n);
        pane.classList.toggle("active", active);
        pane.hidden = !active;
        tab.classList.toggle("active", active);
        tab.classList.toggle("done", n < step);
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
        if (active && (focusTab || shouldScroll)) tab.focus({ preventScroll: shouldScroll });
      });
      document.getElementById("wizard-progress").style.width = (step / 3) * 100 + "%";
      if (shouldScroll) safeScrollIntoView(stepTabs[0].parentNode, "start");
    }

    stepTabs.forEach(function (tab, idx) {
      tab.addEventListener("click", function () {
        goToStep(Number(tab.dataset.step), false, false);
      });
      tab.addEventListener("keydown", function (e) {
        var targetIdx = null;
        if (e.key === "ArrowRight") targetIdx = (idx + 1) % stepTabs.length;
        else if (e.key === "ArrowLeft") targetIdx = (idx - 1 + stepTabs.length) % stepTabs.length;
        else if (e.key === "Home") targetIdx = 0;
        else if (e.key === "End") targetIdx = stepTabs.length - 1;
        if (targetIdx !== null) {
          e.preventDefault();
          goToStep(Number(stepTabs[targetIdx].dataset.step), false, true);
        }
      });
    });

    var toStep2 = document.getElementById("to-step-2");
    if (toStep2) {
      toStep2.addEventListener("click", function () {
        var state = getQuoteState();
        if (!state.needsTravel && state.checked.length > 0) {
          goToStep(3, true, false);
        } else {
          goToStep(2, true, false);
        }
      });
    }
    var backTo1 = document.getElementById("back-to-1");
    if (backTo1)
      backTo1.addEventListener("click", function () {
        goToStep(1, true, false);
      });

    var toStep3 = document.getElementById("to-step-3");
    if (toStep3)
      toStep3.addEventListener("click", function () {
        goToStep(3, true, false);
      });

    var skipRemoteBtn = document.getElementById("skip-remote-step");
    if (skipRemoteBtn)
      skipRemoteBtn.addEventListener("click", function () {
        goToStep(3, true, false);
      });

    var backTo2 = document.getElementById("back-to-2");
    if (backTo2) {
      backTo2.addEventListener("click", function () {
        var state = getQuoteState();
        goToStep(!state.needsTravel && state.checked.length > 0 ? 1 : 2, true, false);
      });
    }

    var explicitChoice = false;
    var manualRecipient = false;
    var edits = 0;
    function syncRecipient() {
      if (isProPage || manualRecipient) return;
      var aidant = bookingForm.querySelector('.srv-check[data-id="aidant"]:checked');
      var radio = bookingForm.querySelector(aidant ? 'input[name="pour_qui"][value="Un proche (Aidant familial)"]'
        : 'input[name="pour_qui"][value="Moi-même"]');
      if (radio) radio.checked = true;
    }
    // Les boutons du guide et du comparateur sont créés après le chargement du catalogue.
    document.addEventListener("click", function (event) {
      var btn = event.target.closest("button.pick-service[data-srv]");
      if (!btn || !serviceMap[btn.dataset.srv]) return;
      var targetId = btn.dataset.srv;
      clearFeedback();
      edits++;
      // Le forfait proposé à l’ouverture ne vaut pas sélection par le client.
      var keepSelection = targetId === "ssd" || (btn.hasAttribute("data-add") && explicitChoice);
      explicitChoice = true;
      var selected;
      document.querySelectorAll(".srv-check").forEach(function (cb) {
        if (!keepSelection) cb.checked = false;
        if (cb.dataset.id === targetId) {
          cb.checked = true;
          selected = cb;
        }
      });
      enforceServiceExclusions(selected);
      syncRecipient();
      updateSummary();
      saveDraft();
      goToStep(1, true, true);
    });

    document.querySelectorAll(".srv-check").forEach(function (cb) {
      cb.addEventListener("change", function () {
        explicitChoice = true;
        enforceServiceExclusions(cb);
        syncRecipient();
        updateSummary();
        saveDraft();
      });
    });
    document.querySelectorAll('input[name="tourChoice"]').forEach(function (r) {
      r.addEventListener("change", updateSummary);
    });
    document.querySelectorAll('input[name="pour_qui"]').forEach(function (r) {
      r.addEventListener("change", function () {
        manualRecipient = true;
        updateContactFields();
      });
    });
    bookingForm.querySelectorAll('[id^="client-"]').forEach(function (el) {
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", function () {
        updateContactFields();
      });
    });

    // Les liens historiques de Sierentz et de Bartenheim utilisaient le seul code postal.
    var params = new URLSearchParams(location.search);
    var urlCommune = (params.get("commune") || "").trim().slice(0, 100);
    if (urlCommune) {
      var legacyCity = { 68510: "68510 Sierentz", 68870: "68870 Bartenheim" };
      var matchedCity = findBestCommuneMatch(legacyCity[urlCommune] || urlCommune);
      if (matchedCity) setChosenCommune(matchedCity);
      else {
        communeInput.value = urlCommune;
        communeDirty = true;
        ensureCommunesLoaded().then(function () {
          if (revision !== 0) return;
          var lateMatch = findBestCommuneMatch(urlCommune);
          if (lateMatch) setChosenCommune(lateMatch);
        });
      }
    }
    var urlPack = params.get("pack");
    if (urlPack && serviceMap[urlPack]) {
      document.querySelectorAll(".srv-check").forEach(function (cb) {
        cb.checked = cb.dataset.id === urlPack;
      });
      explicitChoice = true;
      syncRecipient();
    }
    goToStep(1, false, false);
    updateSummary();

    // Seuls les identifiants du catalogue sont conservés, jamais les champs du formulaire.
    var draftKey = "itpro68_choices_" + (isProPage ? "pro" : "home");
    var remember = document.getElementById("remember-draft");
    var draftActions = document.getElementById("draft-actions");
    var draftStatus = document.getElementById("draft-status");
    var expireTimer;
    function forgetDraft() {
      clearTimeout(expireTimer);
      remember.checked = false;
      draftActions.hidden = true;
      draftStatus.textContent = "";
      try {
        localStorage.removeItem(draftKey);
      } catch (_) {
        draftStatus.textContent = "Le stockage est bloqué dans ce navigateur.";
      }
    }
    function readDraft() {
      try {
        var saved = JSON.parse(localStorage.getItem(draftKey));
        if (!saved) return null;
        if (Number.isFinite(saved.until) && saved.until > Date.now() && saved.until <= Date.now() + 86400000 &&
            Array.isArray(saved.ids) && saved.ids.length && saved.ids.every(function (id) {
              return typeof id === "string" && serviceMap[id] &&
                !serviceMap[id].conflictsWith.some(function (other) { return saved.ids.includes(other); });
            })) {
          clearTimeout(expireTimer);
          expireTimer = setTimeout(function () { if (!readDraft()) forgetDraft(); }, saved.until - Date.now() + 1);
          return saved.ids;
        }
      } catch (_) { /* Stockage inaccessible ou données obsolètes. */ }
      forgetDraft();
      return null;
    }
    function saveDraft() {
      if (!remember.checked) return;
      var ids = getQuoteState().checked.map(function (cb) { return cb.dataset.id; });
      if (!ids.length) {
        forgetDraft();
        draftStatus.textContent = "Sélectionnez une prestation avant d’enregistrer vos choix.";
        return;
      }
      try {
        localStorage.setItem(draftKey, JSON.stringify({ ids: ids, until: Date.now() + 86400000 }));
        readDraft();
        draftStatus.textContent = "Sélection enregistrée sur cet appareil.";
        draftActions.hidden = true;
      } catch (_) {
        remember.checked = false;
        draftStatus.textContent = "Enregistrement impossible. Vous pouvez télécharger le PDF à la dernière étape.";
      }
    }
    draftActions.hidden = !readDraft();
    remember.addEventListener("change", function () {
      if (remember.checked) saveDraft();
      else forgetDraft();
    });
    document.getElementById("clear-draft").addEventListener("click", function () {
      forgetDraft();
      goToStep(1, true, true);
    });
    document.getElementById("resume-draft").addEventListener("click", function () {
      var ids = readDraft();
      if (!ids) return forgetDraft();
      edits++;
      clearFeedback();
      explicitChoice = remember.checked = true;
      bookingForm.querySelectorAll(".srv-check").forEach(function (cb) {
        cb.checked = ids.includes(cb.dataset.id);
      });
      showConflictNotice("");
      syncRecipient();
      updateSummary();
      draftActions.hidden = true;
      draftStatus.textContent = "Choix repris. Vérifiez le tarif et la commune avant l’envoi.";
      goToStep(1, true, true);
    });

    /* Envoi limité aux champs acceptés par le Worker (worker/formulaires.js). */
    var feedbackBox = document.getElementById("form-feedback");
    var submitBtn = document.getElementById("submit-rdv-btn");
    function feedback(text, success, field) {
      feedbackBox.className =
        "alert-box " + (success === "pending" ? "conflict-notice visible" : success ? "alert-success" : "alert-error");
      feedbackBox.textContent = text;
      if (field) {
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-describedby", "form-feedback");
      }
      (field || feedbackBox).focus();
    }
    function clearFeedback() {
      feedbackBox.className = "alert-box";
      feedbackBox.textContent = "";
      bookingForm.querySelectorAll('[aria-describedby="form-feedback"]').forEach(function (el) {
        el.removeAttribute("aria-invalid");
        el.removeAttribute("aria-describedby");
      });
    }
    bookingForm.addEventListener("input", function () {
      edits++;
      clearFeedback();
    });
    bookingForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (submitBtn.disabled || document.getElementById("bot-field").value) return;
      clearFeedback();
      if (!requireServices() || !requireCommune()) return;
      var name = document.getElementById("client-name");
      var phone = document.getElementById("client-phone");
      var mail = document.getElementById("client-email");
      if (name.value.trim().length < 2)
        return feedback("Indiquez votre nom pour que Guillaume puisse vous rappeler.", false, name);
      if (!/^\+?[\d ()./-]+$/.test(phone.value.trim()) || !/^\d{8,15}$/.test(phone.value.replace(/\D/g, ""))) {
        return feedback("Vérifiez votre numéro de téléphone, y compris l’indicatif si nécessaire.", false, phone);
      }
      if (!mail.validity.valid) return feedback("Vérifiez l’adresse e-mail ou laissez ce champ vide.", false, mail);
      if (location.protocol === "file:" || !window.fetch || navigator.onLine === false) {
        return feedback(
          "Envoi en ligne indisponible. Gardez votre pré-devis PDF ou appelez Guillaume au " + CFG_PHONE_DISP + "."
        );
      }
      updateSummary();
      var params = new URLSearchParams();
      params.set("form-name", bookingForm.name);
      params.set("bot-field", "");
      [
        "subject",
        "Client",
        "email",
        "Prestations_et_Tarif",
        "Creneau",
        "Parrainage",
        "Message",
        "Repondre_WhatsApp"
      ].forEach(function (key) {
        params.set(key, bookingForm.elements.namedItem(key).value);
      });
      var label = submitBtn.textContent;
      var submittedEdits = edits;
      var submittedRevision = revision;
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer =
        ctrl &&
        setTimeout(function () {
          ctrl.abort();
        }, 15000);
      submitBtn.disabled = true;
      submitBtn.textContent = "Envoi en cours…";
      try {
        var antiRobot = window.ITPRO68_ANTIROBOT;
        var jeton = antiRobot ? await antiRobot.jeton(bookingForm) : "";
        if (jeton) params.set("cf-turnstile-response", jeton);
        var res = await fetch("/envoyer", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: params.toString(),
          signal: ctrl ? ctrl.signal : undefined
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        // 202 : demande gardée en file par le Worker, pas encore transmise à Guillaume.
        var pending = res.status === 202;
        if (edits !== submittedEdits || revision !== submittedRevision) {
          return feedback(
            (pending
              ? "Votre demande initiale est enregistrée, mais pas encore transmise à Guillaume. L’envoi reprend automatiquement."
              : "Demande initiale transmise.") +
              " Vos changements depuis l’envoi sont conservés ici. Ils n’ont pas été envoyés.",
            pending ? "pending" : true
          );
        }
        forgetDraft();
        bookingForm.reset();
        bookingForm.querySelectorAll(".srv-check").forEach(function (cb) { cb.checked = false; });
        explicitChoice = false;
        manualRecipient = false;
        revision++;
        activeCommune = null;
        communeDirty = false;
        closeSuggestions();
        clearCommuneError();
        showConflictNotice("");
        updateSummary();
        goToStep(1, false, false);
        feedback(
          pending
            ? "Votre demande est enregistrée, mais pas encore transmise à Guillaume. L’envoi reprend automatiquement\u00a0: inutile de la renvoyer. Pour une urgence, appelez le " +
                CFG_PHONE_DISP +
                "."
            : "Demande transmise à ITPRO68. Guillaume vous recontactera pour confirmer le prix et le rendez-vous.",
          pending ? "pending" : true
        );
      } catch (_) {
        feedback(
          "Envoi non confirmé. Vos informations sont conservées dans ce formulaire. Vous pouvez réessayer, utiliser les liens ci-dessous ou appeler le " +
            CFG_PHONE_DISP +
            "."
        );
      } finally {
        clearTimeout(timer);
        if (window.ITPRO68_ANTIROBOT) window.ITPRO68_ANTIROBOT.reinitialiser(bookingForm);
        submitBtn.disabled = false;
        submitBtn.textContent = label;
      }
    });

    /* 9. Générateur de Devis PDF vectoriel pro (WinAnsi complet : œ, Œ, æ, Æ, €, accents, …) */
    var WINANSI_MAP = {
      "€": "\\200",
      "…": "\\205",
      Œ: "\\214",
      "‘": "'",
      "’": "'",
      "“": '"',
      "”": '"',
      "•": "\\225",
      "–": "-",
      "—": "-",
      œ: "\\234",
      Ÿ: "\\237",
      "«": "\\253",
      "°": "\\260",
      "»": "\\273",
      À: "\\300",
      Â: "\\302",
      Ä: "\\304",
      Æ: "\\306",
      Ç: "\\307",
      È: "\\310",
      É: "\\311",
      Ê: "\\312",
      Ë: "\\313",
      Î: "\\316",
      Ï: "\\317",
      Ô: "\\324",
      Ö: "\\326",
      Ù: "\\331",
      Û: "\\333",
      Ü: "\\334",
      ß: "\\337",
      à: "\\340",
      â: "\\342",
      ä: "\\344",
      æ: "\\346",
      ç: "\\347",
      è: "\\350",
      é: "\\351",
      ê: "\\352",
      ë: "\\353",
      î: "\\356",
      ï: "\\357",
      ô: "\\364",
      ö: "\\366",
      ù: "\\371",
      û: "\\373",
      ü: "\\374",
      ÿ: "\\377"
    };

    function pdfEsc(str) {
      var s = String(str || "");
      var out = "";
      for (var i = 0; i < s.length; i++) {
        var ch = s.charAt(i);
        if (WINANSI_MAP[ch]) {
          out += WINANSI_MAP[ch];
        } else if (ch === "\\") {
          out += "\\\\";
        } else if (ch === "(") {
          out += "\\(";
        } else if (ch === ")") {
          out += "\\)";
        } else if (ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) <= 126) {
          out += ch;
        } else {
          out += " ";
        }
      }
      return out;
    }

    function buildStyledPdf(state) {
      var NL = "\n";
      var name =
        ((document.getElementById("client-name") || {}).value || "").trim() ||
        (isProPage ? "Entreprise / Professionnel" : "Particulier");
      var company = !isProPage ? "" : ((document.getElementById("client-company") || {}).value || "").trim();
      var phone = ((document.getElementById("client-phone") || {}).value || "").trim() || "Non renseigné";
      var slot = ((document.getElementById("client-slot") || {}).value || "").trim();
      var today = new Date().toLocaleDateString("fr-FR");
      var refCode = "EST-" + new Date().getFullYear() + "-" + String(Date.now() % 1000000);

      // Helvetica : largeur conservatrice pour les coordonnées et libellés exceptionnellement longs.
      function fitLine(text, maxWidth) {
        var width = 0,
          out = "";
        for (var ch of text) {
          width += /[MWŒÆ@%]/.test(ch) ? 10 : /[A-ZÀ-Þmw]/.test(ch) ? 7.6 : /[il .,:;!]/.test(ch) ? 3 : 5.7;
          if (width > maxWidth - 10) return out + "…";
          out += ch;
        }
        return out;
      }
      var cmds = [];
      cmds.push("0.024 0.067 0.118 rg 0 742 595 100 re f");
      cmds.push("0.133 0.827 0.933 rg 0 738 595 4 re f");

      cmds.push("1 1 1 rg BT /F2 22 Tf 42 798 Td (" + pdfEsc("ITPRO68") + ") Tj ET");
      cmds.push(
        "0.133 0.827 0.933 rg BT /F2 10 Tf 42 778 Td (" +
          pdfEsc(
            isProPage
              ? "Installation & Informatique — Entreprises & TPE"
              : "Dépannage informatique à domicile & à distance"
          ) +
          ") Tj ET"
      );
      cmds.push(
        "0.82 0.86 0.91 rg BT /F1 9 Tf 42 760 Td (" +
          pdfEsc("Guillaume KIENLEN (EI) - Basé à Bartenheim (68870) - SIRET : " + CFG_SIRET) +
          ") Tj ET"
      );

      cmds.push("1 1 1 rg BT /F2 10 Tf 395 798 Td (" + pdfEsc("PRÉ-DEVIS ESTIMATIF") + ") Tj ET");
      cmds.push("0.82 0.86 0.91 rg BT /F1 9 Tf 395 782 Td (" + pdfEsc("Réf. : " + refCode) + ") Tj ET");
      cmds.push("0.82 0.86 0.91 rg BT /F1 9 Tf 395 768 Td (" + pdfEsc("Date : " + today) + ") Tj ET");
      cmds.push("0.82 0.86 0.91 rg BT /F1 9 Tf 395 754 Td (" + pdfEsc("Tél. : " + CFG_PHONE_DISP) + ") Tj ET");

      cmds.push("0.95 0.97 0.99 rg 42 642 511 78 re f");
      cmds.push("0.82 0.87 0.92 RG 0.8 w 42 642 511 78 re S");
      cmds.push("0.06 0.14 0.25 rg BT /F2 10 Tf 54 702 Td (" + pdfEsc("Informations de votre demande") + ") Tj ET");
      var clientLine = company ? company + " (" + name + ")" : name;
      var fullClient = "Client : " + clientLine + "   -   Téléphone : " + phone;
      cmds.push("0.2 0.25 0.33 rg BT /F1 9.5 Tf 54 684 Td (" + pdfEsc(fitLine(fullClient, 485)) + ") Tj ET");
      cmds.push("0.2 0.25 0.33 rg BT /F1 9.5 Tf 54 668 Td (" + pdfEsc("Zone : " + state.zoneDesc) + ") Tj ET");
      var parrainPdf = isProPage ? "" : ((document.getElementById("client-parrain") || {}).value || "").trim();
      var slotLine =
        "Créneau : " +
        slot +
        (parrainPdf ? "   -   Parrainage (-" + CFG.referralBonusEur + " € à confirmer) : " + parrainPdf : "");
      cmds.push("0.2 0.25 0.33 rg BT /F1 9.5 Tf 54 652 Td (" + pdfEsc(fitLine(slotLine, 485)) + ") Tj ET");

      var y = 602;
      cmds.push("0.043 0.106 0.18 rg 42 " + y + " 511 24 re f");
      cmds.push(
        "1 1 1 rg BT /F2 9.5 Tf 52 " + (y + 8) + " Td (" + pdfEsc("Désignation des packs & prestations") + ") Tj ET"
      );
      cmds.push("1 1 1 rg BT /F2 9.5 Tf 475 " + (y + 8) + " Td (" + pdfEsc("Tarif net") + ") Tj ET");

      var rows = [];
      state.checked.forEach(function (cb) {
        rows.push({
          label: cb.dataset.name,
          price: cb.dataset.quote === "true" ? "Sur devis" : cb.dataset.price + " €"
        });
      });
      rows.push({
        label: "Frais de déplacement (" + state.zoneDesc + ")",
        price: state.travel === 0 ? "0 € (Offert)" : "+" + state.travel + " €"
      });

      y -= 24;
      rows.forEach(function (r, idx) {
        if (y < 160) return;
        if (idx % 2 === 1) {
          cmds.push("0.96 0.98 0.99 rg 42 " + y + " 511 24 re f");
        }
        cmds.push("0.86 0.9 0.94 RG 0.5 w 42 " + y + " m 553 " + y + " l S");
        var safeLabel = fitLine(r.label, 410);
        cmds.push("0.09 0.13 0.2 rg BT /F1 9.5 Tf 52 " + (y + 8) + " Td (" + pdfEsc(safeLabel) + ") Tj ET");
        cmds.push("0.06 0.14 0.25 rg BT /F2 9.5 Tf 475 " + (y + 8) + " Td (" + pdfEsc(r.price) + ") Tj ET");
        y -= 24;
      });

      var totalBoxY = Math.max(125, y - 22);
      cmds.push("0.043 0.106 0.18 rg 212 " + totalBoxY + " 341 34 re f");
      cmds.push("0.204 0.827 0.6 rg 212 " + totalBoxY + " 5 34 re f");
      cmds.push(
        "1 1 1 rg BT /F2 11 Tf 227 " +
          (totalBoxY + 12) +
          " Td (" +
          pdfEsc("TOTAL ESTIMÉ : " + state.totalLabel) +
          ") Tj ET"
      );

      var noteY = totalBoxY - 30;
      cmds.push(
        "0.32 0.38 0.46 rg BT /F1 8.5 Tf 42 " +
          noteY +
          " Td (" +
          pdfEsc("TVA non applicable, article 293 B du Code Général des Impôts.") +
          ") Tj ET"
      );
      cmds.push(
        "0.32 0.38 0.46 rg BT /F1 8.5 Tf 42 " +
          (noteY - 14) +
          " Td (" +
          pdfEsc("Règlement après intervention : Virement bancaire instantané / Wero, Chèque ou Espèces.") +
          ") Tj ET"
      );
      cmds.push(
        "0.04 0.47 0.34 rg BT /F2 9 Tf 42 " +
          (noteY - 26) +
          " Td (" +
          pdfEsc(estimateNotice + " Pré-devis gratuit. Tarif et rendez-vous à confirmer avec Guillaume.") +
          ") Tj ET"
      );
      cmds.push(
        "0.04 0.47 0.34 rg BT /F2 9 Tf 42 " +
          (noteY - 38) +
          " Td (" +
          pdfEsc(estimateReview) +
          ") Tj ET"
      );

      cmds.push("0.84 0.88 0.92 RG 0.6 w 42 52 m 553 52 l S");
      cmds.push(
        "0.32 0.38 0.46 rg BT /F1 8 Tf 42 36 Td (" +
          pdfEsc(
            "ITPRO68 — Guillaume KIENLEN - Bartenheim (68870) - " +
              CFG_PHONE_DISP +
              " - " +
              CFG_EMAIL +
              " - " +
              CFG_DOMAIN
          ) +
          ") Tj ET"
      );

      var stream = cmds.join(NL);
      var objects = [
        "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj" + NL,
        "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj" + NL,
        "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj" +
          NL,
        "4 0 obj << /Length " + stream.length + " >> stream" + NL + stream + NL + "endstream endobj" + NL,
        "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> endobj" + NL,
        "6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >> endobj" + NL
      ];

      var pdf = "%PDF-1.4" + NL;
      var offsets = [0];
      objects.forEach(function (obj) {
        offsets.push(pdf.length);
        pdf += obj;
      });
      var xrefPos = pdf.length;
      pdf += "xref" + NL + "0 " + (objects.length + 1) + NL + "0000000000 65535 f " + NL;
      for (var i = 1; i <= objects.length; i++) {
        pdf += String(offsets[i]).padStart(10, "0") + " 00000 n " + NL;
      }
      pdf +=
        "trailer << /Size " +
        (objects.length + 1) +
        " /Root 1 0 R >>" +
        NL +
        "startxref" +
        NL +
        xrefPos +
        NL +
        "%%EOF";
      return pdf;
    }

    document.getElementById("print-quote").addEventListener("click", function () {
      if (!requireServices() || !requireCommune()) return;
      updateSummary();
      var sheet = document.getElementById("print-sheet");
      sheet.textContent = [
        "ITPRO68   -   Pré-devis estimatif du " + new Date().toLocaleDateString("fr-FR"),
        CFG.owner + "   -   " + CFG_PHONE_DISP + "   -   " + CFG_EMAIL,
        "SIRET " + CFG_SIRET, "",
        document.getElementById("hidden-client").value,
        "Créneau souhaité : " + document.getElementById("hidden-creneau").value, "",
        document.getElementById("hidden-prestations").value,
        document.getElementById("hidden-parrainage").value, "",
        estimateNotice + " " + estimateReview,
        "Prix et rendez-vous à confirmer avec Guillaume. TVA non applicable, art. 293 B du CGI."
      ].join("\n");
      document.body.classList.add("printing-quote");
      try { window.print(); }
      finally {
        document.body.classList.remove("printing-quote");
        sheet.textContent = "";
      }
    });
    /* Copie sur l'appareil du visiteur : les coordonnées ne passent par aucune adresse web. */
    var copyButton = document.getElementById("copy-recap");
    if (copyButton) {
      var copyStatus = document.getElementById("copy-status");
      var announceCopy = function (copied) {
        copyStatus.textContent = copied
          ? "Le récapitulatif est copié\u00a0: vous pouvez le coller dans WhatsApp."
          : "Votre navigateur a refusé la copie. Utilisez le bouton E-mail, qui reprend votre demande avec vos coordonnées.";
        copyStatus.scrollIntoView({ block: "nearest" });
      };
      var fallbackCopy = function () {
        var area = document.createElement("textarea");
        area.value = fullRecap;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        var copied = false;
        try {
          copied = document.execCommand("copy");
        } catch (_) {}
        area.remove();
        copyButton.focus({ preventScroll: true });
        announceCopy(copied);
      };
      copyButton.addEventListener("click", function () {
        if (!requireServices() || !requireCommune()) return;
        updateSummary();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(fullRecap).then(function () { announceCopy(true); }, fallbackCopy);
        } else {
          fallbackCopy();
        }
      });
    }
    var btnPdf = document.getElementById("btn-download-pdf");
    if (btnPdf) {
      btnPdf.addEventListener("click", function () {
        if (!requireServices() || !requireCommune()) return;
        var state = getQuoteState();
        var pdfStr = buildStyledPdf(state);
        var blob = new Blob([pdfStr], { type: "application/pdf" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = isProPage ? "Pre-Devis-Pro-ITPRO68.pdf" : "Pre-Devis-ITPRO68.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () {
          URL.revokeObjectURL(url);
        }, 10000);
      });
    }
  }
})();
