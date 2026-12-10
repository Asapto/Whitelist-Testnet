# Aperçu local

Double-cliquer sur `Apercu.cmd` sous Windows. Node.js doit être installé. Le lanceur attend que le serveur écoute avant d’ouvrir le navigateur.

Pour utiliser un terminal : `npm run preview`, puis ouvrir http://localhost:8080/. Cette commande n’ouvre pas le navigateur automatiquement. `node tools/launch-preview.cjs --open` ouvre aussi le navigateur.

Si une instance de ce projet fonctionne déjà, le lanceur vérifie son accueil et ses en-têtes puis la réutilise. Il ne lance pas un second serveur. Un service différent sur le même port est refusé avec un message ; aucun processus n’est arrêté. Le port peut être changé via la variable PREVIEW_PORT. Le serveur reste limité à la boucle locale.

Les fonctions de compte et de commande connectées demandent le serveur commun (voir `README.md`) ; cet aperçu montre le site seul : `/api` y répond 503, et les cartes Google Maps de la page Contact demandent un accès à google.com.
