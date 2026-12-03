/* ==========================================================================
   O'Cadre — fx.js · v6 · mouvement (vanilla JS, optionnel)
   --------------------------------------------------------------------------
   Rien ici n'est nécessaire pour LIRE le site : HTML + CSS donnent une page entière et immobile.
   2. RÉVÉLER      [data-rv] reçoit .is-in en entrant à l'écran.
   3. PROGRESSION  une seule boucle, liée au défilement, écrit :
                     --p sur [data-scene]        (0 à 1 pendant que la scène épinglée est traversée)
                     .on / .cur sur les lettres  de [data-frappe]  (la grande phrase tapée)
                     .on sur les mots            de [data-allume]  (le paragraphe qui s'allume)
                     --fondu sur [data-fondu]    (la paire d'images : 0 = rendu chaud, 1 = filaire)
                   Source de la progression : la scène [data-scene] parente si elle existe, sinon la traversée de
                   l'écran par l'élément lui-même. data-de="0.1" data-a="0.6" bornent la part utilisée.
   4. POUSSIÈRE    [data-poussiere] : un <canvas> de points lumineux pour les sections sombres ; dessin suspendu
                   hors écran et onglet masqué, 30 images par seconde au plus.
   5. CALCUL       [data-calcul] (accueil) : la glissière « largeur » recalcule la surface du carré et du rond.
                   Ce n'est pas du mouvement : il tourne aussi en mouvement réduit (placé avant la garde).
   6. DÉRIVE       [data-derive="0.1"] : --dy (px), un léger décalage vertical lié au défilement (découpes).
   html.fx n'est posée qu'APRÈS une initialisation réussie : le CSS ne masque et n'épingle rien avant.
   prefers-reduced-motion : seul le calcul (point 5) s'exécute. Une erreur à l'initialisation : tout est défait, la page
   reste entière.
   ========================================================================== */
(function () {
  "use strict";

  var root = document.documentElement;
  var doc = document;

  /* ---- 5. Le carré et le rond (accueil) ----------------------------------- */
  /* Géométrie pure : carré de côté L = L² ; rond de diamètre L = π·L²/4 (78,5 % du carré). Aucun prix.
     Le HTML porte déjà les valeurs pour 30 cm : sans ce script, elles restent justes. */
  try {
    var calc = doc.querySelector("[data-calcul]");
    var range = calc && calc.querySelector("input[type='range']");
    if (range) {
      var fr = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f"); };
      var put = function (sel, v) {
        var l = calc.querySelectorAll(sel);
        for (var i = 0; i < l.length; i++) l[i].textContent = v;
      };
      var maj = function () {
        var L = parseFloat(range.value);
        if (!(L > 0)) return;
        var carre = Math.round(L * L), rond = Math.round((Math.PI * L * L) / 4);
        put("[data-c-l]", fr(L));
        put("[data-c-carre]", fr(carre));
        put("[data-c-rond]", fr(rond));
        put("[data-c-coins]", fr(carre - rond));
        calc.style.setProperty("--l", String(L));
        range.setAttribute("aria-valuetext", L + " centimètres");
      };
      range.addEventListener("input", maj);
      range.addEventListener("change", maj);
      maj();
    }
  } catch (e) {
    /* le HTML statique reste valable */
  }

  /* ---- Mouvement ---------------------------------------------------------- */
  var mm = window.matchMedia ? window.matchMedia.bind(window) : null;
  if (!mm || mm("(prefers-reduced-motion: reduce)").matches) return;
  if (!("IntersectionObserver" in window) || !window.requestAnimationFrame) return;

  var cleanups = [];
  function teardown() {
    root.classList.remove("fx");
    for (var i = 0; i < cleanups.length; i++) {
      try { cleanups[i](); } catch (e) { /* on continue */ }
    }
    cleanups = [];
    var t = doc.querySelectorAll("[data-rv]");
    for (var j = 0; j < t.length; j++) t[j].classList.add("is-in");
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function num(el, name, def) {
    var v = parseFloat(el.getAttribute(name));
    return isNaN(v) ? def : v;
  }

  /* ---- 2. Révéler --------------------------------------------------------- */
  function reveals() {
    var targets = doc.querySelectorAll("[data-rv]");
    if (!targets.length) return;
    var io = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            io.unobserve(entries[i].target);
            entries[i].target.classList.add("is-in");
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.01 }
    );
    for (var i = 0; i < targets.length; i++) io.observe(targets[i]);
    cleanups.push(function () { io.disconnect(); });
    /* filet : si l'observateur ne répond pas, ce qui est à l'écran est montré après 3 s */
    var t = setTimeout(function () {
      var vh = window.innerHeight || root.clientHeight;
      for (var i = 0; i < targets.length; i++) {
        var r = targets[i].getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) targets[i].classList.add("is-in");
      }
    }, 3000);
    cleanups.push(function () { clearTimeout(t); });
  }

  /* ---- 3. Progression ------------------------------------------------------ */
  /* Découpe le texte d'un élément. Les balises internes restent en place ; seuls les nœuds de texte sont enveloppés.
     Lettres : chaque mot devient un .fr-m insécable qui contient ses lettres .fr-l (le texte ne se recompose pas
     pendant la frappe). Le texte d'origine reste donné aux lecteurs d'écran par une copie .sr ; les lettres sont
     en aria-hidden. Mots : un .al-m par mot, sans copie (un mot entier reste lisible tel quel). */
  function split(host, letters) {
    var out = [];
    var texte = host.textContent;
    var walker = doc.createTreeWalker(host, 4 /* NodeFilter.SHOW_TEXT */, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    for (var i = 0; i < nodes.length; i++) {
      var parts = nodes[i].nodeValue.split(/([ \n\t]+)/); /* les espaces insécables restent dans le mot */
      var frag = doc.createDocumentFragment();
      for (var j = 0; j < parts.length; j++) {
        if (!parts[j]) continue;
        if (/^[ \n\t]+$/.test(parts[j])) { frag.appendChild(doc.createTextNode(" ")); continue; }
        var w = doc.createElement("span");
        if (letters) {
          w.className = "fr-m";
          var chars = Array.from ? Array.from(parts[j]) : parts[j].split("");
          for (var c = 0; c < chars.length; c++) {
            var l = doc.createElement("span");
            l.className = "fr-l";
            l.textContent = chars[c];
            w.appendChild(l);
            out.push(l);
          }
        } else {
          w.className = "al-m";
          w.textContent = parts[j];
          out.push(w);
        }
        frag.appendChild(w);
      }
      nodes[i].parentNode.replaceChild(frag, nodes[i]);
    }
    if (letters && out.length) {
      var vis = doc.createElement("span");
      vis.setAttribute("aria-hidden", "true");
      while (host.firstChild) vis.appendChild(host.firstChild);
      var sr = doc.createElement("span");
      sr.className = "sr";
      sr.textContent = texte.replace(/\s+/g, " ").trim();
      host.appendChild(sr);
      host.appendChild(vis);
    }
    return out;
  }
  function scenes() {
    var sc = [], items = [];
    var els = doc.querySelectorAll("[data-scene]");
    for (var i = 0; i < els.length; i++) sc.push({ el: els[i], p: 0, last: -1 });
    function sceneOf(el) {
      var host = el.closest ? el.closest("[data-scene]") : null;
      if (!host) return null;
      for (var i = 0; i < sc.length; i++) if (sc[i].el === host) return sc[i];
      return null;
    }
    function add(sel, kind) {
      var list = doc.querySelectorAll(sel);
      for (var i = 0; i < list.length; i++) {
        var el = list[i];
        var it = { el: el, kind: kind, scene: sceneOf(el), de: num(el, "data-de", 0), a: num(el, "data-a", 1), lit: 0, last: -1, units: null };
        if (kind === "frappe") it.units = split(el, true);
        if (kind === "allume") it.units = split(el, false);
        if (kind !== "fondu" && !it.units.length) continue;
        items.push(it);
      }
    }
    add("[data-frappe]", "frappe");
    add("[data-allume]", "allume");
    add("[data-fondu]", "fondu");
    /* 6. dérive : --dy = (milieu de l'élément - milieu de l'écran) × facteur, mesuré sur la place de l'élément dans
       son parent (pas sur sa boîte déjà déplacée) */
    var drift = [];
    var dl = doc.querySelectorAll("[data-derive]");
    for (var d = 0; d < dl.length; d++) drift.push({ el: dl[d], k: num(dl[d], "data-derive", 0.1), last: null });
    if (!sc.length && !items.length && !drift.length) return;

    var raf = 0;
    function update() {
      raf = 0;
      var vh = window.innerHeight || root.clientHeight;
      for (var i = 0; i < sc.length; i++) {
        var S = sc[i], r = S.el.getBoundingClientRect();
        S.p = clamp01(-r.top / Math.max(1, r.height - vh));
        var v = Math.round(S.p * 1000) / 1000;
        if (v !== S.last) { S.last = v; S.el.style.setProperty("--p", String(v)); }
      }
      for (var g = 0; g < drift.length; g++) {
        var D = drift[g], host = D.el.offsetParent || D.el.parentNode;
        var hr = host.getBoundingClientRect();
        if (hr.bottom < -vh || hr.top > 2 * vh) continue;
        var mid = hr.top + D.el.offsetTop + D.el.offsetHeight / 2;
        var dy = Math.round((mid - vh / 2) * D.k);
        if (dy !== D.last) { D.last = dy; D.el.style.setProperty("--dy", dy + "px"); }
      }
      for (var k = 0; k < items.length; k++) {
        var it = items[k], p;
        if (it.scene) p = it.scene.p;
        else {
          var q = it.el.getBoundingClientRect();
          if (q.bottom < -vh || q.top > 2 * vh) continue;
          /* 0 quand le haut de l'élément entre à 88 % de l'écran ; 1 quand il est centré (ou à 16 % s'il est très haut) */
          var from = vh * 0.88, to = Math.max(vh * 0.16, (vh - q.height) / 2);
          p = (from - q.top) / Math.max(1, from - to);
        }
        p = clamp01((p - it.de) / Math.max(0.0001, it.a - it.de));
        if (it.kind === "fondu") {
          var o = Math.round(p * 200) / 200;
          if (o !== it.last) { it.last = o; it.el.style.setProperty("--fondu", String(o)); }
          continue;
        }
        var U = it.units, lit = Math.round(p * U.length);
        if (lit === it.lit) continue;
        var lo = Math.min(lit, it.lit), hi = Math.max(lit, it.lit);
        for (var w = lo; w < hi; w++) U[w].classList.toggle("on", w < lit);
        if (it.kind === "frappe") {
          /* les deux dernières lettres tapées portent l'accent ; rien quand la phrase est finie */
          for (var c = Math.max(0, lo - 2); c < Math.min(U.length, hi + 1); c++) {
            U[c].classList.toggle("cur", lit < U.length && c < lit && c >= lit - 2);
          }
        }
        it.lit = lit;
      }
    }
    function ask() { if (!raf) raf = window.requestAnimationFrame(update); }
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    window.addEventListener("load", ask);
    cleanups.push(function () {
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      window.removeEventListener("load", ask);
      if (raf) window.cancelAnimationFrame(raf);
      for (var i = 0; i < sc.length; i++) sc[i].el.style.removeProperty("--p");
      for (var g = 0; g < drift.length; g++) drift[g].el.style.removeProperty("--dy");
      for (var k = 0; k < items.length; k++) {
        if (items[k].kind === "fondu") items[k].el.style.removeProperty("--fondu");
        else for (var u = 0; u < items[k].units.length; u++) { items[k].units[u].classList.add("on"); items[k].units[u].classList.remove("cur"); }
      }
    });
    return ask;
  }

  /* ---- 4. Poussière -------------------------------------------------------- */
  /* Des points lumineux qui montent très lentement, quelques-uns plus gros et flous (hors mise au point).
     Positions tirées d'une suite déterministe : le champ est le même d'une visite à l'autre. */
  function dust() {
    var hosts = doc.querySelectorAll("[data-poussiere]");
    if (!hosts.length) return;
    var layers = [];
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var small = mm("(max-width: 759px)").matches;
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    for (var i = 0; i < hosts.length; i++) {
      var c = doc.createElement("canvas");
      var ctx = c.getContext && c.getContext("2d");
      if (!ctx) continue;
      hosts[i].appendChild(c);
      var n = small ? 26 : 54, pts = [];
      for (var j = 0; j < n; j++) {
        var big = rnd() < 0.14;
        pts.push({ x: rnd(), y: rnd(), r: big ? 3 + rnd() * 5 : 0.5 + rnd() * 1.1, v: 0.004 + rnd() * 0.012, d: (rnd() - 0.5) * 0.006, a: big ? 0.1 + rnd() * 0.12 : 0.25 + rnd() * 0.55, ph: rnd() * 6.283, big: big });
      }
      layers.push({ host: hosts[i], c: c, ctx: ctx, pts: pts, on: false, w: 0, h: 0, color: "" });
    }
    if (!layers.length) return;
    function size(L) {
      var w = L.host.clientWidth, h = L.host.clientHeight;
      if (w === L.w && h === L.h) return;
      L.w = w; L.h = h;
      L.c.width = Math.round(w * dpr); L.c.height = Math.round(h * dpr);
      L.color = getComputedStyle(L.host).color;
    }
    function draw(L, t) {
      size(L);
      if (!L.w || !L.h) return;
      var ctx = L.ctx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, L.w, L.h);
      ctx.fillStyle = L.color;
      for (var i = 0; i < L.pts.length; i++) {
        var P = L.pts[i];
        var y = (((P.y - t * P.v) % 1) + 1) % 1;
        var x = (((P.x + t * P.d + Math.sin(t * 0.2 + P.ph) * 0.006) % 1) + 1) % 1;
        var tw = 0.65 + 0.35 * Math.sin(t * 0.9 + P.ph);
        /* naît en bas, s'éteint en haut : pas de saut quand le point reboucle */
        var fade = Math.min(1, y / 0.08) * Math.min(1, (1 - y) / 0.12);
        ctx.globalAlpha = P.a * tw * fade;
        ctx.beginPath();
        ctx.arc(x * L.w, y * L.h, P.r, 0, 6.2832);
        ctx.fill();
        if (P.big) { /* un halo doux autour des points hors mise au point */
          ctx.globalAlpha = P.a * 0.35 * tw * fade;
          ctx.beginPath();
          ctx.arc(x * L.w, y * L.h, P.r * 2.2, 0, 6.2832);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        for (var j = 0; j < layers.length; j++) if (layers[j].host === entries[i].target) layers[j].on = entries[i].isIntersecting;
      }
      run();
    });
    for (var j2 = 0; j2 < layers.length; j2++) io.observe(layers[j2].host);
    var raf = 0, last = 0, t0 = (window.performance && performance.now()) || 0;
    function frame(ts) {
      raf = 0;
      var any = false;
      for (var k = 0; k < layers.length; k++) if (layers[k].on) any = true;
      if (!any || doc.hidden) return; /* hors écran ou onglet masqué : la boucle s'arrête, l'observateur la relance */
      if (ts - last > 32) {
        last = ts;
        for (var i = 0; i < layers.length; i++) if (layers[i].on) draw(layers[i], (ts - t0) / 1000);
      }
      raf = window.requestAnimationFrame(frame);
    }
    function run() { if (!raf && !doc.hidden) raf = window.requestAnimationFrame(frame); }
    doc.addEventListener("visibilitychange", run);
    cleanups.push(function () {
      io.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
      doc.removeEventListener("visibilitychange", run);
      for (var i = 0; i < layers.length; i++) if (layers[i].c.parentNode) layers[i].c.parentNode.removeChild(layers[i].c);
    });
  }

  /* ---- Départ : html.fx seulement si tout s'est initialisé ------------------ */
  try {
    var ask = scenes();
    dust();
    root.classList.add("fx");
    reveals();
    if (ask) ask();
  } catch (e) {
    teardown();
  }
})();
