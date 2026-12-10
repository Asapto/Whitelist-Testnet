# Audit et corrections Ô Cadre — 9 décembre 2026

Le projet local fusionné a été revu et corrigé. Le design « Le Carré » est conservé. Le contrôle porte sur le code web, l’API NestJS/PostgreSQL, les dépendances, les sessions, les commandes, Stripe et quelques parcours sensibles iOS. Les essais utilisent exclusivement des données fictives et des bases locales isolées.

## Frontend

| Problème constaté | Correction | Preuve |
|---|---|---|
| JWT de connexion web conservé dans sessionStorage | Migration vers cookie HttpOnly ; anciens JWT effacés ; CSRF en mémoire | Tests client et sessions HTTP/PostgreSQL |
| Réponses tardives pouvant réafficher des données d’un ancien compte | Révision de session, contrôles des retours et effacement des formulaires/dialogues à la déconnexion | Parcours DOM avec réponse retardée |
| Nouvelle soumission après réponse perdue susceptible de créer un doublon | UUID v4 stable, empreinte du contenu et verrou pendant l’envoi | Tests timeout/double POST ; tests PostgreSQL concurrents |
| Panier local altéré ou URL malformée pouvant fausser l’affichage ou casser le moteur | Reconstruction depuis le catalogue, bornes et validation des choix/URL | Tests DOM de données corrompues |
| Scripts et gestionnaires inline empêchant une CSP stricte | Démarrage externalisé ; script-src limité à self ; gestionnaires inline interdits | Analyse des sept pages et contrôle navigateur |
| Texte annonçant une commande immédiate alors que les commandes sont fermées | Messages cohérents avec les réglages serveur et distinction du brouillon | Test de non-régression commandes fermées |

Le client refuse les API d’une autre origine, les traversées de chemin, les redirections de requêtes et les URLs de paiement hors `https://checkout.stripe.com`. Le menu boucle correctement le focus au clavier. Les formulaires refusent les destinations externes.

## Backend

| Problème constaté | Correction | Preuve |
|---|---|---|
| Droits administrateur accordés sur la base d’une adresse d’inscription non vérifiée figurant dans ADMIN_EMAILS | Seul le rôle isAdmin en base donne accès à l’administration | Inscription réelle avec cette adresse puis accès admin refusé |
| Session web sans révocation persistante | Jeton opaque aléatoire, hash en base, expiration deux heures, révocation à la déconnexion | Rejeu du cookie après logout refusé |
| Absence de protection CSRF adaptée à la session cookie | Vérification de l’origine et du jeton CSRF en temps constant | Origine hostile, jeton absent ou incorrect refusés |
| Entrées peu bornées, mots de passe pouvant être tronqués par bcrypt | DTO stricts, types, tailles, dates/IDs/téléphones, limite 72 octets UTF-8 | Tests de validation et HTTP réel |
| Vérification des créneaux hors transaction | Réservation et insertion sous transaction/verrou PostgreSQL commun | Douze demandes pour une capacité de quatre donnent exactement quatre commandes |
| Création sans garantie de reprise | Clé unique par utilisateur et empreinte de requête | Dix reprises simultanées donnent une seule commande ; contenu différent refusé |
| Contrôles incomplets de l’état Stripe et de ses retours | Montant, devise et références vérifiés ; échec fermé ; contestation distincte d’un paiement | Tests négatifs SDK simulé et tests de transition |

Les accès aux adresses, favoris, commandes et routes administrateur sont contrôlés côté serveur. Les écritures d’adresses sont sérialisées par utilisateur et limitées à cinquante adresses. Les requêtes SQL utilisées pour les verrous restent paramétrées. Le serveur recalcule les prix et les suppléments ; le total du navigateur n’est pas une source de vérité.

Les JWT natifs restent dans le Keychain et sont vérifiés en HS256 avec émetteur, audience et expiration. Les anciennes sessions natives demandent une nouvelle connexion.

## Cybersécurité et dépendances

- Limitation des tentatives de connexion, inscriptions, lectures et écritures ; correction du contournement par casse ou slash final.
- Taille JSON limitée ; taille distincte pour les webhooks Stripe avec corps brut et signature vérifiée.
- CSP, protection contre l’intégration en iframe, nosniff, politique de référent, HSTS en production et réponses API privées sans cache.
- Erreurs internes nettoyées, Swagger désactivé en production, écoute en boucle locale par défaut et configuration explicite du proxy.
- Aperçu limité aux fichiers publics autorisés : méthodes GET/HEAD, refus des fichiers cachés et des sorties de répertoire, limites de taille et délais.
- Dépendances et lock mis à jour. L’audit initial signalait 24 alertes modérées, principalement dans les outils glob/minimatch. L’audit final signale **0 vulnérabilité connue**, dans l’arbre complet du serveur, les dépendances de production et les outils DOM, à la date du contrôle. Build, tests et couverture vérifient la compatibilité des versions retenues.

Les recommandations de session et CSRF sont alignées sur les [fiches OWASP de gestion des sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) et de [protection CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html). Les contrôles d’API s’appuient aussi sur la [fiche REST OWASP](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html).

## Vérifications réalisées

| Contrôle | Résultat |
|---|---|
| Build NestJS et génération Prisma | Réussis |
| Tests unitaires backend | 38 réussis |
| HTTP avec PostgreSQL : origine, cookies, CSRF, rôles, isolation, JWT, logout, limites | 5 réussis |
| PostgreSQL : concurrence, reprises, capacité, prix, options et adresse tierce | 6 réussis |
| Client API web | 11 réussis |
| Panier DOM | 16 réussis |
| Parcours compte DOM | 11 réussis |
| Protection HTTP de l’aperçu et scripts externalisés | 2 réussis |
| Migrations sur une seconde base neuve | 2 appliquées ; aucune différence avec le schéma |
| Navigateur réel | Compte, menu et options chargés avec CSP active ; aucune erreur JavaScript observée sur ces parcours |
| iOS | Revue statique des correctifs ciblés ; compilation non exécutée sous Windows |

## Limites et préparation de la production

Le contrôle a porté sur le projet local et les données de test. L’infrastructure de production, ses accès réseau, son TLS, ses sauvegardes et ses secrets n’ont pas été éprouvés ici. La recette Stripe avec clés de test et webhook réel reste à effectuer ; aucun paiement réel n’a été déclenché. Les formulaires contact/avis restent explicitement non connectés à un service d’envoi.

> Note du 10 décembre 2026 : le formulaire d’avis n’existe plus (page des avis retirée à la demande du propriétaire). Le formulaire de contact reste non connecté à un service d’envoi. Cette note ne rapporte aucun nouveau contrôle de sécurité.

La limitation de requêtes est en mémoire par instance : un déploiement distribué demande un mécanisme partagé. Les JWT natifs valides sept jours n’ont pas de révocation individuelle anticipée. Les clients anciens qui omettent `clientRequestId` ne bénéficient pas de la garantie de reprise ; les clients web et iOS livrés envoient la clé. Les styles inline restent autorisés pour le design et ses animations ; le JavaScript inline et eval restent interdits.

Une annulation de commande payée ne déclenche pas automatiquement un remboursement Stripe. Les tarifs, coordonnées, allergènes et informations d’éditeur/hébergement issus des archives restent à valider avant ouverture. iOS doit être compilé et testé sur Mac/Xcode.

Les migrations SQL sont livrées. Pour une base métier existante, sauvegarder, comparer et revoir la migration sur une copie avant application ; aucune base métier existante n’a été modifiée. Voir [le guide serveur](server/README.md).
