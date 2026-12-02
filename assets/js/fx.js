/* ==========================================================================
   O'Cadre — fx.js · relief et mise en scène au défilement (vanilla JS)
   --------------------------------------------------------------------------
   Rien ici n'est nécessaire pour LIRE le site. Le HTML + CSS donnent une page
   complète et statique, scène signature incluse (elle y montre son ÉTAT FINAL).

   Les modes « animés » sont activés PAR CE FICHIER, après une initialisation
   réussie, jamais par le <head> :
     html.fx-on         tout est initialisé
     .scene.is-pinned   la scène « carré contre rond » est épinglée et pilotée
     .stack.is-stacking les sections glissent les unes sur les autres (sticky)
   Si quoi que ce soit lève une exception (init ou boucle), teardown() retire
   tous ces modes et les variables écrites : la page redevient statique et
   lisible. Si fx.js est bloqué, aucun mode n'est jamais posé.

   Performance : un seul requestAnimationFrame. Chaque image fait d'abord TOUTES
   les lectures (getBoundingClientRect), puis TOUTES les écritures (variables CSS,
   transform / opacity uniquement, jamais margin/top/left par image). Lissage
   exponentiel, éléments hors écran ignorés, écouteurs passifs, survol (tilt,
   boutons magnétiques) délégué à un seul écouteur et traité dans la même boucle.
   Lumière de tranche : [data-edge] (cartes de verre sombre) reçoit --ex/--ey, la position du
   pointeur en px, dans la même boucle ; pointeur fin uniquement, rien au tactile.
   prefers-reduced-motion : aucun mode animé, seulement l'ombre de l'en-tête.
   ========================================================================== */
(function () {
  "use strict";

  var root = document.documentElement;
  var mm = window.matchMedia ? window.matchMedia.bind(window) : null;
  var reduce = !!(mm && mm("(prefers-reduced-motion: reduce)").matches);
  var fine = !!(mm && mm("(hover: hover) and (pointer: fine)").matches);

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function seg(p, a, b) {
    return clamp((p - a) / (b - a), 0, 1);
  }
  function ease(t) {
    return t * t * (3 - 2 * t);
  }
  function q(sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  }

  /* ---- 0. Ombre de l'en-tête : seule chose active même en mouvement réduit --- */
  var header = document.querySelector(".site-header");
  function headerShadow() {
    if (header) header.classList.toggle("is-scrolled", (window.pageYOffset || root.scrollTop || 0) > 8);
  }
  headerShadow();
  window.addEventListener("scroll", headerShadow, { passive: true });

  if (reduce) return;

  /* ---- État partagé ------------------------------------------------------------ */
  var heroEl = document.querySelector("[data-hero]");
  var deck = heroEl && heroEl.querySelector("[data-deck]");
  var sceneEl = document.querySelector("[data-scene]");
  var numEl = sceneEl && sceneEl.querySelector("[data-scene-num]");
  var stackEl = document.querySelector("[data-stack]");
  var cards = stackEl ? q(".stack-card", stackEl) : [];
  var bar = null;
  var vh = window.innerHeight;
  var vw = window.innerWidth;
  var NAV = 52; // = --nav-h
  var STEP = 14; // décalage visible entre deux cartes empilées (px), voir depth.css
  var ticking = false;
  var dead = false;
  var lastT = 0;
  var heroCur = 0;
  var sceneCur = -1;
  var sceneVals = {};
  var lastNum = -1;
  var spCache = [];
  var stacking = false;
  var ptr = { x: 0, y: 0, moved: false, down: false };
  var hov = { tilt: null, magnet: null, edge: null };
  var cleanups = [];

  /* ---- teardown : retire tous les modes et variables → page statique lisible -- */
  function teardown() {
    dead = true;
    root.classList.remove("fx-on");
    if (sceneEl) {
      sceneEl.classList.remove("is-pinned", "is-night");
      sceneEl.removeAttribute("style");
    }
    if (stackEl) stackEl.classList.remove("is-stacking");
    cards.forEach(function (c) {
      c.style.removeProperty("--sp");
      c.style.removeProperty("--st-top");
    });
    if (deck) ["--p", "--mx", "--my"].forEach(function (k) { deck.style.removeProperty(k); });
    if (hov.tilt) resetTilt(hov.tilt);
    if (hov.magnet) resetMagnet(hov.magnet);
    if (hov.edge) resetEdge(hov.edge);
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    cleanups.forEach(function (fn) {
      try { fn(); } catch (e) { /* rien à faire */ }
    });
  }

  /* ---- Variables de la scène (état final = valeurs par défaut du CSS) ---------- */
  function setVar(el, cache, k, v) {
    var s = v.toFixed(3);
    if (cache[k] !== s) {
      cache[k] = s;
      el.style.setProperty(k, s);
    }
  }
  function sceneVars(el, p) {
    /* Chronologie (p = 0 : la feuille entre ; p ≈ 0,34 : elle est épinglée en haut de l'écran ; p = 1 : fin).
       0 → 0,34  le tracé se dessine sur le papier pendant l'entrée (la 1re phrase est déjà lisible)
       0,34 → 0,5 le papier reste, la 1re phrase se lit épinglée
       0,5 → 0,58 bascule papier → nuit, courte et SANS texte de corps visible (jamais de gris sur gris)
       0,6 → 0,9  coins, compteur 0 → 27, phrases 2 puis 3 ; 0,93 → 1 : seulement 7 % de défilement « mort » */
    var n = ease(seg(p, 0.62, 0.92));
    var c = sceneVals;
    setVar(el, c, "--draw", ease(seg(p, 0.02, 0.3)));
    setVar(el, c, "--lit", ease(seg(p, 0.14, 0.34)));
    setVar(el, c, "--c1", ease(seg(p, 0.6, 0.7)));
    setVar(el, c, "--c2", ease(seg(p, 0.66, 0.76)));
    setVar(el, c, "--c3", ease(seg(p, 0.72, 0.82)));
    setVar(el, c, "--c4", ease(seg(p, 0.78, 0.88)));
    setVar(el, c, "--night", ease(seg(p, 0.5, 0.58)));
    var s1out = ease(seg(p, 0.44, 0.5)); // les phrases se relaient sans se superposer
    var s2in = ease(seg(p, 0.6, 0.66));
    var s2out = ease(seg(p, 0.8, 0.85));
    var s3in = ease(seg(p, 0.86, 0.92));
    setVar(el, c, "--st1", 1 - s1out);
    setVar(el, c, "--st2", s2in * (1 - s2out));
    setVar(el, c, "--st3", s3in);
    setVar(el, c, "--num-o", ease(seg(p, 0.6, 0.7)));
    el.classList.toggle("is-night", p > 0.54);
    if (numEl) {
      var v = Math.round(27 * n);
      if (p >= 0.93) v = 27; // le compteur finit TOUJOURS sur 27 exact
      if (v !== lastNum) {
        numEl.textContent = v;
        lastNum = v;
      }
    }
  }

  /* ---- Pile de cartes : sticky adaptatif --------------------------------------- */
  /* Chaque carte s'accroche à top = min(rang, hauteur écran − hauteur carte) :
     une carte plus haute que l'écran défile jusqu'à voir son bas puis s'arrête,
     donc la pile fonctionne à toute taille (1024×768, tablette). Écrit au
     redimensionnement seulement, jamais par image. */
  function layoutStack() {
    if (!stackEl) return;
    vh = window.innerHeight;
    vw = window.innerWidth;
    var on = vw >= 768 && vh >= 520;
    stackEl.classList.toggle("is-stacking", on);
    stacking = on;
    spCache = [];
    cards.forEach(function (c) { c.style.removeProperty("--sp"); });
    if (!on) {
      cards.forEach(function (c) { c.style.removeProperty("--st-top"); });
      return;
    }
    var hs = cards.map(function (c) { return c.offsetHeight; }); // lectures
    cards.forEach(function (c, i) { // écritures
      if (c.classList.contains("stack-card--free")) return;
      var base = NAV + i * STEP;
      c.style.setProperty("--st-top", Math.min(base, vh - hs[i]).toFixed(1) + "px");
    });
  }

  /* ---- Survol délégué : inclinaison 3D + boutons magnétiques ------------------- */
  function resetTilt(el) {
    el.classList.remove("is-tilting");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--gx", "30%");
    el.style.setProperty("--gy", "0%");
  }
  function resetMagnet(el) {
    el.classList.remove("is-magnet");
    el.style.setProperty("--mx", "0");
    el.style.setProperty("--my", "0");
  }
  function resetEdge(el) {
    el.classList.remove("is-edge");
    el.style.removeProperty("--ex");
    el.style.removeProperty("--ey");
  }
  function onPointerMove(e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    var t = e.target && e.target.closest ? e.target : null;
    var tilt = t ? t.closest("[data-tilt]") : null;
    var mag = t ? t.closest("[data-magnet]") : null;
    var edge = t ? t.closest("[data-edge]") : null;
    if (edge !== hov.edge) {
      if (hov.edge) resetEdge(hov.edge);
      hov.edge = edge;
      if (edge) edge.classList.add("is-edge");
    }
    if (tilt !== hov.tilt) {
      if (hov.tilt) resetTilt(hov.tilt);
      hov.tilt = tilt;
      if (tilt) tilt.classList.add("is-live", "is-tilting");
    }
    if (mag !== hov.magnet) {
      if (hov.magnet) resetMagnet(hov.magnet);
      hov.magnet = mag;
      if (mag) mag.classList.add("is-magnet");
    }
    ptr.moved = true;
    request();
  }
  function onPointerLeaveWindow() {
    if (hov.tilt) resetTilt(hov.tilt);
    if (hov.magnet) resetMagnet(hov.magnet);
    if (hov.edge) resetEdge(hov.edge);
    hov.tilt = hov.magnet = hov.edge = null;
  }

  /* ---- Boucle unique ----------------------------------------------------------- */
  function frame(t) {
    ticking = false;
    if (dead) return;
    try {
      var dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016;
      lastT = t;
      var k = 1 - Math.exp(-dt * 11); // lissage indépendant de la fréquence d'image
      var busy = false;

      /* 1. LECTURES (toutes, avant toute écriture) */
      var y = window.pageYOffset || root.scrollTop || 0;
      var docMax = root.scrollHeight - vh;
      var heroR = deck && heroEl ? heroEl.getBoundingClientRect() : null;
      var sceneR = sceneEl && sceneEl.classList.contains("is-pinned") ? sceneEl.getBoundingClientRect() : null;
      var stackR = stacking && stackEl ? stackEl.getBoundingClientRect() : null;
      var nextTops = null;
      if (stackR && stackR.bottom > -200 && stackR.top < vh + 200) {
        nextTops = cards.map(function (c, i) {
          return i < cards.length - 1 ? cards[i + 1].getBoundingClientRect().top : 0;
        });
      }
      var tiltR = hov.tilt ? hov.tilt.getBoundingClientRect() : null;
      var magR = hov.magnet ? hov.magnet.getBoundingClientRect() : null;
      var edgeR = hov.edge ? hov.edge.getBoundingClientRect() : null;

      /* 2. ÉCRITURES */
      if (bar) bar.style.setProperty("--pp", (docMax > 0 ? clamp(y / docMax, 0, 1) : 0).toFixed(4));

      if (heroR && heroR.bottom > -50) {
        var hp = clamp(-heroR.top / ((heroR.height || 1) * 0.9), 0, 1);
        var d = hp - heroCur;
        if (Math.abs(d) > 0.0005) { heroCur += d * k; busy = true; } else heroCur = hp;
        deck.style.setProperty("--p", heroCur.toFixed(3));
      }

      if (sceneR) {
        var total = sceneR.height - vh;
        var lead = vh * 0.4; // le tracé commence quand la feuille entre dans l'écran
        var target = total > 0 ? clamp((lead - sceneR.top) / (lead + total) / 0.97, 0, 1) : 1;
        if (sceneCur < 0) sceneCur = target;
        var dd = target - sceneCur;
        if (Math.abs(dd) > 0.0004) { sceneCur += dd * k; busy = true; } else sceneCur = target;
        if (sceneR.bottom > -60 && sceneR.top < vh + 60) sceneVars(sceneEl, sceneCur);
      }

      if (nextTops) {
        for (var i = 0; i < cards.length - 1; i++) {
          var rest = NAV + (i + 1) * STEP;
          var sp = clamp((vh - nextTops[i]) / (vh - rest), 0, 1).toFixed(3);
          if (spCache[i] !== sp) {
            spCache[i] = sp;
            cards[i].style.setProperty("--sp", sp);
          }
        }
      }

      if (hov.tilt) {
        /* garde : élément masqué ou sans taille (modale fermée…) → pas de division par zéro */
        if (!tiltR || !tiltR.width || !tiltR.height ||
            ptr.x < tiltR.left || ptr.x > tiltR.right || ptr.y < tiltR.top || ptr.y > tiltR.bottom) {
          resetTilt(hov.tilt);
          hov.tilt = null;
        } else {
          var nx = clamp((ptr.x - tiltR.left) / tiltR.width - 0.5, -0.5, 0.5);
          var ny = clamp((ptr.y - tiltR.top) / tiltR.height - 0.5, -0.5, 0.5);
          hov.tilt.style.setProperty("--ry", (nx * 12).toFixed(2) + "deg");
          hov.tilt.style.setProperty("--rx", (-ny * 12).toFixed(2) + "deg");
          hov.tilt.style.setProperty("--gx", ((nx + 0.5) * 100).toFixed(1) + "%");
          hov.tilt.style.setProperty("--gy", ((ny + 0.5) * 100).toFixed(1) + "%");
        }
      }
      if (hov.magnet) {
        if (!magR || !magR.width || !magR.height) {
          resetMagnet(hov.magnet);
          hov.magnet = null;
        } else {
          var mx = clamp((ptr.x - (magR.left + magR.width / 2)) / magR.width, -1, 1);
          var my = clamp((ptr.y - (magR.top + magR.height / 2)) / magR.height, -1, 1);
          hov.magnet.style.setProperty("--mx", (mx * 8).toFixed(1));
          hov.magnet.style.setProperty("--my", (my * 6).toFixed(1));
        }
      }

      if (hov.edge) {
        /* lumière de tranche des cartes de verre sombre : position du pointeur dans la carte, en px */
        if (!edgeR || !edgeR.width || !edgeR.height) {
          resetEdge(hov.edge);
          hov.edge = null;
        } else {
          hov.edge.style.setProperty("--ex", clamp(ptr.x - edgeR.left, -40, edgeR.width + 40).toFixed(0) + "px");
          hov.edge.style.setProperty("--ey", clamp(ptr.y - edgeR.top, -40, edgeR.height + 40).toFixed(0) + "px");
        }
      }

      ptr.moved = false;
      if (busy) request(); // tant que le lissage converge ; au repos la boucle s'arrête
    } catch (err) {
      teardown();
    }
  }

  function request() {
    if (!ticking && !dead) {
      ticking = true;
      window.requestAnimationFrame(frame);
    }
  }

  /* ---- Initialisation (tout ou rien) ------------------------------------------- */
  function init() {
    /* barre de progression de lecture */
    bar = document.createElement("div");
    bar.className = "fx-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);

    /* décalage en cascade des révélations (main.js gère l'apparition) */
    [".stats", ".bento", ".restos", ".reviews", ".duo__steps", ".steps", ".order-strip__grid"].forEach(function (sel) {
      q(sel).forEach(function (grid) {
        q(":scope > .reveal", grid).forEach(function (kid, i) {
          kid.style.transitionDelay = i * 90 + "ms";
        });
      });
    });
    /* le décalage ne sert qu'à l'apparition : une fois l'opacité arrivée, on le retire pour que le
       survol (relief, ombre) et l'appui répondent sans délai */
    var clearDelay = function (e) {
      if (e.propertyName === "opacity" && e.target.style && e.target.style.transitionDelay) e.target.style.transitionDelay = "";
    };
    document.addEventListener("transitionend", clearDelay, true);
    cleanups.push(function () { document.removeEventListener("transitionend", clearDelay, true); });

    /* compteurs (le texte final est déjà dans le HTML) */
    var counters = q("[data-count]");
    if (counters.length && "IntersectionObserver" in window) {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          cio.unobserve(en.target);
          var el = en.target;
          var end = parseFloat(el.getAttribute("data-count"));
          var pre = el.getAttribute("data-prefix") || "";
          var suf = el.getAttribute("data-suffix") || "";
          var t0 = performance.now();
          (function tick(now) {
            var kk = clamp((now - t0) / 1100, 0, 1);
            el.textContent = pre + Math.round(end * (1 - Math.pow(1 - kk, 3))) + suf;
            if (kk < 1) requestAnimationFrame(tick);
            else el.textContent = pre + end + suf;
          })(t0);
        });
      }, { threshold: 0.6 });
      counters.forEach(function (c) { cio.observe(c); });
      cleanups.push(function () { cio.disconnect(); });
    }

    /* pile de cartes */
    layoutStack();

    /* scène épinglée : on ne l'active que si tout est en place */
    if (sceneEl && sceneEl.querySelector("[data-scene-pin]")) {
      sceneEl.classList.add("is-pinned");
    }

    /* survol : un seul écouteur délégué par type */
    if (fine) {
      document.addEventListener("pointermove", onPointerMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onPointerLeaveWindow, { passive: true });
      cleanups.push(function () {
        document.removeEventListener("pointermove", onPointerMove);
        document.documentElement.removeEventListener("pointerleave", onPointerLeaveWindow);
      });
    }

    window.addEventListener("scroll", request, { passive: true });
    var rt;
    window.addEventListener("resize", function () {
      vh = window.innerHeight;
      vw = window.innerWidth;
      clearTimeout(rt);
      rt = setTimeout(function () {
        if (dead) return;
        try { layoutStack(); request(); } catch (e) { teardown(); }
      }, 120);
    }, { passive: true });
    window.addEventListener("load", function () {
      if (dead) return;
      try { layoutStack(); request(); } catch (e) { teardown(); }
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (dead) return;
        try { layoutStack(); request(); } catch (e) { teardown(); }
      });
    }

    root.classList.add("fx-on");
    request();
  }

  try {
    init();
  } catch (err) {
    teardown();
  }
})();
