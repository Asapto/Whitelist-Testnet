/* Session web : cookie HttpOnly géré par le serveur, CSRF uniquement en mémoire. */
(function () {
  "use strict";
  var config = Object.assign({ enabled: true, apiBase: "/api", timeoutMs: 12000 }, window.OCADRE_CONFIG || {});
  config.enabled = config.enabled && location.protocol !== "file:";
  var origin = new URL(location.href).origin, base;
  try {
    base = new URL(String(config.apiBase).replace(/\/$/, ""), location.href);
    if (base.origin !== origin || !/^https?:$/.test(base.protocol) || base.username || base.password || base.search || base.hash) throw new Error("Origine API invalide");
  } catch (_) { config.enabled = false; }
  config.apiBase = base ? base.pathname.replace(/\/$/, "") : "/api";
  config.timeoutMs = Math.max(1000, Math.min(30000, Number(config.timeoutMs) || 12000));
  var memory = null, csrfToken = "", revision = 0, restoring = null, channel = null;
  /* Migration : effacer les anciens JWT stockés par les versions précédentes. */
  try { sessionStorage.removeItem("ocadre-session"); localStorage.removeItem("ocadre-session"); } catch (_) { /* stockage privé */ }
  function getSession() { return memory ? { user: Object.assign({}, memory.user) } : null; }
  function update(value, announce) {
    revision++;
    memory = value;
    csrfToken = value ? value.csrfToken : "";
    if (!value) { try { sessionStorage.removeItem("ocadre-last-order"); sessionStorage.removeItem("ocadre-order-request"); } catch (_) { /* privé */ } }
    window.dispatchEvent(new CustomEvent("ocadre:auth"));
    if (announce && channel) channel.postMessage("changed");
  }
  function endpoint(path) {
    if (typeof path !== "string" || path.charAt(0) !== "/" || path.indexOf("//") === 0 || /[\\#]/.test(path)) throw new Error("Chemin API invalide.");
    var parts = path.split("?")[0].split("/");
    for (var i = 0; i < parts.length; i++) {
      var decoded;
      try { decoded = decodeURIComponent(parts[i]); } catch (_) { throw new Error("Chemin API invalide."); }
      if (decoded === "." || decoded === ".." || /[\\/]/.test(decoded)) throw new Error("Chemin API invalide.");
    }
    var result = new URL(config.apiBase + path, location.href);
    if (result.origin !== origin || result.pathname.indexOf(config.apiBase + "/") !== 0) throw new Error("Chemin API invalide.");
    return result.pathname + result.search;
  }
  async function request(path, options) {
    if (!config.enabled) throw new Error("Ouvrez le site avec son serveur pour accéder à votre compte.");
    var url = endpoint(path), opts = options || {}, version = revision;
    var method = String(opts.method || "GET").toUpperCase();
    if (["GET", "POST", "PUT", "PATCH", "DELETE"].indexOf(method) < 0) throw new Error("Méthode API invalide.");
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, config.timeoutMs);
    var headers = { Accept: "application/json", "X-Ocadre-Web": "1" };
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    if (csrfToken && method !== "GET") headers["X-CSRF-Token"] = csrfToken;
    try {
      var res = await fetch(url, { method: method, headers: headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body), signal: controller.signal, credentials: "same-origin", mode: "same-origin", redirect: "error", cache: "no-store" });
      var data = await res.json().catch(function () { return null; });
      if (!res.ok) {
        if (res.status === 401 && memory && version === revision && !/^\/auth\/web\/(login|signup)$/.test(path)) update(null);
        var message = data && data.message;
        var error = new Error(Array.isArray(message) ? message.join(" ") : message || "Le service ne répond pas. Réessayez dans un instant.");
        error.status = res.status;
        throw error;
      }
      if (data === null) throw new Error("Réponse du service illisible.");
      return data;
    } catch (error) {
      if (error.name === "AbortError" || error instanceof TypeError) {
        var unavailable = new Error("Le service est momentanément indisponible. Réessayez dans un instant.");
        unavailable.uncertain = method !== "GET";
        throw unavailable;
      }
      throw error;
    } finally { clearTimeout(timer); }
  }
  function acceptSession(result, announce) {
    if (!result || !result.user || typeof result.user.id !== "string" || typeof result.csrfToken !== "string" || result.csrfToken.length < 16) throw new Error("Connexion invalide.");
    update({ user: Object.assign({}, result.user), csrfToken: result.csrfToken }, announce);
  }
  function restore() {
    if (!config.enabled) return Promise.resolve(null);
    if (restoring) return restoring;
    var version = revision;
    restoring = request("/auth/web/session").then(function (result) {
      if (version === revision) acceptSession(result, false);
      return getSession();
    }).catch(function (error) {
      if (version === revision && error.status === 401 && memory) update(null);
      return null;
    }).finally(function () { restoring = null; });
    return restoring;
  }
  function safeURL(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    try { var u = new URL(value, location.href); return /^https?:$/.test(u.protocol) && u.origin === origin && !u.username && !u.password ? u.href : null; } catch (_) { return null; }
  }
  function validCheckoutURL(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    try { var u = new URL(value); return u.protocol === "https:" && u.hostname === "checkout.stripe.com" && !u.username && !u.password && !u.port ? u.href : null; } catch (_) { return null; }
  }
  if (typeof BroadcastChannel === "function") {
    channel = new BroadcastChannel("ocadre-auth");
    channel.onmessage = function () { update(null); restore(); };
  }
  window.addEventListener("pageshow", function (e) { if (e.persisted) { update(null); restore(); } });
  window.OcadreAPI = { config: config, request: request, getSession: getSession,
    isAuthenticated: function () { return !!memory; },
    login: function (result) { acceptSession(result, true); }, restoreSession: restore,
    logout: async function () { await request("/auth/web/logout", { method: "POST" }); update(null, true); },
    safeURL: safeURL, validCheckoutURL: validCheckoutURL };
  window.OcadreAPI.ready = restore();
})();
