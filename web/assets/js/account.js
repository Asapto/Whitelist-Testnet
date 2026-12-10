(function () {
  "use strict";
  var api = window.OcadreAPI;
  var serviceUnavailable = false;
  var $ = function (id) { return document.getElementById(id); };
  var state = { mode: "login", panel: "orders", user: null, products: [], favorites: [], addresses: [], browse: false, addressId: null, orderId: null, settings: { paymentsEnabled: false }, generation: 0, orderGeneration: 0 };
  var money = function (cents) { return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format((Number(cents) || 0) / 100); };
  var dates = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "medium", timeStyle: "short" });
  var date = function (value) { var d = new Date(value); return isNaN(d.getTime()) ? "Créneau à confirmer" : dates.format(d); };
  var statuses = { PENDING: "En attente de paiement", CONFIRMED: "Confirmée", PREPARING: "En préparation", READY: "Prête à retirer", OUT_FOR_DELIVERY: "En livraison", COMPLETED: "Terminée", CANCELLED: "Annulée" };
  var payments = { pending: "Paiement en attente", paid: "Payée", expired: "Paiement expiré", refunded: "Remboursée", disputed: "Paiement contesté", failed: "Paiement échoué" };

  function node(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function message(text, error, target) {
    var box = $(target || "account-message");
    if (!box) return;
    box.textContent = text || "";
    box.classList.toggle("is-error", !!error);
  }
  function empty(container, text) { container.replaceChildren(node("p", "account-empty", text)); }
  function button(text, fn, className) {
    var b = node("button", className || "btn btn--outline btn--sm", text);
    b.type = "button";
    b.addEventListener("click", function () { run(b, fn); });
    return b;
  }
  function link(text, href, className) { var a = node("a", className || "btn btn--primary btn--sm", text); a.href = href; return a; }
  async function run(b, fn, target) {
    if (b.disabled) return;
    b.disabled = true;
    var generation = state.generation;
    var errorTarget = target || ($("order-dialog").open && $("order-message") ? "order-message" : undefined);
    message("", false, errorTarget);
    try { await fn(); }
    catch (e) {
      errorTarget = target || ($("order-dialog").open && $("order-message") ? "order-message" : undefined);
      if (generation === state.generation) message(e.message || "Le service est indisponible. Réessayez dans quelques instants.", true, errorTarget);
    }
    finally { b.disabled = false; }
  }
  function productImage(product, card) {
    if (typeof product.imageUrl !== "string" || !product.imageUrl.trim()) return;
    var url = api.safeURL(product.imageUrl);
    if (!url) return;
    var img = node("img", "account-card__image");
    img.src = url; img.alt = product.name || ""; img.loading = "lazy"; img.decoding = "async";
    img.width = 768; img.height = 768;
    img.addEventListener("error", function () { img.remove(); }, { once: true });
    card.append(img);
  }
  function badge(status, payment) {
    return node("span", "account-status" + (status === "CANCELLED" ? " account-status--cancelled" : payment === "paid" ? " account-status--paid" : ""), statuses[status] || status);
  }
  function switchMode(mode) {
    state.mode = mode;
    var signup = mode === "signup";
    document.querySelectorAll("[data-auth-mode]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.authMode === mode)); });
    $("auth-name-field").hidden = !signup;
    $("auth-name").required = signup;
    $("auth-password").minLength = signup ? 8 : 1;
    $("auth-password").autocomplete = signup ? "new-password" : "current-password";
    $("password-help").hidden = !signup;
    $("auth-title").textContent = signup ? "Bienvenue chez vous." : "Bon retour.";
    $("auth-submit").textContent = signup ? "Créer mon compte" : "Se connecter";
    message("");
  }
  async function sessionChanged() {
    var generation = ++state.generation;
    state.user = null;
    $("account-auth").hidden = false;
    $("account-dashboard").hidden = true;
    $("order-dialog").close(); $("address-dialog").close();
    state.orderId = null;
    state.favorites = []; state.addresses = []; state.products = []; state.addressId = null;
    $("account-greeting").textContent = ""; $("account-email").textContent = "";
    $("profile-form").reset(); $("address-form").reset();
    $("orders-list").replaceChildren(); $("favorites-list").replaceChildren(); $("addresses-list").replaceChildren();
    $("order-detail").replaceChildren(); $("auth-password").value = "";
    if (!api.isAuthenticated()) { message(serviceUnavailable ? "Votre espace client est momentanément indisponible. Vous pouvez consulter la carte ou contacter votre restaurant." : "", serviceUnavailable); return; }
    message("Chargement de votre compte…");
    try {
      var result = await api.request("/auth/me");
      if (generation !== state.generation || !api.isAuthenticated()) return;
      state.user = result.user;
      $("account-auth").hidden = true;
      $("account-dashboard").hidden = false;
      $("account-greeting").textContent = "Bonjour " + state.user.name + ".";
      $("account-email").textContent = state.user.email;
      $("profile-name").value = state.user.name || "";
      $("profile-phone").value = state.user.phone || "";
      $("account-return").hidden = new URLSearchParams(location.search).get("retour") !== "commande";
      message("");
      await selectPanel(state.panel);
      var query = new URLSearchParams(location.search);
      var orderId = query.get("order") || query.get("commande");
      if (orderId && generation === state.generation) await openOrder(orderId);
    } catch (e) { if (generation === state.generation) message(e.message || "Impossible de charger votre compte. Réessayez de vous connecter.", true); }
  }
  async function selectPanel(panel) {
    state.panel = panel;
    document.querySelectorAll("[data-panel]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.panel === panel)); });
    document.querySelectorAll(".account-panel").forEach(function (p) { p.hidden = p.id !== "panel-" + panel; });
    if (panel === "orders") await loadOrders();
    if (panel === "favorites") await loadFavorites();
    if (panel === "addresses") await loadAddresses();
  }
  async function loadOrders(quiet) {
    var container = $("orders-list"), generation = state.generation;
    if (!quiet) empty(container, "Chargement de vos commandes…");
    try {
      var response = await api.request("/orders");
      if (generation !== state.generation || !state.user) return;
      container.replaceChildren();
      if (!response.items.length) {
        var no = node("div", "account-empty");
        no.append(node("p", "", "Vous n'avez pas encore de commande."), link("Découvrir la carte", "commander.html"));
        container.append(no); return;
      }
      response.items.forEach(function (o) {
        var card = node("article", "account-card");
        card.append(node("h4", "", "Commande n° " + o.orderNumber), node("p", "", o.restaurantName + " · " + (o.mode === "DELIVERY" ? "Livraison" : "À emporter")), badge(o.status, o.paymentStatus), node("p", "", date(o.slotStart)), node("span", "account-price", money(o.totalCents)));
        var actions = node("div", "account-card__actions");
        actions.append(button("Voir la commande", async function () { await openOrder(o.id); }));
        card.append(actions); container.append(card);
      });
    } catch (e) {
      if (generation !== state.generation) return;
      if (!quiet) empty(container, "Vos commandes n'ont pas pu être chargées. Utilisez Actualiser pour réessayer.");
      throw e;
    }
  }
  async function openOrder(id) {
    var dialog = $("order-dialog"), content = $("order-detail"), generation = state.generation;
    var orderGeneration = ++state.orderGeneration;
    state.orderId = id;
    empty(content, "Chargement de la commande…");
    if (!dialog.open) dialog.showModal();
    try {
      var o = await api.request("/orders/" + encodeURIComponent(id));
      if (generation !== state.generation || orderGeneration !== state.orderGeneration || !state.user || state.orderId !== id) return;
      $("order-dialog-title").textContent = "Commande n° " + o.orderNumber;
      content.replaceChildren();
      var details = node("div", "account-detail");
      details.append(badge(o.status, o.paymentStatus), node("p", "", payments[o.paymentStatus] || o.paymentStatus), node("p", "", o.restaurant.name + " · " + (o.mode === "DELIVERY" ? "Livraison" : "À emporter")), node("p", "", date(o.slotStart)));
      if (o.deliveryAddress) details.append(node("p", "", o.deliveryAddress.street + ", " + o.deliveryAddress.postalCode + " " + o.deliveryAddress.city));
      if (o.deliveryAddress && o.deliveryAddress.instructions) details.append(node("p", "", o.deliveryAddress.instructions));
      if (o.note) details.append(node("p", "", o.note));
      content.append(details);
      o.items.forEach(function (item) {
        var row = node("div", "account-line"), label = node("div");
        label.append(node("strong", "", item.quantity + " × " + item.productName));
        if (item.choices.length) label.append(node("small", "", item.choices.map(function (c) { return c.groupName + " : " + c.choiceName; }).join(", ")));
        row.append(label, node("strong", "", money(item.lineTotalCents))); content.append(row);
      });
      if (o.deliveryFeeCents) { var fee = node("div", "account-line"); fee.append(node("span", "", "Livraison"), node("span", "", money(o.deliveryFeeCents))); content.append(fee); }
      var total = node("div", "account-line account-total"); total.append(node("span", "", "Total"), node("span", "", money(o.totalCents))); content.append(total);
      var actions = node("div", "account-actions");
      actions.append(button("Actualiser le suivi", async function () { await openOrder(id); await loadOrders(true); }));
      if (["pending", "expired"].includes(o.paymentStatus) && o.status !== "CANCELLED") {
        if (state.settings.paymentsEnabled) actions.append(button("Payer " + money(o.totalCents), async function () {
          var generation = state.generation;
          var result = await api.request("/orders/" + encodeURIComponent(id) + "/checkout?client=web", { method: "POST" });
          if (generation !== state.generation || !state.user) return;
          var checkout = api.validCheckoutURL(result.checkoutUrl);
          if (!checkout) throw new Error("Le lien de paiement reçu est invalide. Contactez votre restaurant.");
          location.assign(checkout);
        }, "btn btn--primary btn--sm"));
        else content.append(node("p", "account-small", "Le paiement en ligne est indisponible pour le moment. Contactez le restaurant pour votre commande."));
      }
      content.append(actions);
      var error = node("div", "account-message"); error.id = "order-message"; error.setAttribute("role", "status"); content.append(error);
    } catch (e) {
      if (generation !== state.generation || orderGeneration !== state.orderGeneration || !state.user || state.orderId !== id) return;
      empty(content, e.message || "Impossible de charger cette commande.");
      content.append(button("Réessayer", async function () { await openOrder(id); }));
    }
  }
  async function loadFavorites() {
    var generation = state.generation;
    empty($("favorites-list"), "Chargement de vos favoris…");
    try {
      var results = await Promise.all([api.request("/favorites"), api.request("/menu?restaurantId=forbach"), api.request("/menu?restaurantId=merlebach")]);
      if (generation !== state.generation || !state.user) return;
      state.favorites = results[0].productIds;
      state.products = results.slice(1).flatMap(function (catalogue) { return catalogue.categories.flatMap(function (c) { return c.products; }); }).filter(function (p, index, products) { return products.findIndex(function (other) { return other.id === p.id; }) === index; });
      renderFavorites();
    } catch (e) { if (generation !== state.generation || !state.user) return; empty($("favorites-list"), "Vos favoris n'ont pas pu être chargés. Sélectionnez à nouveau Mes favoris pour réessayer."); throw e; }
  }
  function renderFavorites() {
    var container = $("favorites-list"), query = $("favorite-search").value.trim().toLocaleLowerCase("fr");
    var products = state.products.filter(function (p) { return (state.browse || state.favorites.includes(p.id)) && (!query || !state.browse || (p.name + " " + p.description).toLocaleLowerCase("fr").includes(query)); });
    container.replaceChildren();
    if (!products.length) { empty(container, state.browse ? "Aucun plat ne correspond à votre recherche." : "Vos favoris vous attendent. Choisissez Ajouter des favoris pour retrouver ici vos plats préférés."); return; }
    products.forEach(function (p) {
      var card = node("article", "account-card"); productImage(p, card);
      var forbach = p.id.indexOf("forbach--") === 0;
      var fromPrice = (p.priceFormats || []).length > 1 || (p.minimumPriceCents != null && p.minimumPriceCents !== p.basePriceCents);
      card.append(node("h4", "", p.name), node("p", "account-small", forbach ? "Forbach" : "Freyming"), node("p", "", p.description), node("span", "account-price", (fromPrice ? "dès " : "") + money(p.minimumPriceCents == null ? p.basePriceCents : p.minimumPriceCents)));
      var actions = node("div", "account-card__actions"), favorite = state.favorites.includes(p.id);
      actions.append(button(favorite ? "Retirer des favoris" : "Ajouter aux favoris", async function () {
        var generation = state.generation;
        await api.request("/favorites/" + encodeURIComponent(p.id), { method: favorite ? "DELETE" : "PUT" });
        if (generation !== state.generation || !state.user) return;
        state.favorites = favorite ? state.favorites.filter(function (id) { return id !== p.id; }) : state.favorites.concat(p.id);
        renderFavorites();
        message(favorite ? "Plat retiré de vos favoris." : "Plat ajouté à vos favoris.");
      }));
      if (p.isAvailable) actions.append(link("Commander", "commander.html?secteur=" + (forbach ? "forbach" : "merlebach") + "&produit=" + encodeURIComponent(p.id)));
      else card.append(node("p", "account-small", "Indisponible pour le moment"));
      card.append(actions); container.append(card);
    });
  }
  async function loadAddresses() {
    var generation = state.generation, container = $("addresses-list");
    empty(container, "Chargement de vos adresses…");
    try {
      var result = await api.request("/addresses");
      if (generation !== state.generation || !state.user) return;
      state.addresses = result.items; container.replaceChildren();
      if (!state.addresses.length) { empty(container, "Ajoutez votre première adresse pour préparer votre prochaine livraison."); return; }
      state.addresses.forEach(function (a) {
        var card = node("article", "account-card");
        card.append(node("h4", "", a.label), node("p", "", a.street), node("p", "", a.postalCode + " " + a.city));
        if (a.instructions) card.append(node("p", "", a.instructions));
        if (a.isDefault) card.append(node("span", "account-status", "Adresse par défaut"));
        var actions = node("div", "account-card__actions");
        actions.append(button("Modifier", function () { editAddress(a); }));
        actions.append(button("Supprimer", async function () {
          if (!window.confirm("Supprimer l'adresse « " + a.label + " » ?")) return;
          var generation = state.generation;
          await api.request("/addresses/" + encodeURIComponent(a.id), { method: "DELETE" });
          if (generation !== state.generation || !state.user) return;
          await loadAddresses(); message("Adresse supprimée.");
        }, "account-delete"));
        card.append(actions); container.append(card);
      });
    } catch (e) { if (generation !== state.generation || !state.user) return; empty(container, "Vos adresses n'ont pas pu être chargées. Sélectionnez à nouveau Mes adresses pour réessayer."); throw e; }
  }
  function editAddress(a) {
    state.addressId = a ? a.id : null;
    $("address-form").reset();
    $("address-dialog-title").textContent = a ? "Modifier l'adresse" : "Ajouter une adresse";
    ["label", "street", "city", "instructions"].forEach(function (key) { $("address-" + key).value = a && a[key] || ""; });
    $("address-postal").value = a && a.postalCode || "";
    $("address-default").checked = a ? a.isDefault : !state.addresses.length;
    message("", false, "address-message");
    $("address-dialog").showModal();
  }

  document.querySelectorAll("[data-close-dialog]").forEach(function (b) { b.addEventListener("click", function () { $(b.dataset.closeDialog).close(); }); });
  $("order-dialog").addEventListener("close", function () { state.orderId = null; state.orderGeneration++; });
  if (!api || !api.config.enabled) {
    message("L'espace client est disponible avec le serveur O'Cadre. Ouvrez le site depuis son adresse locale ou votre hébergement pour vous connecter.", true);
    $("auth-submit").disabled = true; return;
  }
  document.querySelectorAll("[data-auth-mode]").forEach(function (b) { b.addEventListener("click", function () { switchMode(b.dataset.authMode); }); });
  document.querySelectorAll("[data-panel]").forEach(function (b) { b.addEventListener("click", function () { run(b, function () { return selectPanel(b.dataset.panel); }); }); });
  $("auth-form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!this.reportValidity()) return;
    run($("auth-submit"), async function () {
      var data = { email: $("auth-email").value.trim(), password: $("auth-password").value };
      if (state.mode === "signup") data.name = $("auth-name").value.trim();
      var result = await api.request(state.mode === "signup" ? "/auth/web/signup" : "/auth/web/login", { method: "POST", body: data });
      $("auth-password").value = ""; api.login(result);
    });
  });
  $("account-logout").addEventListener("click", function () {
    run(this, async function () {
      await api.logout();
      $("auth-email").value = ""; $("auth-name").value = "";
      message("Vous êtes déconnecté."); $("auth-email").focus();
    });
  });
  $("orders-refresh").addEventListener("click", function () { run(this, function () { return loadOrders(); }); });
  $("favorites-browse").addEventListener("click", function () { state.browse = !state.browse; this.setAttribute("aria-pressed", String(state.browse)); this.textContent = state.browse ? "Voir mes favoris" : "Ajouter des favoris"; $("favorite-search-field").hidden = !state.browse; renderFavorites(); });
  $("favorite-search").addEventListener("input", renderFavorites);
  $("address-new").addEventListener("click", function () { editAddress(null); });
  $("address-form").addEventListener("submit", function (e) {
    e.preventDefault(); if (!this.reportValidity()) return;
    var form = this, b = form.querySelector("[type=submit]");
    run(b, async function () {
      var generation = state.generation;
      var data = { label: $("address-label").value.trim(), street: $("address-street").value.trim(), postalCode: $("address-postal").value.trim(), city: $("address-city").value.trim(), instructions: $("address-instructions").value.trim(), isDefault: $("address-default").checked };
      await api.request("/addresses" + (state.addressId ? "/" + encodeURIComponent(state.addressId) : ""), { method: state.addressId ? "PATCH" : "POST", body: data });
      if (generation !== state.generation || !state.user) return;
      $("address-dialog").close(); await loadAddresses(); message("Adresse enregistrée.");
    }, "address-message");
  });
  $("profile-form").addEventListener("submit", function (e) {
    e.preventDefault(); if (!this.reportValidity()) return;
    run(this.querySelector("[type=submit]"), async function () {
      var generation = state.generation;
      var data = { name: $("profile-name").value.trim() }, phone = $("profile-phone").value.trim();
      if (phone) data.phone = phone;
      var result = await api.request("/profile", { method: "PATCH", body: data });
      if (generation !== state.generation || !state.user) return;
      state.user = result.user; $("account-greeting").textContent = "Bonjour " + state.user.name + ".";
      message("Profil enregistré.");
    });
  });
  window.addEventListener("ocadre:auth", sessionChanged);
  $("auth-submit").disabled = true;
  api.request("/settings").then(function (settings) {
    serviceUnavailable = false;
    state.settings = settings;
    $("account-prices").hidden = settings.tarifsValides !== false;
  }).catch(function () {
    serviceUnavailable = true;
    if (!api.isAuthenticated()) message("Votre espace client est momentanément indisponible. Vous pouvez consulter la carte ou contacter votre restaurant.", true);
  });
  api.ready.then(function () { $("auth-submit").disabled = false; sessionChanged(); });
})();
