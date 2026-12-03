/* ==========================================================================
   O'Cadre — fx.js · « Le Cadrage » (vanilla JS, optionnel)
   --------------------------------------------------------------------------
   Rien ici n'est nécessaire pour LIRE le site : le HTML + CSS donnent une page
   complète, dans son état final. Ce fichier fait trois choses, chacune gardée :

   1. L'ÂGE : les deux chiffres qui dépendent de la date (« 18 ans », un carré par
      année dans la frise). Le HTML contient déjà 18, exact du 14 février 2026 au
      13 février 2027 ; si ce script est bloqué, à reporter à la main chaque 14 février.

   2. JOUER UNE FOIS : [data-pose] (un bloc se pose), [data-lock] (les repères d'angle
      se verrouillent), [data-frise] (les carrés tombent un à un) reçoivent .is-in en
      entrant à l'écran. La classe html.fx, qui autorise le CSS à masquer l'état de
      départ, n'est posée qu'APRÈS une initialisation réussie, jamais par le <head>.
      Ce qui est déjà à l'écran au chargement ne s'anime pas.

   3. LA PREUVE DU HERO (accueil) :
      · bureau (≥ 1024 × 600) : .hero.is-pinned ; l'écran reste épinglé au plus 80vh,
        le rond s'assombrit avec le défilement (--p), puis « +27 % » remplace le mot
        (.is-proof, un état franc : aucun chiffre intermédiaire) ;
      · ailleurs : rien n'est épinglé et ce script ne fait rien : la preuve se joue une
        fois au chargement, en CSS seul (anneau, rond assombri, quatre coins), et le
        grand « +27 % » se pose au défilement comme tout bloc [data-pose].
      Une exception, où qu'elle survienne, appelle teardown() : tous les modes sont
      retirés et la page redevient statique et lisible.

   prefers-reduced-motion : seul le point 1 s'exécute.
   ========================================================================== */
(function () {
  "use strict";

  var root = document.documentElement;
  var doc = document;

  /* ---- 1. Âge et frise ---------------------------------------------------- */
  try {
    var SINCE = 2008;
    var now = new Date();
    /* années révolues depuis l'immatriculation (14 février 2008) : N+1 le 14 février, pas le 1er janvier */
    var age = now.getFullYear() - SINCE - (now.getMonth() < 1 || (now.getMonth() === 1 && now.getDate() < 14) ? 1 : 0);
    if (age >= 18 && age < 200) {
      var ages = doc.querySelectorAll("[data-age]");
      for (var a = 0; a < ages.length; a++) ages[a].textContent = String(age);
      var frises = doc.querySelectorAll("[data-frise]");
      for (var f = 0; f < frises.length; f++) {
        var cur = frises[f].querySelector(".is-now");
        var have = frises[f].querySelectorAll("i:not(.is-now)").length;
        for (var k = have; k < age; k++) frises[f].insertBefore(doc.createElement("i"), cur);
      }
    }
    var all = doc.querySelectorAll("[data-frise] i");
    for (var s = 0; s < all.length; s++) all[s].style.setProperty("--i", String(s));
  } catch (e) {
    /* le HTML statique reste valable */
  }

  /* ---- 2 et 3. Mouvement -------------------------------------------------- */
  var mm = window.matchMedia ? window.matchMedia.bind(window) : null;
  if (!mm || mm("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window) || !window.requestAnimationFrame) return;

  var hero = null;
  var pinned = false;
  var cleanups = [];

  function teardown() {
    root.classList.remove("fx");
    for (var i = 0; i < cleanups.length; i++) {
      try {
        cleanups[i]();
      } catch (e) {
        /* on continue */
      }
    }
    cleanups = [];
    var t = doc.querySelectorAll("[data-pose],[data-lock],[data-frise]");
    for (var j = 0; j < t.length; j++) t[j].classList.add("is-in");
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function playOnce() {
    var targets = doc.querySelectorAll("[data-pose],[data-lock],[data-frise]");
    if (!targets.length) return;
    var vh = window.innerHeight || root.clientHeight;
    var io = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            entries[i].target.classList.add("is-in");
            io.unobserve(entries[i].target);
          }
        }
      },
      { rootMargin: "0px 0px -14% 0px", threshold: 0.01 }
    );
    for (var i = 0; i < targets.length; i++) {
      var r = targets[i].getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) targets[i].classList.add("is-in"); /* déjà à l'écran : pas d'animation */
      else io.observe(targets[i]);
    }
    cleanups.push(function () {
      io.disconnect();
    });
  }

  function initHero() {
    hero = doc.querySelector("[data-hero]");
    if (!hero) return;
    var pin = hero.querySelector(".hero__pin");
    var swap = hero.querySelector(".hero__swap");
    var b = hero.querySelector("[data-hero-b]");
    var home = hero.querySelector("[data-hero-b-home]");
    if (!pin || !swap || !b || !home) return;

    var mq = mm("(min-width: 1024px) and (min-height: 600px)");
    var raf = 0;

    function update() {
      raf = 0;
      if (!pinned) return;
      try {
        var r = hero.getBoundingClientRect();
        var pr = pin.getBoundingClientRect();
        var travel = r.height - pr.height; /* la course : 80vh (épinglé, le hero n'a plus de marge basse) */
        var done = pr.top - r.top; /* 0 tant que l'écran n'est pas collé sous l'en-tête */
        var p = travel > 0 ? clamp(done / travel, 0, 1) : 1;
        hero.style.setProperty("--p", p.toFixed(3));
        var on = hero.classList.contains("is-proof");
        if (!on && p >= 0.5) hero.classList.add("is-proof");
        else if (on && p < 0.42) hero.classList.remove("is-proof");
      } catch (e) {
        teardown();
      }
    }
    function onScroll() {
      if (!raf && pinned) raf = window.requestAnimationFrame(update);
    }
    function setMode() {
      try {
        var want = mq.matches;
        if (want && !pinned) {
          swap.appendChild(b);
          hero.classList.remove("is-proof");
          hero.classList.add("is-pinned");
          pinned = true;
          update();
        } else if (!want && pinned) {
          unpin();
        }
      } catch (e) {
        teardown();
      }
    }
    function unpin() {
      pinned = false;
      home.classList.add("is-in");
      home.appendChild(b);
      hero.classList.remove("is-pinned");
      hero.classList.add("is-proof");
      hero.style.removeProperty("--p");
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    if (mq.addEventListener) mq.addEventListener("change", setMode);
    else if (mq.addListener) mq.addListener(setMode);

    cleanups.push(function () {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (mq.removeEventListener) mq.removeEventListener("change", setMode);
      else if (mq.removeListener) mq.removeListener(setMode);
      if (pinned) unpin();
      hero.classList.add("is-proof");
    });

    setMode();
  }

  try {
    playOnce();
    root.classList.add("fx");
    initHero();
  } catch (e) {
    teardown();
  }
})();
