/* LeCarré · ambiance progressive, sans dépendance ni chargement bloquant. */
(function () {
  "use strict";

  var root = document.documentElement;
  if (root.classList.contains("ambiance")) return;
  root.classList.add("ambiance");
  root.classList.remove("rideau-on");

  var media = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var finePointer = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
  var manualReduced = false;
  try { manualReduced = localStorage.getItem("ocadre-motion") === "reduced"; } catch (e) { /* facultatif */ }
  var reduced = manualReduced || !!(media && media.matches);
  var previousMotion = root.classList.contains("mv");
  var scene = document.querySelector(".ouv") || document.querySelector("main > .sec, .order-hero");
  var word = document.querySelector(".ouv__mot");
  var pizza = document.querySelector(".ouv__objet .objet");
  var inView = true;
  var frame = 0;
  var lastFrame = 0;
  var elapsed = 0;
  var lastTime = 0;
  var particles = [];
  var field = null;
  var canvas = null;
  var ctx = null;
  var width = 0;
  var height = 0;
  var pixelRatio = 1;
  var pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  var pointerDirty = false;
  var ready = false;
  var leaveTimer = 0;
  var entranceTimer = 0;
  var preloadTimer = 0;
  var resizeTimer = 0;
  var observer = null;

  /* L'en-tête possède déjà la gestion du focus dans sa navigation. */
  var header = document.querySelector(".entete");
  var control = document.createElement("button");
  control.className = "amb-motion-toggle";
  control.type = "button";
  var controlIcon = document.createElement("span");
  controlIcon.className = "amb-motion-toggle__icon";
  controlIcon.setAttribute("aria-hidden", "true");
  var controlLabel = document.createElement("span");
  controlLabel.className = "amb-motion-toggle__label";
  control.appendChild(controlIcon);
  control.appendChild(controlLabel);
  if (header) header.appendChild(control);

  function applyPreference() {
    reduced = manualReduced || !!(media && media.matches);
    root.classList.toggle("amb-reduced", reduced);
    root.classList.toggle("amb-motion-on", !reduced);
    control.setAttribute("aria-pressed", reduced ? "true" : "false");
    control.setAttribute("aria-label", "Réduire les animations");
    controlLabel.textContent = reduced ? "Effets réduits" : "Réduire les effets";
    if (media && media.matches) {
      control.setAttribute("aria-disabled", "true");
      control.title = "Les animations sont réduites selon les préférences de votre appareil.";
    } else {
      control.removeAttribute("aria-disabled");
      control.title = reduced ? "Rétablir les animations" : "Réduire les animations";
    }
    /* Enlever mv rend aussi l'ancienne démonstration et ses mots entièrement statiques. */
    if (reduced) {
      if (root.classList.contains("mv")) previousMotion = true;
      root.classList.remove("mv");
      pointer.x = pointer.y = pointer.targetX = pointer.targetY = 0;
      pointerDirty = false;
      setPizzaPointer();
      finishPreparation();
    } else if (previousMotion) {
      root.classList.add("mv");
    }
    /* Contrat explicite avec les contours historiques ; aucune observation des classes. */
    document.dispatchEvent(new CustomEvent("ocadre:motionchange", { detail: { reduced: reduced } }));
    syncAnimation();
  }

  control.addEventListener("click", function () {
    if (media && media.matches) return;
    manualReduced = !reduced;
    try { localStorage.setItem("ocadre-motion", manualReduced ? "reduced" : "full"); } catch (e) { /* facultatif */ }
    applyPreference();
  });
  if (media) {
    if (media.addEventListener) media.addEventListener("change", applyPreference);
    else if (media.addListener) media.addListener(applyPreference);
  }

  /* Le verre suit les cartes et contrôles déjà présents ; aucune interaction n'est remplacée. */
  document.querySelectorAll(".ouv__statut, .panier").forEach(function (el) { el.classList.add("amb-glass"); });
  document.querySelectorAll(".entete__menu, .entete__repli").forEach(function (el) { el.classList.add("amb-glass-control"); });
  document.querySelectorAll(".menu").forEach(function (el) { el.classList.add("amb-glass-nav"); });
  document.querySelectorAll(".carte-tools").forEach(function (el) { el.classList.add("amb-glass-tools"); });

  /* La bande de verre au-dessus des onglets ne sert qu'une fois la barre collée sous l'en-tête :
     avant, elle dessinait un rectangle vide entre la tête de la carte et les onglets. */
  var glassTools = document.querySelectorAll(".carte-tools");
  if (glassTools.length) {
    var stuckQueued = false;
    var markStuck = function () {
      stuckQueued = false;
      var anyStuck = false;
      glassTools.forEach(function (el) {
        var limit = parseFloat(getComputedStyle(el).top);
        var stuck = el.offsetParent !== null && !isNaN(limit) && el.getBoundingClientRect().top <= limit + 1;
        el.classList.toggle("is-collee", stuck);
        if (stuck) anyStuck = true;
      });
      /* Téléphone : le contrôle des effets se réduit à son icône et la barre lui laisse sa place (voir ambiance.css). */
      root.classList.toggle("amb-onglets-colles", anyStuck);
    };
    var queueStuck = function () {
      if (stuckQueued) return;
      stuckQueued = true;
      (window.requestAnimationFrame || window.setTimeout)(markStuck);
    };
    window.addEventListener("scroll", queueStuck, { passive: true });
    window.addEventListener("resize", queueStuck);
    markStuck();
  }

  if (word && !word.querySelector(".amb-word__ink")) {
    var title = word.textContent.trim();
    var measure = document.createElement("span");
    measure.className = "amb-word__measure";
    measure.setAttribute("aria-hidden", "true");
    measure.textContent = title;
    var source = document.createElement("span");
    source.className = "amb-sr-only";
    source.textContent = title;
    var ink = document.createElement("span");
    ink.className = "amb-word__ink";
    ink.setAttribute("aria-hidden", "true");
    Array.from(title).forEach(function (char, index) {
      var letter = document.createElement("span");
      letter.className = "amb-letter";
      letter.textContent = char;
      letter.style.setProperty("--amb-i", String(index));
      letter.style.setProperty("--amb-wave", String(Math.sin(index * 0.9) * 0.5 + 0.5));
      ink.appendChild(letter);
    });
    word.textContent = "";
    word.classList.add("amb-word");
    word.appendChild(source);
    word.appendChild(measure);
    word.appendChild(ink);
  }

  if (pizza) {
    var image = pizza.querySelector("img");
    if (image) {
      var stage = document.createElement("div");
      stage.className = "amb-pizza__stage";
      image.parentNode.insertBefore(stage, image);
      stage.appendChild(image);
      var halo = document.createElement("span");
      halo.className = "amb-pizza__halo";
      halo.setAttribute("aria-hidden", "true");
      pizza.insertBefore(halo, stage);
      pizza.classList.add("amb-pizza");
    }
  }

  /* Un seul champ de particules, borné à 28 grains et 30 images/s (24 sur mobile). */
  if (scene) {
    scene.classList.add("amb-scene");
    field = document.createElement("div");
    field.className = "amb-field";
    field.setAttribute("aria-hidden", "true");
    ["red", "amber"].forEach(function (color) {
      var glow = document.createElement("span");
      glow.className = "amb-field__glow amb-field__glow--" + color;
      field.appendChild(glow);
    });
    canvas = document.createElement("canvas");
    canvas.className = "amb-field__particles";
    canvas.setAttribute("aria-hidden", "true");
    try { ctx = canvas.getContext("2d", { alpha: true }); } catch (e) { ctx = null; }
    if (ctx) field.appendChild(canvas);
    scene.insertBefore(field, scene.firstChild);
    scene.classList.add("amb-in-view");
    resize();
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        scene.classList.toggle("amb-in-view", inView);
        syncAnimation();
      }, { threshold: 0.01 });
      observer.observe(field);
    } else {
      window.addEventListener("scroll", measureVisibility, { passive: true });
      measureVisibility();
    }
    if (finePointer && finePointer.matches) {
      scene.addEventListener("pointermove", function (event) {
        if (reduced || event.pointerType === "touch") return;
        var rect = scene.getBoundingClientRect();
        pointer.targetX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2));
        pointer.targetY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2));
        pointerDirty = true;
        if (word) word.classList.add("amb-word-awake");
        syncAnimation();
      }, { passive: true });
      scene.addEventListener("pointerleave", function () {
        pointer.targetX = pointer.targetY = 0;
        pointerDirty = true;
        if (word) word.classList.remove("amb-word-awake");
      }, { passive: true });
    }
    scene.addEventListener("focusin", function () { if (!reduced && word) word.classList.add("amb-word-awake"); });
    scene.addEventListener("focusout", function () { if (word) word.classList.remove("amb-word-awake"); });
  }

  function measureVisibility() {
    if (!scene) return;
    var rect = (field || scene).getBoundingClientRect();
    inView = rect.bottom > 0 && rect.top < window.innerHeight;
    scene.classList.toggle("amb-in-view", inView);
    syncAnimation();
  }

  function resize() {
    if (!scene || !canvas || !ctx) return;
    width = field.clientWidth;
    height = field.clientHeight;
    if (!width || !height) { canvas.width = canvas.height = 0; return; }
    /* Un bitmap reste sous 1,5 Mpx / 6 Mo RGBA, même sur écran 4K ou page très haute. */
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5, 2048 / width, 2048 / height, Math.sqrt(1500000 / (width * height)));
    canvas.width = Math.max(1, Math.floor(width * pixelRatio));
    canvas.height = Math.max(1, Math.floor(height * pixelRatio));
    var count = width < 760 ? 12 : Math.min(28, Math.round(width / 52));
    particles = [];
    for (var i = 0; i < count; i++) {
      particles.push({
        x: ((i * 0.61803398875 + 0.07) % 1),
        y: ((i * 0.38196601125 + 0.14) % 1),
        size: 0.6 + (i % 4) * 0.32,
        speed: 0.012 + (i % 5) * 0.003,
        phase: i * 1.73,
        amber: i % 4 === 0
      });
    }
    draw();
  }

  function draw() {
    if (!ctx || !width || !height) return;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var progress = (p.y + elapsed * p.speed) % 1;
      var opacity = Math.sin(progress * Math.PI) * (p.amber ? 0.48 : 0.3);
      var x = (p.x + Math.sin(elapsed * 0.18 + p.phase) * 0.025) * width + pointer.x * 6;
      var y = (1 - progress) * height;
      ctx.fillStyle = p.amber ? "rgba(222,149,91," + opacity.toFixed(3) + ")" : "rgba(244,239,230," + opacity.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function setPizzaPointer() {
    if (!pizza) return;
    pizza.style.setProperty("--amb-rx", (-pointer.y * 2.2).toFixed(2) + "deg");
    pizza.style.setProperty("--amb-ry", (pointer.x * 2.8).toFixed(2) + "deg");
    pizza.style.setProperty("--amb-x", (pointer.x * 4).toFixed(2) + "px");
    pizza.style.setProperty("--amb-y", (pointer.y * 3).toFixed(2) + "px");
  }

  function tick(time) {
    frame = 0;
    if (reduced || document.hidden || !inView || root.classList.contains("menu-ouvert")) { lastTime = 0; return; }
    var interval = width < 760 ? 1000 / 24 : 1000 / 30;
    if (time - lastFrame >= interval) {
      var delta = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0;
      lastTime = time;
      lastFrame = time;
      elapsed += delta;
      if (pointerDirty && pizza) {
        pointer.x += (pointer.targetX - pointer.x) * 0.11;
        pointer.y += (pointer.targetY - pointer.y) * 0.11;
        if (Math.abs(pointer.targetX - pointer.x) < 0.005 && Math.abs(pointer.targetY - pointer.y) < 0.005) {
          pointer.x = pointer.targetX;
          pointer.y = pointer.targetY;
          pointerDirty = false;
        }
        setPizzaPointer();
      }
      draw();
    }
    if (ctx || (pizza && pointerDirty)) frame = window.requestAnimationFrame(tick);
  }

  function syncAnimation() {
    root.classList.toggle("amb-suspended", document.hidden);
    if (reduced || document.hidden || !inView || root.classList.contains("menu-ouvert") || !scene || (!ctx && !(pizza && pointerDirty)) || !window.requestAnimationFrame) {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      return;
    }
    if (!frame) frame = window.requestAnimationFrame(tick);
  }

  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resize(); measureVisibility(); }, 120);
  }, { passive: true });
  document.addEventListener("visibilitychange", syncAnimation);
  var menuButton = document.querySelector(".entete__menu");
  if (menuButton) menuButton.addEventListener("click", syncAnimation);
  var navigation = document.querySelector(".menu");
  if (navigation) navigation.addEventListener("click", function (event) {
    if (event.target.closest("a")) syncAnimation();
  });
  document.addEventListener("keydown", function (event) { if (event.key === "Escape") syncAnimation(); });
  window.addEventListener("pagehide", function () {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
  });
  window.addEventListener("pageshow", function (event) {
    if (event.persisted) finishPreparation();
    syncAnimation();
  });

  function finishPreparation() {
    if (ready) return;
    ready = true;
    clearTimeout(preloadTimer);
    root.classList.remove("amb-preparing");
    root.classList.add("amb-ready");
    if (document.querySelector(".rideau.amb-preloader") && !reduced) {
      root.classList.add("amb-preload-leaving");
      leaveTimer = setTimeout(function () { root.classList.remove("amb-preload-leaving"); }, 420);
    }
    if (!reduced) {
      root.classList.add("amb-entrance");
      entranceTimer = setTimeout(function () { root.classList.remove("amb-entrance"); }, 1650);
    }
    document.removeEventListener("pointerdown", dismissPreparation, true);
    document.removeEventListener("keydown", dismissPreparation, true);
  }

  function dismissPreparation() { finishPreparation(); }

  function waitForImage(image) {
    return new Promise(function (resolve) {
      if (image.complete) { resolve(); return; }
      function settle() {
        image.removeEventListener("load", settle);
        image.removeEventListener("error", settle);
        resolve();
      }
      image.addEventListener("load", settle, { once: true });
      image.addEventListener("error", settle, { once: true });
    });
  }

  function prepare() {
    var seen = false;
    try {
      seen = sessionStorage.getItem("ocadre-ambiance-v1") === "1";
      sessionStorage.setItem("ocadre-ambiance-v1", "1");
    } catch (e) { /* Le délai de secours reste indépendant du stockage. */ }
    var curtain = document.querySelector(".rideau");
    if (reduced || seen || !curtain) { finishPreparation(); return; }
    curtain.classList.add("amb-preloader");
    var caption = curtain.querySelector(".rideau__mot");
    if (caption) caption.textContent = "La carrée se prépare.";
    var line = document.createElement("span");
    line.className = "amb-preloader__line";
    line.setAttribute("aria-hidden", "true");
    curtain.appendChild(line);
    root.classList.add("amb-preparing");
    document.addEventListener("pointerdown", dismissPreparation, true);
    document.addEventListener("keydown", dismissPreparation, true);
    preloadTimer = setTimeout(finishPreparation, 1250);
    var critical = Array.prototype.slice.call(document.querySelectorAll(".entete__marque img, .ouv__objet img, main > .sec:first-of-type img:not([loading='lazy'])"), 0, 3);
    var resources = critical.map(waitForImage);
    if (document.fonts && document.fonts.ready) resources.push(document.fonts.ready.catch(function () {}));
    resources.push(new Promise(function (resolve) { setTimeout(resolve, 220); }));
    Promise.all(resources).then(finishPreparation).catch(finishPreparation);
  }

  /* Initialisation finale : on n'allume le mouvement qu'après avoir monté ses éléments. */
  prepare();
  applyPreference();
})();
