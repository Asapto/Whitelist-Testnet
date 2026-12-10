# Aperçu local

Double-cliquer sur `Apercu.cmd` sous Windows. Node.js doit être installé. Le lanceur attend que le serveur écoute avant d’ouvrir le navigateur.

Pour utiliser un terminal : `npm run preview`, puis ouvrir http://localhost:8080/. Cette commande n’ouvre pas le navigateur automatiquement. `node tools/launch-preview.cjs --open` ouvre aussi le navigateur.

Si une instance de ce projet fonctionne déjà, le lanceur vérifie son accueil et ses en-têtes puis la réutilise. Il ne lance pas un second serveur. Un service différent sur le même port est refusé avec un message ; aucun processus n’est arrêté. Le port peut être changé via la variable PREVIEW_PORT. Le serveur reste limité à la boucle locale.

Ce correctif traite le lancement prématuré du navigateur et les erreurs EADDRINUSE dues au double lancement. Les tests vérifient l’ouverture après disponibilité, la réutilisation, le refus d’un autre service, les réponses trop longues ou lentes et les protections du serveur. Aucun navigateur n’est réellement ouvert par ces tests.

Le navigateur intégré de ChatGPT peut rencontrer un blocage distinct de la page ou de sa connexion de contrôle. Dans ce cas, le site reste consultable à la même adresse dans un navigateur externe. Les fonctions de compte et de commande connectées demandent le serveur commun ; cet aperçu montre le frontend.
