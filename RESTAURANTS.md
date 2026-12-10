# Restaurants en activité

Le restaurant s’appelle **O’Cadre Freyming** (nom imprimé sur les dépliants) et se trouve **34 rue Nationale, 57800 Betting**. Le site l’a d’abord nommé « Betting » par erreur ; le propriétaire a corrigé le nom le 10 décembre 2026. « Betting » ne désigne plus que la commune et l’adresse.

Les parcours publics proposent Forbach et Freyming. L’identifiant technique de Freyming reste `merlebach` pour préserver les liens, favoris et paniers existants. Freyming-Merlebach peut apparaître comme commune desservie et dans l’adresse légale de l’entreprise.

Les sélections et liens de l’ancien restaurant fermé reviennent au choix d’un restaurant actif avec un message. Son panier n’est pas transféré. Les restaurants désactivés sont exclus de la liste publique et de l’API menu ; les créneaux, nouvelles commandes et nouveaux paiements de commandes encore en attente y sont refusés.

La migration `20261209140000_close_restaurant` ajoute `Restaurant.isActive` et désactive la ligne du site fermé. Elle ne supprime ni restaurant ni commande. Le seed réapplique la fermeture et ne recrée pas le site. L’historique des commandes et ses instantanés de produits restent accessibles au propriétaire.

La carte Forbach compte 76 produits avec identifiants `forbach--…`. Depuis le 10 décembre 2026, Freyming a sa propre carte : 75 produits `freyming--…` transcrits du dépliant Freyming, qui remplacent les 44 produits provisoires ; voir [CARTE-FREYMING.md](CARTE-FREYMING.md). L’union contient 151 produits.

Réponses du propriétaire du 10 décembre 2026 aux questions A11, A12, B1 à B5 et B9 à B13 (mots reçus dans `docs/carte-2026-12/reponses-proprietaire.json`, détail dans [CARTE-FORBACH.md](CARTE-FORBACH.md)) : les prix de Freyming sont confirmés et s’appliquent aux plats communs des deux cartes (les plats vendus seulement à Forbach gardent leur prix) ; le n° 27 est la Sucuk dans les deux restaurants (d’abord sans photo ; visuel fourni par le propriétaire le même jour, message-c2), la Carbo n’est plus vendue à Forbach ; une seule ligne « Tiramisu » à 4 € et la Mousse au chocolat dans les deux cartes ; Escalope parmigiana à 14,50 € avec mozzarella ; Sicilienne avec huile piquante ; « Pepperoni (saucisson) » sur la Napolitaine. Saint-Avold est fermé définitivement (B2), Freyming est ouvert le midi du lundi au vendredi (B3) et le siège est au 35 rue Nationale à Betting (B4) : le site le disait déjà.

Livraison, mêmes règles pour les deux restaurants : 5 € pour moins de 25 € de commande, 4 € de 25 à moins de 30 €, 3 € de 30 à moins de 35 €, 2 € de 35 à moins de 40 €, offerte à partir de 40 € ; palier lu sur le montant des plats avant frais, bornes basses incluses ; aucun minimum de commande (réponse b14 du propriétaire, 10 décembre 2026). Le serveur enregistre ce barème par restaurant (`deliveryFeeTiers`, migration `20261210120000_delivery_fee_tiers`). Les communes livrées ne sont pas confirmées.

Tant que la commande n’est pas ouverte sur ce site, un bouton « Commander sur ocadre.com » renvoie au service de commande existant de chaque restaurant (`secteurs[].espace_client`) ; le panier préparé ici n’y est pas transféré.

Vérifications effectuées lors du retrait du secteur (cycle précédent, avant la carte de Freyming) : 76 tests serveur, build serveur, validation Prisma, 15 tests API/sécurité/catalogue public et 44 entrées DOM (dont la suite compte couvrant 11 parcours). Le contrôle PostgreSQL de migration et de double seed fourni dans `server/test/restaurant-lifecycle.postgres.cjs` a réussi sur une base locale isolée, ainsi que les 10 tests réels du catalogue et des commandes. Le contrat Swagger a été régénéré. L’application SwiftUI reste à compiler et tester sous macOS/Xcode.
