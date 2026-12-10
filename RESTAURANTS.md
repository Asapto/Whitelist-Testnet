# Restaurants en activité

Les parcours publics proposent Forbach et Betting. L’identifiant technique de Betting reste `merlebach` pour préserver les liens, favoris et paniers existants. Freyming-Merlebach peut apparaître comme commune desservie et dans l’adresse légale de l’entreprise.

Les sélections et liens de l’ancien restaurant fermé reviennent au choix d’un restaurant actif avec un message. Son panier n’est pas transféré. Les restaurants désactivés sont exclus de la liste publique et de l’API menu ; les créneaux, nouvelles commandes et nouveaux paiements de commandes encore en attente y sont refusés.

La migration `20261209140000_close_restaurant` ajoute `Restaurant.isActive` et désactive la ligne du site fermé. Elle ne supprime ni restaurant ni commande. Le seed réapplique la fermeture et ne recrée pas le site. L’historique des commandes et ses instantanés de produits restent accessibles au propriétaire.

La carte Forbach reste composée de 77 produits avec identifiants `forbach--…`. Betting conserve ses 44 produits, compositions, prix, photos et options historiques avec leurs identifiants précédents. L’union contient 121 produits. Les données de catégories et options des deux JSON ont été comparées par SHA-256 avant et après le retrait du secteur : elles sont inchangées.

Vérifications effectuées : 76 tests serveur, build serveur, validation Prisma, 15 tests API/sécurité/catalogue public et 44 entrées DOM (dont la suite compte couvrant 11 parcours). Le contrôle PostgreSQL de migration et de double seed fourni dans `server/test/restaurant-lifecycle.postgres.cjs` a réussi sur une base locale isolée, ainsi que les 10 tests réels du catalogue et des commandes. Le contrat Swagger a été régénéré. L’application SwiftUI reste à compiler et tester sous macOS/Xcode.
