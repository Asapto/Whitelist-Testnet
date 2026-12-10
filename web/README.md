# Site Ô Cadre — design « Le Carré »

Le design, les photos cadrées et les effets reprennent la nouvelle archive fournie. `assets/css/ocadre.css` porte le système visuel brun/crème/rouge et la typographie Mona Sans/Playfair. Les ajouts fonctionnels se trouvent dans `assets/js/api.js`, `order.js`, `account.js`, `assets/css/fusion.css`, `account.css` et `compte.html`.

Lire le [guide du projet fusionné](../README.md) pour l’aperçu et le lancement complet. Le site et l’application native utilisent l’API commune de `../server/` sous `/api`.

La configuration web est dans `assets/js/config.js`. Le catalogue de Forbach est `assets/data/menu.json` ; celui de Freyming, `assets/data/menu-autres.json`, est généré par `node tools/build-freyming-catalogue.cjs` (ne pas le modifier à la main, voir `../CARTE-FREYMING.md`). Après changement, relancer le seed du serveur. Les tarifs livrés restent indicatifs et doivent être validés par le restaurant.

Le site et l’API partagent obligatoirement la même origine. La session web utilise un cookie HttpOnly et un jeton CSRF en mémoire. Les scripts de démarrage sont externalisés pour fonctionner avec la politique CSP stricte livrée par le serveur et l’aperçu. Les styles inline restent autorisés pour les propriétés de mise en page et les animations du design.
