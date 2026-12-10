/* Site et API sur la même origine : session HttpOnly et contrôle CSRF. */
window.OCADRE_CONFIG = Object.assign({ enabled: true, apiBase: "/api", timeoutMs: 12000 }, window.OCADRE_CONFIG || {});
