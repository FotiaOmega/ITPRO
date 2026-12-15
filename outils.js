/* ITPRO68 — Outils locaux. La banque est chargée à l’approche de la section. */
(function () {
  "use strict";
  var isProPage = document.body.dataset.page === "pro";
  if (document.querySelector("#outils")) initTools();
  function initTools() {
    /* 10. Outils prévention : Vrai Générateur de mot de passe + Quiz 5/200 (lazy-load quiz-bank.js) */
    function cryptoRandInt(max) {
      if (max <= 1) return 0;
      if (window.crypto && window.crypto.getRandomValues) {
        var limit = Math.floor(0x100000000 / max) * max;
        var buf = new Uint32Array(1);
        var r;
        do {
          window.crypto.getRandomValues(buf);
          r = buf[0];
        } while (r >= limit);
        return r % max;
      }
      throw new Error("Génération sécurisée indisponible");
    }

    function cryptoShuffle(arr) {
      var copy = arr.slice();
      for (var i = copy.length - 1; i > 0; i--) {
        var j = cryptoRandInt(i + 1);
        var tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    }

    var bankLoading = false;
    var bankCallbacks = [];
    function loadQuizBank(cb) {
      if (window.ITPRO68_QUIZ_BANK) {
        if (typeof cb === "function") cb(window.ITPRO68_QUIZ_BANK);
        return;
      }
      if (typeof cb === "function") bankCallbacks.push(cb);
      if (bankLoading) return;
      bankLoading = true;
      var s = document.createElement("script");
      s.src = "quiz-bank.js?v=9";
      s.async = true;
      function finish(bankObj) {
        bankLoading = false;
        while (bankCallbacks.length) {
          var fn = bankCallbacks.shift();
          try {
            fn(bankObj);
          } catch (e) {}
        }
      }
      s.onload = function () {
        finish(window.ITPRO68_QUIZ_BANK || null);
      };
      s.onerror = function () {
        finish(null);
      };
      document.body.appendChild(s);
    }

    var wordBank = [];
    var secureRandom = !!(window.crypto && window.crypto.getRandomValues);
    var pwdDisplay = document.getElementById("pwd-display");
    var btnNewPwd = document.getElementById("btn-new-pwd");
    var btnCopyPwd = document.getElementById("btn-copy-pwd");

    if (!pwdDisplay || !btnNewPwd || !btnCopyPwd) return;
    var pwdMode = isProPage ? "random" : "phrase";
    var tabRand = document.getElementById("pwd-tab-random");
    var tabPhrase = document.getElementById("pwd-tab-phrase");
    var paneRand = document.getElementById("pwd-pane-random");
    var panePhrase = document.getElementById("pwd-pane-phrase");

    var lenSlider = document.getElementById("pwd-length");
    var lenVal = document.getElementById("pwd-length-val");
    var cbUpper = document.getElementById("pwd-upper");
    var cbLower = document.getElementById("pwd-lower");
    var cbDigits = document.getElementById("pwd-digits");
    var cbSymbols = document.getElementById("pwd-symbols");
    var cbNoAmbig = document.getElementById("pwd-no-ambig");

    var wordsSlider = document.getElementById("pwd-words");
    var wordsVal = document.getElementById("pwd-words-val");
    var sepSelect = document.getElementById("pwd-sep");
    var cbPhraseNum = document.getElementById("pwd-phrase-num");
    var cbPhraseSym = document.getElementById("pwd-phrase-sym");
    var cbPhraseCap = document.getElementById("pwd-phrase-cap");

    var strengthText = document.getElementById("pwd-strength-text");
    var entropyText = document.getElementById("pwd-entropy-text");
    var strengthFill = document.getElementById("pwd-strength-fill");

    function updateStrengthUI(bits) {
      var rounded = Math.round(bits);
      var label = "Moyen";
      var color = "var(--amber)";
      var pct = 45;
      if (rounded < 45) {
        label = "Faible (augmentez la longueur)";
        color = "var(--rose)";
        pct = 25;
      } else if (rounded < 65) {
        label = "Correct";
        color = "var(--amber)";
        pct = 55;
      } else if (rounded < 85) {
        label = "Fort";
        color = "var(--cyan)";
        pct = 78;
      } else {
        label = "Très fort (recommandé)";
        color = "var(--emerald)";
        pct = 100;
      }
      if (strengthText) {
        strengthText.textContent = "Solidité : " + label;
        strengthText.style.color = color;
      }
      if (entropyText) entropyText.textContent = "~" + rounded + " bits";
      if (strengthFill) {
        strengthFill.style.width = pct + "%";
        strengthFill.style.backgroundColor = color;
      }
    }

    function generatePassword() {
      if (!secureRandom) {
        pwdDisplay.textContent = "Génération sécurisée indisponible dans ce navigateur.";
        btnCopyPwd.disabled = btnNewPwd.disabled = true;
        strengthText.textContent = entropyText.textContent = "";
        strengthFill.style.width = "0";
        return;
      }
      if (
        window.ITPRO68_QUIZ_BANK &&
        Array.isArray(window.ITPRO68_QUIZ_BANK.words) &&
        window.ITPRO68_QUIZ_BANK.words.length >= 20
      ) {
        wordBank = window.ITPRO68_QUIZ_BANK.words;
      }
      if (pwdMode === "phrase") {
        if (!wordBank.length) {
          pwdDisplay.textContent = "Chargement du dictionnaire local…";
          btnCopyPwd.disabled = true;
          strengthText.textContent = entropyText.textContent = "";
          strengthFill.style.width = "0";
          return;
        }
        btnCopyPwd.disabled = false;
        var nWords = wordsSlider ? Number(wordsSlider.value) : 8;
        if (wordsVal) wordsVal.textContent = nWords + " mots";
        var sep = sepSelect ? sepSelect.value : "-";
        var addNum = cbPhraseNum ? cbPhraseNum.checked : true;
        var addSym = cbPhraseSym ? cbPhraseSym.checked : true;
        var cap = cbPhraseCap ? cbPhraseCap.checked : true;

        var picked = [];
        var usedIdx = {};
        while (picked.length < nWords) {
          var idx = cryptoRandInt(wordBank.length);
          if (usedIdx[idx] && wordBank.length >= nWords) continue;
          usedIdx[idx] = true;
          var w = wordBank[idx];
          picked.push(cap ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase());
        }
        var numStr = addNum ? String(10 + cryptoRandInt(90)) : "";
        var syms = "!@#$%&*?";
        var symStr = addSym ? syms.charAt(cryptoRandInt(syms.length)) : "";

        var out = picked.join(sep);
        if (numStr) out += sep + numStr;
        if (symStr) out += symStr;

        pwdDisplay.textContent = out;
        var bitsPhrase =
          picked.reduce(function (sum, w, i) {
            return sum + Math.log2(wordBank.length - i);
          }, 0) +
          (addNum ? Math.log(90) / Math.LN2 : 0) +
          (addSym ? Math.log(syms.length) / Math.LN2 : 0);
        updateStrengthUI(bitsPhrase);
        return;
      }

      btnCopyPwd.disabled = false;
      var length = lenSlider ? Number(lenSlider.value) : 16;
      if (lenVal) lenVal.textContent = length + " car.";
      var noAmbig = cbNoAmbig ? cbNoAmbig.checked : true;

      var sets = [];
      var upper = noAmbig ? "ABCDEFGHJKLMNPQRSTUVWXYZ" : "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      var lower = noAmbig ? "abcdefghijkmnopqrstuvwxyz" : "abcdefghijklmnopqrstuvwxyz";
      var digits = noAmbig ? "23456789" : "0123456789";
      var symbols = "!@#$%&*?+-_=";

      if (cbUpper && cbUpper.checked) sets.push(upper);
      if (cbLower && cbLower.checked) sets.push(lower);
      if (cbDigits && cbDigits.checked) sets.push(digits);
      if (cbSymbols && cbSymbols.checked) sets.push(symbols);
      if (!sets.length) {
        if (cbLower) cbLower.checked = true;
        sets.push(lower);
      }

      var pool = sets.join("");
      var chars = [];
      sets.forEach(function (setStr) {
        chars.push(setStr.charAt(cryptoRandInt(setStr.length)));
      });
      while (chars.length < length) {
        chars.push(pool.charAt(cryptoRandInt(pool.length)));
      }
      chars = cryptoShuffle(chars);
      pwdDisplay.textContent = chars.join("");
      var minBits = (length - sets.length) * Math.log2(pool.length);
      sets.forEach(function (set) {
        minBits += Math.log2(set.length);
      });
      updateStrengthUI(minBits);
    }

    function setPwdMode(mode) {
      pwdMode = mode;
      var isPhrase = mode === "phrase";
      if (tabRand) {
        tabRand.classList.toggle("active", !isPhrase);
        tabRand.setAttribute("aria-pressed", String(!isPhrase));
      }
      if (tabPhrase) {
        tabPhrase.classList.toggle("active", isPhrase);
        tabPhrase.setAttribute("aria-pressed", String(isPhrase));
      }
      if (paneRand) paneRand.hidden = isPhrase;
      if (panePhrase) panePhrase.hidden = !isPhrase;
      generatePassword();
    }

    if (tabRand)
      tabRand.addEventListener("click", function () {
        setPwdMode("random");
      });
    if (tabPhrase)
      tabPhrase.addEventListener("click", function () {
        setPwdMode("phrase");
        startTools();
      });

    [
      lenSlider,
      cbUpper,
      cbLower,
      cbDigits,
      cbSymbols,
      cbNoAmbig,
      wordsSlider,
      sepSelect,
      cbPhraseNum,
      cbPhraseSym,
      cbPhraseCap
    ].forEach(function (ctrl) {
      if (!ctrl) return;
      ctrl.addEventListener(
        ctrl.type === "checkbox" || ctrl.tagName === "SELECT" ? "change" : "input",
        generatePassword
      );
    });

    btnNewPwd.addEventListener("click", generatePassword);

    btnCopyPwd.addEventListener("click", function (e) {
      var text = pwdDisplay.textContent;
      var btn = e.currentTarget;
      function markCopied() {
        btn.textContent = "Copié ✓";
        setTimeout(function () {
          btn.textContent = "Copier";
        }, 1800);
      }
      function fallbackCopy() {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
          if (document.execCommand("copy")) markCopied();
        } catch (err) {}
        ta.remove();
        btn.focus({ preventScroll: true });
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(markCopied).catch(fallbackCopy);
      } else {
        fallbackCopy();
      }
    });

    setPwdMode(isProPage ? "random" : "phrase");

    var quizQ = document.getElementById("quiz-q");
    if (!quizQ) return;
    var QUIZ_SIZE = 5;
    var quizInitialized = false;

    function initQuizWithBank(bank) {
      if (quizInitialized) return;
      quizInitialized = true;
      var scoreEl = document.getElementById("quiz-score");
      var catEl = document.getElementById("quiz-cat");
      var progFill = document.getElementById("quiz-progress-fill");
      var optsWrap = document.getElementById("quiz-opts");
      var resEl = document.getElementById("quiz-res");
      var nextBtn = document.getElementById("quiz-next-btn");
      var restartBtn = document.getElementById("quiz-restart-btn");
      var summaryBox = document.getElementById("quiz-summary");
      var bankBadge = document.getElementById("quiz-bank-count");

      var partPool = bank && Array.isArray(bank.particuliers) ? bank.particuliers : [];
      var proOnlyPool = bank && Array.isArray(bank.pro) ? bank.pro : [];

      if (!partPool.length) {
        if (catEl) catEl.textContent = "Banque indisponible";
        quizQ.textContent = "La banque de questions n'a pas pu être chargée. Rechargez la page ou réessayez.";
        return;
      }

      var proGeneralCats = {
        "Banque & Paiement": true,
        "Faux Support PC": true,
        "Mots de passe": true,
        "Wi-Fi & Smartphone": true,
        "E-mails & Quotidien": true,
        "PC & Sauvegardes": true,
        "SMS & Colis": true
      };
      var proGeneralPool = partPool.filter(function (item) {
        return !!proGeneralCats[item.c];
      });
      if (proGeneralPool.length < 2) proGeneralPool = partPool;
      var totalBankCount = isProPage ? proOnlyPool.length + proGeneralPool.length : partPool.length;
      if (bankBadge && totalBankCount > 0)
        bankBadge.textContent = "5 questions au hasard parmi " + totalBankCount + " situations";

      var seenPrimary = {};
      var seenSecondary = {};

      function drawFromPool(pool, count, seenMap) {
        if (!pool.length) return [];
        var unseenIdx = [];
        for (var i = 0; i < pool.length; i++) {
          if (!seenMap[i]) unseenIdx.push(i);
        }
        if (unseenIdx.length < count) {
          Object.keys(seenMap).forEach(function (k) {
            delete seenMap[k];
          });
          unseenIdx = [];
          for (var j = 0; j < pool.length; j++) unseenIdx.push(j);
        }
        var shuffled = cryptoShuffle(unseenIdx).slice(0, count);
        shuffled.forEach(function (idx) {
          seenMap[idx] = true;
        });
        return shuffled.map(function (idx) {
          return pool[idx];
        });
      }

      function drawSessionQuestions() {
        if (isProPage && proOnlyPool.length >= 3) {
          var proPart = drawFromPool(proOnlyPool, 3, seenPrimary);
          var genPart = drawFromPool(proGeneralPool, QUIZ_SIZE - proPart.length, seenSecondary);
          return cryptoShuffle(proPart.concat(genPart));
        }
        return drawFromPool(partPool, QUIZ_SIZE, seenPrimary);
      }

      var sessionQuestions = [];
      var quizIndex = 0;
      var quizScore = 0;
      var answeredCurrent = false;

      function startNewQuizSession() {
        sessionQuestions = drawSessionQuestions();
        quizIndex = 0;
        quizScore = 0;
        if (summaryBox) summaryBox.hidden = true;
        renderQuizQuestion();
      }

      function showQuizSummary() {
        quizQ.textContent = "";
        if (optsWrap) optsWrap.textContent = "";
        if (resEl) resEl.textContent = "";
        if (nextBtn) nextBtn.style.display = "none";
        if (catEl) catEl.textContent = "Bilan de la série";
        if (progFill) progFill.style.width = "100%";

        var verdict =
          quizScore === QUIZ_SIZE
            ? "Sans faute ! Vous avez d'excellents réflexes face aux arnaques."
            : quizScore >= 4
              ? "Très bon niveau ! Encore un petit détail à surveiller, essayez une nouvelle série."
              : quizScore >= 3
                ? "Pas mal, mais certains pièges modernes sont très réalistes : relancez 5 nouvelles questions pour vous entraîner."
                : "Attention : plusieurs pièges très courants vous ont surpris. N'hésitez pas à rejouer ou à demander un point sécurité avec Guillaume.";

        if (summaryBox) {
          summaryBox.textContent = "";
          var scDiv = document.createElement("div");
          scDiv.className = "quiz-summary-score";
          scDiv.textContent = "Résultat : " + quizScore + " / " + QUIZ_SIZE;
          var vP = document.createElement("p");
          vP.style.fontSize = "0.92rem";
          vP.style.color = "var(--text-secondary)";
          vP.textContent = verdict;
          summaryBox.appendChild(scDiv);
          summaryBox.appendChild(vP);
          summaryBox.hidden = false;
          summaryBox.focus();
        }
        if (restartBtn) {
          restartBtn.style.display = "inline-flex";
          restartBtn.textContent = "Tirer 5 nouvelles questions ↺";
        }
      }

      function renderQuizQuestion() {
        if (!sessionQuestions.length) return;
        var current = sessionQuestions[quizIndex];
        answeredCurrent = false;

        if (catEl) catEl.textContent = current.c + " • Question " + (quizIndex + 1) + "/" + QUIZ_SIZE;
        if (scoreEl) scoreEl.textContent = "Score : " + quizScore + "/" + QUIZ_SIZE;
        if (progFill) progFill.style.width = ((quizIndex + 1) / QUIZ_SIZE) * 100 + "%";
        if (summaryBox) summaryBox.hidden = true;

        quizQ.textContent = current.q;
        if (optsWrap) optsWrap.textContent = "";
        if (resEl) resEl.textContent = "";
        if (nextBtn) nextBtn.style.display = "none";
        if (restartBtn) restartBtn.style.display = "none";

        var choices = cryptoShuffle([
          { text: current.ok, isOk: true },
          { text: current.ko, isOk: false }
        ]);
        choices.forEach(function (choice) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "quiz-choice";
          btn.textContent = choice.text;
          btn.addEventListener("click", function () {
            if (answeredCurrent) return;
            answeredCurrent = true;
            Array.from(optsWrap.querySelectorAll(".quiz-choice")).forEach(function (b, bIdx) {
              b.disabled = true;
              if (choices[bIdx].isOk) b.classList.add("is-correct");
            });
            if (choice.isOk) {
              quizScore += 1;
              if (scoreEl) scoreEl.textContent = "Score : " + quizScore + "/" + QUIZ_SIZE;
              if (resEl) {
                resEl.textContent = current.okMsg;
                resEl.style.color = "var(--emerald)";
              }
            } else {
              btn.classList.add("is-wrong");
              if (resEl) {
                resEl.textContent = current.koMsg;
                resEl.style.color = "var(--rose)";
              }
            }
            if (nextBtn) {
              nextBtn.textContent =
                quizIndex === QUIZ_SIZE - 1
                  ? "Voir mon bilan final →"
                  : "Question suivante (" + (quizIndex + 2) + "/" + QUIZ_SIZE + ") →";
              nextBtn.style.display = "inline-flex";
              resEl.focus();
            }
          });
          if (optsWrap) optsWrap.appendChild(btn);
        });
      }

      if (nextBtn)
        nextBtn.addEventListener("click", function () {
          if (quizIndex >= QUIZ_SIZE - 1) showQuizSummary();
          else {
            quizIndex += 1;
            renderQuizQuestion();
            quizQ.focus();
          }
        });
      if (restartBtn)
        restartBtn.addEventListener("click", function () {
          startNewQuizSession();
          quizQ.focus();
        });
      startNewQuizSession();
    }

    var outilsSec = document.getElementById("outils");
    var started = false;
    function startTools() {
      if (started || !quizQ) return;
      started = true;
      if (!secureRandom) {
        quizQ.textContent = "Tirage aléatoire indisponible dans ce navigateur.";
        return;
      }
      loadQuizBank(function (bank) {
        if (bank && Array.isArray(bank.words) && bank.words.length >= 20) {
          wordBank = bank.words;
          if (pwdMode === "phrase") generatePassword();
        } else {
          tabPhrase.disabled = true;
          if (pwdMode === "phrase") setPwdMode("random");
        }
        initQuizWithBank(bank);
      });
    }
    outilsSec.addEventListener("focusin", startTools, { once: true });
    if (outilsSec.contains(document.activeElement)) startTools();
    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(
        function (entries) {
          if (
            entries.some(function (e) {
              return e.isIntersecting;
            })
          ) {
            observer.disconnect();
            startTools();
          }
        },
        { rootMargin: "320px 0px" }
      );
      observer.observe(outilsSec);
    } else startTools();
  }
})();
