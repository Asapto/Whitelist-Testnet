/* O'Cadre — scripts du site (vanilla JS, sans dépendance) */
(function () {
  "use strict";

  /* ---- Menu mobile ------------------------------------------------------ */
  var toggle = document.querySelector(".nav-toggle");
  var header = document.querySelector(".site-header");
  if (toggle && header) {
    /* html.nav-lock : le menu mobile est plein écran, la page derrière ne défile pas */
    var setNav = function (open) {
      header.classList.toggle("nav-open", open);
      document.documentElement.classList.toggle("nav-lock", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    };
    toggle.addEventListener("click", function () {
      setNav(!header.classList.contains("nav-open"));
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && header.classList.contains("nav-open")) {
        setNav(false);
        toggle.focus();
      }
    });
    header.querySelectorAll(".nav a").forEach(function (a) {
      a.addEventListener("click", function () {
        setNav(false);
      });
    });
    /* repasser en grand écran referme le menu */
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 900 && header.classList.contains("nav-open")) setNav(false);
    });
  }

  /* ---- Lien actif dans la navigation ------------------------------------ */
  var path = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav__links a").forEach(function (a) {
    var href = a.getAttribute("href");
    if (href === path) a.setAttribute("aria-current", "page");
  });

  /* confirme au <head> que ce script tourne : sinon il retire html.js après 3 s et rien ne reste masqué */
  /* « js » est reposée ici aussi : si ce script arrive après les 3 s, le bouton de menu revient avec lui */
  document.documentElement.classList.add("js", "js-ok");

  /* ---- Navigation de la carte (section active) -------------------------- */
  var menuLinks = document.querySelectorAll(".menu-nav a[href^='#']");
  if (menuLinks.length && "IntersectionObserver" in window) {
    var sections = [];
    menuLinks.forEach(function (a) {
      var s = document.querySelector(a.getAttribute("href"));
      if (s) sections.push({ el: s, link: a });
    });
    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          sections.forEach(function (s) {
            s.link.classList.toggle("is-active", s.el === entry.target);
          });
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    sections.forEach(function (s) {
      spy.observe(s.el);
    });
  }

  /* ---- Ouvert / fermé en ce moment (accueil) ------------------------------
     Heure de Paris, pas celle de l'appareil. Trois restaurants, des midis différents :
     Forbach ferme le dimanche midi ; Betting et Saint-Avold ferment le samedi midi et le dimanche midi.
     Jours fériés : seul « ouvert le soir » est connu, on ne dit donc rien du midi.
     (parisNow et isHoliday : les mêmes que dans order.js.) */
  function parisNow() {
    var d = new Date();
    try {
      var p = new Date(d.toLocaleString("en-US", { timeZone: "Europe/Paris" }));
      if (!isNaN(p.getTime())) return p;
    } catch (e) { /* fuseau indisponible : heure de l'appareil */ }
    return d;
  }
  /* jours fériés en Moselle : 9 dates fixes (dont le 26 décembre), Vendredi saint, lundi de Pâques,
     Ascension, lundi de Pentecôte. Seul fait connu : « ouvert les jours fériés le soir ». */
  function isHoliday(d) {
    var y = d.getFullYear(), k = (d.getMonth() + 1) * 100 + d.getDate();
    if ([101, 501, 508, 714, 815, 1101, 1111, 1225, 1226].indexOf(k) >= 0) return true;
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    var i = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * i) / 451);
    var easter = new Date(y, Math.floor((h + i - 7 * m + 114) / 31) - 1, ((h + i - 7 * m + 114) % 31) + 1);
    return [-2, 1, 39, 50].some(function (n) {
      var e = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + n);
      return e.getMonth() === d.getMonth() && e.getDate() === d.getDate();
    });
  }

  var status = document.querySelector("[data-open-status]");
  if (status) {
    var now = parisNow();
    var day = now.getDay(); // 0 = dimanche
    var mins = now.getHours() * 60 + now.getMinutes();
    var H1130 = "11\u202fh\u202f30", H1730 = "17\u202fh\u202f30";
    var ferie = isHoliday(now);
    var open = null; // true, false, ou null : ni l'un ni l'autre (jour férié avant le soir)
    var text;
    if (mins >= 17 * 60 + 30 && mins < 22 * 60) {
      open = true;
      text = "Ouvert en ce moment";
    } else if (mins >= 22 * 60) {
      var tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      open = false;
      text = "Fermé pour le moment · " +
        (tm.getDay() === 0 || isHoliday(tm) ? "ouvre demain à " + H1730
          : tm.getDay() === 6 ? "Forbach ouvre demain à " + H1130
          : "ouvre demain à " + H1130);
    } else if (ferie && mins < 17 * 60 + 30) {
      text = "Jour férié · ouvert ce soir dès " + H1730;
    } else if (mins >= 14 * 60 || day === 0) {
      open = false;
      text = "Fermé pour le moment · ouvre à " + H1730;
    } else if (mins < 11 * 60 + 30) {
      open = false;
      text = "Fermé pour le moment · " + (day === 6 ? "Forbach ouvre à " : "ouvre à ") + H1130;
    } else if (day === 6) {
      open = true;
      text = "Forbach ouvert en ce moment · Betting et Saint\u2011Avold dès " + H1730;
    } else {
      open = true;
      text = "Ouvert en ce moment";
    }
    status.textContent = text;
    /* la pastille se colore en CSS : [data-open="1"|"0"] > .dot ; sans attribut, elle reste neutre */
    if (status.parentNode) {
      if (open === null) status.parentNode.removeAttribute("data-open");
      else status.parentNode.setAttribute("data-open", open ? "1" : "0");
    }
  }

  /* ---- Barre mobile : « Appeler » ouvre le choix du restaurant ------------
     Deux restaurants, deux numéros : le bouton ne compose jamais un numéro à la place du client.
     Sans ce script, le lien mène à la liste des restaurants. */
  var callBtn = document.querySelector("[data-calls]");
  var callLinks = document.querySelectorAll(".nav__calls a");
  if (callBtn && callLinks.length) {
    var sheet = document.createElement("div");
    sheet.className = "nav__calls callsheet";
    sheet.id = "callsheet";
    sheet.hidden = true;
    sheet.setAttribute("role", "group");
    sheet.setAttribute("aria-label", "Appeler un restaurant");
    callLinks.forEach(function (a) { sheet.appendChild(a.cloneNode(true)); });
    callBtn.parentNode.appendChild(sheet);
    callBtn.setAttribute("role", "button");
    callBtn.setAttribute("aria-expanded", "false");
    callBtn.setAttribute("aria-controls", "callsheet");
    var setCalls = function (on) {
      sheet.hidden = !on;
      callBtn.setAttribute("aria-expanded", on ? "true" : "false");
    };
    callBtn.addEventListener("click", function (e) {
      e.preventDefault();
      setCalls(sheet.hidden);
      if (!sheet.hidden) sheet.querySelector("a").focus();
    });
    callBtn.addEventListener("keydown", function (e) {
      if (e.key === " ") { e.preventDefault(); callBtn.click(); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !sheet.hidden) { setCalls(false); callBtn.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (!sheet.hidden && !sheet.contains(e.target) && !callBtn.contains(e.target)) setCalls(false);
    });
    sheet.addEventListener("click", function () { setCalls(false); });
  }

  /* ---- Formulaires (avis, devis) ----------------------------------------- */
  document.querySelectorAll("form[data-form]").forEach(function (form) {
    var msg = form.querySelector(".form-msg");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      var endpoint = form.getAttribute("action");
      var btn = form.querySelector("button[type='submit']");
      if (btn) btn.disabled = true;

      var done = function (ok, text) {
        if (btn) btn.disabled = false;
        if (!msg) return;
        msg.className = "form-msg " + (ok ? "is-ok" : "is-err");
        msg.textContent = text;
        msg.scrollIntoView({ behavior: "smooth", block: "nearest" });
        if (ok) form.reset();
      };

      if (!endpoint || endpoint === "#") {
        // Pas encore de point de terminaison serveur : on le dit franchement, rien n'est envoyé.
        done(false, "Ce formulaire n’est pas encore relié à un service d’envoi\u00a0: votre message n’a pas été transmis. Appelez-nous au 03\u00a087\u00a000\u00a066\u00a062 (Freyming\u2011Merlebach, Saint\u2011Avold) ou au 03\u00a087\u00a087\u00a054\u00a032 (Forbach).");
        return;
      }

      fetch(endpoint, { method: "POST", body: new FormData(form) })
        .then(function (r) {
          if (!r.ok) throw new Error(r.statusText);
          done(true, "Merci\u202f! Votre message a bien été envoyé.");
        })
        .catch(function () {
          done(false, "L’envoi a échoué. Appelez-nous directement au 03\u00a087\u00a000\u00a066\u00a062.");
        });
    });
  });

  /* ---- Bandeau cookies ---------------------------------------------------- */
  var cookie = document.querySelector(".cookie");
  if (cookie) {
    var KEY = "ocadre-cookies-ok";
    var seen = false;
    try {
      seen = localStorage.getItem(KEY) === "1";
    } catch (err) {
      seen = false;
    }
    if (!seen) {
      cookie.classList.add("is-visible");
      /* Trois états : carte (bureau, au chargement) → pastille « is-mini » (d'emblée sur mobile, après 6 s
         ou au premier défilement) → effacée « is-away » (premier défilement, 6 s sur mobile, 12 s sur bureau).
         Elle ne reste jamais sur un bouton ; le focus clavier la ramène (CSS :focus-within). */
      var mobile = window.matchMedia && window.matchMedia("(max-width: 820px)").matches;
      if (mobile) cookie.classList.add("is-mini");
      var timers = [];
      var settle = function (away) {
        cookie.classList.add("is-mini");
        if (away) cookie.classList.add("is-away");
      };
      timers.push(setTimeout(function () { settle(mobile); }, 6000));
      timers.push(setTimeout(function () { settle(true); }, 12000));
      var shrink = function () {
        if ((window.pageYOffset || document.documentElement.scrollTop || 0) > 60) {
          settle(true);
          timers.forEach(clearTimeout);
          window.removeEventListener("scroll", shrink);
        }
      };
      window.addEventListener("scroll", shrink, { passive: true });
    }
    var ok = cookie.querySelector("button");
    if (ok) {
      /* libellé court « OK » pour la pastille repliée (mobile) ; le libellé complet reste le nom accessible */
      ok.innerHTML = '<span class="cookie__full">' + ok.textContent + '</span><span class="cookie__short" aria-hidden="true">OK</span>';
      ok.addEventListener("click", function () {
        cookie.classList.remove("is-visible");
        try {
          localStorage.setItem(KEY, "1");
        } catch (err) {
          /* stockage indisponible : on ignore */
        }
      });
    }
  }

  /* ---- Année du pied de page ---------------------------------------------- */
  var year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();
})();
