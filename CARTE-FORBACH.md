# Carte complète Forbach

La carte Forbach a été transcrite depuis les deux photographies fournies le 9 décembre 2026. Ses **77 articles** figurent dans `web/assets/data/menu.json`, avec leurs compositions, tailles et options. Leurs identifiants commencent par `forbach--` pour conserver des catalogues distincts.

| Famille | Articles |
| --- | ---: |
| Pizzas | 35 |
| Flamms | 8 |
| Pâtes fraîches à composer | 1 |
| Raviolis maison à composer | 1 |
| Spécialités italiennes | 2 |
| Viandes | 5 |
| Salades | 9 |
| Desserts | 4 |
| Boissons | 12 |
| **Total** | **77** |

Les formats et suppléments restent des options ; ils ne sont pas comptés comme de nouveaux articles.

## Options alignées sur Freyming (décision du propriétaire, 10 décembre 2026)

Le propriétaire a répondu le 10 décembre 2026 : « Montant identique pour les 2 restos, par taille (double pâte : 2 / 4 / 6 €). Le calzone existe en 40x60 cm qui est la dimension de la pâte avant d’être pliée pour former la calzone. Ce que Betting propose, Forbach le propose aussi, le flyer de Forbach est plus ancien. » (« Betting » désigne le restaurant de Freyming ; orthographe rectifiée, texte d’origine dans `docs/carte-2026-12/reponses-proprietaire.json`.) Interrogé ensuite sur la portée, il a choisi « Options seulement » ; sur le supplément calzone et pâte épaisse en 40x60 cm, « +2 € ». Ses réponses sont consignées dans `docs/carte-2026-12/reponses-proprietaire.json`.

**Ce qui ne change pas** : les 77 produits de Forbach, leurs noms, compositions, prix, formats et illustrations. La carte de Freyming n’est pas recopiée à Forbach.

**Ce qui change** : les options des 35 pizzas et des 8 flamms sont celles de Freyming, aux mêmes montants (29 cm / 40 cm / 40x60 cm) :

| Option | Montant | Avant (dépliant Forbach, plus ancien) |
| --- | --- | --- |
| En calzone | + 1 € / + 2 € / + 2 € | « Calzone + 1,50 € », sans taille |
| Pâte épaisse | + 1 € / + 2 € / + 2 € | non imprimée, non proposée |
| Double pâte fromage | + 2 € / + 4 € / + 6 € | « + 2 € », sans taille |
| Légumes ou fromage | + 1 € / + 2 € / + 3 € | légumes seulement ; aucun fromage en supplément |
| Viande ou poisson | + 2 € / + 4 € / + 6 € | inchangé (les noix de Saint-Jacques y étaient rangées) |
| Saumon, Saint-Jacques ou escargots | + 3 € / + 6 € / + 9 € | saumon seulement ; escargots non proposés |

Les mentions imprimées « Calzone + 1,50 € » et « supplément double pâte fromage : + 2 € » du dépliant Forbach, ainsi que sa phrase d’exclusion du calzone, ne sont donc plus appliquées. Elles restent consignées telles qu’imprimées dans le relevé (`docs/carte-2026-12/catalogue.json`).

**Qui a droit au calzone** : les produits qui portent le triangle sur le dépliant Freyming, pizza par numéro, flamm par nom.

- Quatre pizzas gagnent le calzone par rapport au dépliant Forbach : n° 14 Bolognaise, n° 21 Orientale, n° 31 Texane, n° 33 Poivre.
- Restent sans calzone : n° 16, 26, 29, 30, 32, 34, 35 et les flamms Poulet et Saint-Jacques (sans triangle à Freyming, déjà exclues à Forbach).
- La n° 27 Carbo n’existe pas sur le dépliant Freyming (le n° 27 y est « Sucuk ») : elle n’a pas de triangle et reste sans calzone, comme sur le dépliant Forbach. À confirmer par le restaurant.

**Pâte épaisse** : sur toutes les pizzas sans pâte imposée (donc pas sur les n° 34 et 35), sur aucune flamm. C’est l’hypothèse déjà faite pour Freyming, que le propriétaire n’a pas précisée. Pâte épaisse et calzone forment un seul groupe « Préparation » (un choix au plus) ; la double pâte fromage reste proposée sur pizzas et flamms sauf n° 34 et 35.

**Ingrédients en supplément** : même liste et même rangement qu’à Freyming (`docs/carte-2026-12/supplements-ingredients.json`). C’est une liste proposée par le site, aucun dépliant n’en imprime : à confirmer.

**Comment c’est écrit** : `node tools/build-forbach-options.cjs` remplace dans `menu.json` les seuls groupes d’options communs, la liste d’options et le champ `calzone_autorisee` des pizzas et flamms ; le reste du fichier reste écrit à la main. Les groupes viennent de `tools/options-communes.cjs`, qui écrit aussi ceux de Freyming. `node tools/build-forbach-options.cjs --check` signale tout écart, et `tests/restaurant-lifecycle.test.cjs` échoue si les groupes communs diffèrent entre les deux cartes.

La nouvelle carte s’applique uniquement à **Forbach, 40 rue Nationale, 57600 Forbach**, au **03 87 87 54 32**. **Freyming, 34 rue Nationale, 57800 Betting**, au **03 87 00 66 62**, a sa propre carte de **74 articles** dans `menu-autres.json` (voir [CARTE-FREYMING.md](CARTE-FREYMING.md)) et garde son identifiant technique stable `merlebach`. Le projet compte donc **151 articles**. Saint-Avold est fermé et ne constitue plus un restaurant ni un secteur de commande.

Chaque article Forbach possède son illustration : provenance et intégration dans [PHOTOS-MENU.md](PHOTOS-MENU.md). Les photographies originales de la carte sont conservées dans la livraison séparée `photos-carte-complete/sources/` ; les anciennes collections et archives ne sont pas remplacées.

Les prix transcrits restent soumis aux réglages de validation de mise en service. Cette transcription n’active ni commande ni paiement. Les rayons de livraison de **15 km** affichés sur `livraison.html` sont des **repères indicatifs à confirmer**, mesurés à vol d’oiseau ; ils ne garantissent pas la desserte d’une adresse.

La présence des ressources et leur correspondance ont été contrôlées sous Windows. La compilation native iOS nécessite un Mac avec Xcode et reste à effectuer dans cet environnement.
