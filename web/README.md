# Site O’Cadre — design « Le Carré »

`assets/css/ocadre.css` porte le système visuel (sol brun presque noir, crème, rouge du logo ; Mona Sans et Playfair Display). Les autres feuilles s’y ajoutent : `fusion.css` (fiches de plats, bouton « Commander sur ocadre.com »), `ambiance.css` (matières, verre, bouton « Réduire les effets »), `account.css` (page Mon compte, chargée par `compte.html`) et `delivery-zones.css` (page Livraison).

Scripts : `main.js` (menu, en-tête, statut d’ouverture, formulaires), `fx.js` et `ambiance.js` (mouvement, facultatifs : sans eux la page est entière et immobile), `order.js` (carte, brouillon de commande, lecture seule sur `carte.html`), `delivery-zones.js` (repères de livraison), `api.js` et `account.js` (espace client, avec le serveur).

État au 10 décembre 2026 : la commande n’est pas ouverte sur ce site. `commander.html` prépare un brouillon que le client annonce par téléphone, et renvoie au service existant (« Commander sur ocadre.com »). Les formulaires d’avis et de devis ne sont reliés à aucun service d’envoi : tant que leur attribut `action` vaut `#`, `main.js` affiche les deux numéros à la place des champs.

Lire le [guide du projet fusionné](../README.md) pour l’aperçu et le lancement complet. Le site et l’application native utilisent l’API commune de `../server/` sous `/api`.

La configuration web est dans `assets/js/config.js`. Le catalogue de Forbach est `assets/data/menu.json` ; celui de Freyming, `assets/data/menu-autres.json`, est généré par `node tools/build-freyming-catalogue.cjs` (ne pas le modifier à la main, voir `../CARTE-FREYMING.md`). Après changement, relancer le seed du serveur. Les tarifs livrés restent indicatifs et doivent être validés par le restaurant.

Le site et l’API partagent obligatoirement la même origine. La session web utilise un cookie HttpOnly et un jeton CSRF en mémoire. Les scripts de démarrage sont externalisés pour fonctionner avec la politique CSP stricte livrée par le serveur et l’aperçu. Les styles inline restent autorisés pour les propriétés de mise en page et les animations du design.
