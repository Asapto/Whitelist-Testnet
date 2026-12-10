/* ==========================================================================
   O'Cadre — fx.js · mouvement (vanilla JS, optionnel)
   --------------------------------------------------------------------------
   Rien ici n'est nécessaire pour LIRE le site : HTML + CSS donnent une page entière.
   1. L'ÂGE        [data-age] et [data-frise] : les chiffres qui dépendent de la date (14 février 2008).
   2. RÉVÉLER      [data-rv] reçoit .is-in en entrant à l'écran (CSS : html.mv [data-rv]).
                   html.mv n'est posée qu'APRÈS une initialisation réussie : sinon rien n'est masqué.
   3. PARALLAXE    [data-px="0.12"] : l'élément glisse d'une fraction du défilement (--py, en px).
   4. CONTOURS     [data-contours] : des carrés concentriques dessinés sur <canvas>, qui respirent lentement.
                   Dessin suspendu hors écran et onglet masqué ; motif CSS statique si l'ambiance est réduite.
   5. SCÈNES       [data-mots] : une phrase dont les mots s'allument au fil du défilement (.mot.on) ;
                   [data-preuve] : la scène « +27 % » de l'accueil. Le script n'écrit que deux nombres, --a (entrée)
                   et --b (démonstration), de 0 à 1 ; le CSS fait le reste. [data-compte] compte jusqu'à sa valeur.
   prefers-reduced-motion : seul le point 1 s'exécute (les contours gardent leur motif fixe en CSS).
   Le rideau de chargement est en CSS seul (voir .rideau) : ce fichier n'y touche pas.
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

  /* ---- Mouvement ---------------------------------------------------------- */
  var mm = window.matchMedia ? window.matchMedia.bind(window) : null;
  if (!mm || mm("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window) || !window.requestAnimationFrame) return;

  var cleanups = [];
  function teardown() {
    root.classList.remove("mv");
    for (var i = 0; i < cleanups.length; i++) {
      try { cleanups[i](); } catch (e) { /* on continue */ }
    }
    cleanups = [];
    var t = doc.querySelectorAll("[data-rv]");
    for (var j = 0; j < t.length; j++) t[j].classList.add("is-in");
  }

  /* ---- 2. Révéler --------------------------------------------------------- */
  function reveals() {
    var targets = doc.querySelectorAll("[data-rv]");
    if (!targets.length) return;
    var io = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            var el = entries[i].target;
            io.unobserve(el);
            if (el.hasAttribute("data-rv")) el.classList.add("is-in");
            /* un titre masqué est entièrement rogné : c'est son parent qu'on observe */
            for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
              if (c.getAttribute("data-rv") === "masque") c.classList.add("is-in");
            }
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.01 }
    );
    for (var i = 0; i < targets.length; i++) {
      var masked = targets[i].getAttribute("data-rv") === "masque" && targets[i].parentElement;
      io.observe(masked ? targets[i].parentElement : targets[i]);
    }
    cleanups.push(function () { io.disconnect(); });
    /* filet : si l'observateur ne répond pas, tout est montré après 4 s pour ce qui est déjà à l'écran */
    var t = setTimeout(function () {
      var vh = window.innerHeight || root.clientHeight;
      for (var i = 0; i < targets.length; i++) {
        var r = targets[i].getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) targets[i].classList.add("is-in");
      }
    }, 4000);
    cleanups.push(function () { clearTimeout(t); });
  }

  /* ---- 3. Parallaxe ------------------------------------------------------- */
  function parallax() {
    var els = doc.querySelectorAll("[data-px]");
    if (!els.length) return;
    var items = [];
    var small = mm("(max-width: 759px)").matches; /* petit écran : les tirages sont serrés, la course est divisée par deux */
    for (var i = 0; i < els.length; i++) {
      var k = parseFloat(els[i].getAttribute("data-px"));
      if (small) k = k / 2;
      if (k) items.push({ el: els[i], k: Math.max(-0.5, Math.min(0.5, k)), on: false, py: 0 });
    }
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        for (var j = 0; j < items.length; j++) if (items[j].el === entries[i].target) items[j].on = entries[i].isIntersecting;
      }
      ask();
    }, { rootMargin: "20% 0px 20% 0px" });
    for (var j = 0; j < items.length; j++) io.observe(items[j].el);
    var raf = 0;
    function update() {
      raf = 0;
      var vh = window.innerHeight || root.clientHeight;
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (!it.on) continue;
        var r = it.el.getBoundingClientRect();
        var mid = r.top - it.py + r.height / 2; /* position sans le décalage déjà appliqué */
        it.py = Math.round((vh / 2 - mid) * it.k * 10) / 10;
        it.el.style.setProperty("--py", it.py + "px");
      }
    }
    function ask() { if (!raf) raf = window.requestAnimationFrame(update); }
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    cleanups.push(function () {
      io.disconnect();
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      for (var i = 0; i < items.length; i++) items[i].el.style.removeProperty("--py");
    });
    ask();
  }

  /* ---- 4. Contours : des carrés concentriques ----------------------------- */
  /* Trois « collines » carrées par bloc ; chacune émet des carrés arrondis qui s'élargissent très lentement.
     Positions en fractions de la boîte, constantes : le dessin est le même d'une visite à l'autre. */
  var HILLS = [
    { x: 0.2, y: 0.34, rot: -0.14, step: 58, n: 8, v: 0.03 },
    { x: 0.84, y: 0.7, rot: 0.2, step: 66, n: 8, v: 0.024 },
    { x: 0.5, y: 1.1, rot: 0.06, step: 76, n: 6, v: 0.018 }
  ];
  function contours() {
    var hosts = doc.querySelectorAll("[data-contours]");
    if (!hosts.length) return;
    var layers = [];
    for (var i = 0; i < hosts.length; i++) {
      var c = doc.createElement("canvas");
      var ctx = c.getContext && c.getContext("2d");
      if (!ctx) continue;
      hosts[i].appendChild(c);
      hosts[i].classList.add("is-vivant");
      layers.push({ host: hosts[i], c: c, ctx: ctx, on: false, w: 0, h: 0, ratio: 1, color: "" });
    }
    if (!layers.length) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var paused = root.classList.contains("amb-reduced");
    /* téléphone : le motif est dessiné une fois par calque (et à chaque changement de taille), il ne respire pas.
       Le défilement au doigt garde toutes ses images. */
    var still = !!(window.matchMedia && window.matchMedia("(max-width: 759px)").matches);
    function size(L) {
      var w = L.host.clientWidth, h = L.host.clientHeight;
      if (w === L.w && h === L.h) return;
      L.w = w; L.h = h;
      /* Même plafond que l'ambiance : au plus 1,5 Mpx / 2048 px par côté, par calque.
         Le dessin conserve ses coordonnées CSS grâce au ratio propre à chaque bitmap. */
      L.ratio = w && h ? Math.min(dpr, 2048 / w, 2048 / h, Math.sqrt(1500000 / (w * h))) : 1;
      L.c.width = w ? Math.max(1, Math.floor(w * L.ratio)) : 0;
      L.c.height = h ? Math.max(1, Math.floor(h * L.ratio)) : 0;
      L.color = getComputedStyle(L.host).color;
    }
    function square(ctx, half, r) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-half, -half, 2 * half, 2 * half, r);
      else ctx.rect(-half, -half, 2 * half, 2 * half);
      ctx.stroke();
    }
    function draw(L, t) {
      size(L);
      if (!L.w || !L.h) return;
      var ctx = L.ctx;
      ctx.setTransform(L.ratio, 0, 0, L.ratio, 0, 0);
      ctx.clearRect(0, 0, L.w, L.h);
      ctx.strokeStyle = L.color;
      ctx.lineWidth = 1;
      var k = Math.max(0.7, Math.min(1.5, L.w / 1100));
      for (var i = 0; i < HILLS.length; i++) {
        var H = HILLS[i], step = H.step * k, ph = (t * H.v) % 1;
        ctx.save();
        ctx.translate(H.x * L.w, H.y * L.h);
        ctx.rotate(H.rot + Math.sin(t * 0.05 + i) * 0.03);
        for (var j = 0; j < H.n; j++) {
          var u = j + ph; /* 0 … n */
          var half = 10 + u * step;
          /* naît et s'éteint en douceur : pas de saut quand la phase reboucle */
          var al = Math.min(1, u / 1.2) * Math.min(1, (H.n - u) / 2.5);
          ctx.globalAlpha = al;
          square(ctx, half, half * 0.22);
        }
        ctx.restore();
      }
    }
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        for (var j = 0; j < layers.length; j++) if (layers[j].host === entries[i].target) layers[j].on = entries[i].isIntersecting;
      }
      run();
    });
    for (var j = 0; j < layers.length; j++) io.observe(layers[j].host);
    var raf = 0, last = 0, t0 = (window.performance && performance.now()) || 0;
    function frame(ts) {
      raf = 0;
      if (paused || doc.hidden) return;
      var any = false;
      if (ts - last > 40) { /* 24 images par seconde suffisent à un mouvement aussi lent */
        last = ts;
        for (var i = 0; i < layers.length; i++) {
          var L = layers[i];
          if (!L.on) continue;
          if (still && L.done && L.w === L.host.clientWidth && L.h === L.host.clientHeight) continue;
          draw(L, still ? 7 : (ts - t0) / 1000);
          L.done = true;
        }
      }
      for (var k = 0; k < layers.length; k++) if (layers[k].on && !(still && layers[k].done)) any = true;
      if (any && !doc.hidden) raf = window.requestAnimationFrame(frame);
    }
    function run() {
      if (paused || doc.hidden) {
        if (raf) window.cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      if (!raf) raf = window.requestAnimationFrame(frame);
    }
    function onMotionChange(event) {
      paused = !!(event && event.detail && event.detail.reduced) || root.classList.contains("amb-reduced");
      for (var i = 0; i < layers.length; i++) {
        /* Retirer is-vivant rétablit le motif SVG fixe fourni par le socle CSS. */
        layers[i].host.classList.toggle("is-vivant", !paused);
        layers[i].c.hidden = paused;
        layers[i].done = false;
      }
      run();
    }
    doc.addEventListener("visibilitychange", run);
    doc.addEventListener("ocadre:motionchange", onMotionChange);
    window.addEventListener("resize", run);
    if (paused) onMotionChange();
    cleanups.push(function () {
      io.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
      doc.removeEventListener("visibilitychange", run);
      doc.removeEventListener("ocadre:motionchange", onMotionChange);
      window.removeEventListener("resize", run);
      for (var i = 0; i < layers.length; i++) {
        layers[i].host.classList.remove("is-vivant");
        if (layers[i].c.parentNode) layers[i].c.parentNode.removeChild(layers[i].c);
      }
    });
  }

  /* ---- 5. Scènes liées au défilement -------------------------------------- */
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function scenes() {
    var phrases = [], preuves = [];
    /* 5a. découpe en mots : on n'enveloppe que les nœuds de texte, les balises (la sérif) restent en place */
    var hosts = doc.querySelectorAll("[data-mots]");
    for (var h = 0; h < hosts.length; h++) {
      var words = [];
      var walker = doc.createTreeWalker(hosts[h], 4 /* NodeFilter.SHOW_TEXT */, null);
      var nodes = [], n;
      while ((n = walker.nextNode())) nodes.push(n);
      for (var i = 0; i < nodes.length; i++) {
        var parts = nodes[i].nodeValue.split(/( +)/); /* les espaces insécables restent dans le mot */
        var frag = doc.createDocumentFragment();
        for (var j = 0; j < parts.length; j++) {
          if (!parts[j]) continue;
          if (/^ +$/.test(parts[j])) { frag.appendChild(doc.createTextNode(parts[j])); continue; }
          var sp = doc.createElement("span");
          sp.className = "mot";
          sp.textContent = parts[j];
          frag.appendChild(sp);
          words.push(sp);
        }
        nodes[i].parentNode.replaceChild(frag, nodes[i]);
      }
      if (words.length) phrases.push({ el: hosts[h], words: words, lit: 0 });
    }
    /* 5b. la preuve */
    var secs = doc.querySelectorAll("[data-preuve]");
    for (var s = 0; s < secs.length; s++) {
      var pin = secs[s].firstElementChild;
      var cpt = secs[s].querySelector("[data-compte]");
      preuves.push({ el: secs[s], pin: pin, cpt: cpt, max: cpt ? parseInt(cpt.getAttribute("data-compte"), 10) || 0 : 0, shown: -1, sticky: false });
    }
    if (!phrases.length && !preuves.length) return;
    function measure() {
      for (var i = 0; i < preuves.length; i++) {
        preuves[i].sticky = !!preuves[i].pin && getComputedStyle(preuves[i].pin).position === "sticky";
      }
    }
    var raf = 0;
    function update() {
      raf = 0;
      var vh = window.innerHeight || root.clientHeight;
      for (var i = 0; i < phrases.length; i++) {
        var P = phrases[i], r = P.el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > 2 * vh) continue;
        /* 0 quand le haut de la phrase entre par le bas, 1 quand elle est centrée */
        var from = vh * 0.92, to = Math.max(vh * 0.12, (vh - r.height) / 2);
        var p = clamp01((from - r.top) / Math.max(1, from - to));
        var lit = Math.round(p * P.words.length);
        if (lit === P.lit) continue;
        for (var w = Math.min(lit, P.lit); w < Math.max(lit, P.lit); w++) P.words[w].classList.toggle("on", w < lit);
        P.lit = lit;
      }
      for (var k = 0; k < preuves.length; k++) {
        var S = preuves[k], q = S.el.getBoundingClientRect();
        if (q.bottom < -vh || q.top > 2 * vh) continue;
        var a, b;
        if (S.sticky) {
          a = clamp01((vh - q.top) / vh); /* la section monte : l'objet et le chiffre entrent */
          b = clamp01(-q.top / Math.max(1, (q.height - vh) * 0.82)); /* tenue à l'écran : le rond, puis les coins */
        } else {
          a = clamp01((vh * 0.96 - q.top) / (vh * 0.62));
          b = clamp01((vh * 0.5 - q.top) / (vh * 0.42));
        }
        a = 1 - Math.pow(1 - a, 3);
        S.el.style.setProperty("--a", a.toFixed(4));
        S.el.style.setProperty("--b", b.toFixed(4));
        /* Le chiffre ne dépend PAS du défilement : il compte une fois, en 0,7 s, quand la scène entre, et finit
           toujours sur sa valeur. À l'arrêt, la page n'affiche jamais un autre nombre que 27. */
        if (S.cpt && !S.counted && a > 0.55) { S.counted = true; count(S); }
      }
    }
    function count(S) {
      var t0 = 0;
      (function step(ts) {
        if (!t0) t0 = ts;
        var p = clamp01((ts - t0) / 700);
        S.cpt.textContent = String(Math.max(1, Math.round(S.max * (1 - Math.pow(1 - p, 3)))));
        if (p < 1) S.tick = window.requestAnimationFrame(step);
        else { S.tick = 0; S.cpt.textContent = String(S.max); }
      })(window.performance ? performance.now() : 0);
    }
    function ask() { if (!raf) raf = window.requestAnimationFrame(update); }
    function onResize() { measure(); ask(); }
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", onResize);
    cleanups.push(function () {
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", onResize);
      if (raf) window.cancelAnimationFrame(raf);
      for (var i = 0; i < preuves.length; i++) {
        preuves[i].el.style.removeProperty("--a");
        preuves[i].el.style.removeProperty("--b");
        if (preuves[i].tick) window.cancelAnimationFrame(preuves[i].tick);
        if (preuves[i].cpt) preuves[i].cpt.textContent = String(preuves[i].max);
      }
    });
    /* la mise en page de l'épinglage dépend de html.mv : on mesure après l'avoir posée */
    measure();
    update();
  }

  try {
    reveals();
    root.classList.add("mv");
    parallax();
    contours();
    scenes();
  } catch (e) {
    teardown();
  }
})();
