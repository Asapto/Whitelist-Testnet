# Restaurants en activité

Le restaurant s’appelle **O’Cadre Freyming** (nom imprimé sur les dépliants) et se trouve **34 rue Nationale, 57800 Betting**. Le site l’a d’abord nommé « Betting » par erreur ; le propriétaire a corrigé le nom le 10 décembre 2026. « Betting » ne désigne plus que la commune et l’adresse.

Les parcours publics proposent Forbach et Freyming. L’identifiant technique de Freyming reste `merlebach` pour préserver les liens, favoris et paniers existants. Freyming-Merlebach peut apparaître comme commune desservie et dans l’adresse légale de l’entreprise.

Les sélections et liens de l’ancien restaurant fermé reviennent au choix d’un restaurant actif avec un message. Son panier n’est pas transféré. Les restaurants désactivés sont exclus de la liste publique et de l’API menu ; les créneaux, nouvelles commandes et nouveaux paiements de commandes encore en attente y sont refusés.

La migration `20261209140000_close_restaurant` ajoute `Restaurant.isActive` et désactive la ligne du site fermé. Elle ne supprime ni restaurant ni commande. Le seed réapplique la fermeture et ne recrée pas le site. L’historique des commandes et ses instantanés de produits restent accessibles au propriétaire.

La carte Forbach reste composée de 77 produits avec identifiants `forbach--…`. Depuis le 10 décembre 2026, Freyming a sa propre carte : 74 produits `freyming--…` transcrits du dépliant Freyming (non daté, prix à confirmer), qui remplacent les 44 produits provisoires ; voir [CARTE-FREYMING.md](CARTE-FREYMING.md). L’union contient 151 produits. `menu.json` (Forbach) n’a pas été modifié.

Vérifications effectuées lors du retrait du secteur (cycle précédent, avant la carte de Freyming) : 76 tests serveur, build serveur, validation Prisma, 15 tests API/sécurité/catalogue public et 44 entrées DOM (dont la suite compte couvrant 11 parcours). Le contrôle PostgreSQL de migration et de double seed fourni dans `server/test/restaurant-lifecycle.postgres.cjs` a réussi sur une base locale isolée, ainsi que les 10 tests réels du catalogue et des commandes. Le contrat Swagger a été régénéré. L’application SwiftUI reste à compiler et tester sous macOS/Xcode.
