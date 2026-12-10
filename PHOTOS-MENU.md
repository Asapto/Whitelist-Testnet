# Illustrations des catalogues Forbach et Freyming

Le projet utilise **151 photos de produits**, une par article : **76 pour la carte Forbach** et **75 pour la carte Freyming** (72 copies identiques du visuel Forbach du plat de même nom — huit compositions diffèrent un peu à Freyming : voir `CARTE-FREYMING.md`, section « Visuels » — et 3 visuels propres à Freyming). Jusqu’au 10 décembre 2026, cinq plats n’avaient pas de photo (à fournir) : la Sucuk n° 27 dans les deux restaurants et trois plats propres à Freyming ; le propriétaire a envoyé ce jour-là les images, avec une Pizza Nutella carrée qui remplace l’ancien visuel rond (`reponses-proprietaire.json`, message-c2, un fichier sans texte). D’après son message précédent (« donne moi le prompt pour chatgpt je vais les générer »), il les a générées dans ChatGPT à partir de `docs/carte-2026-12/PROMPTS-PHOTOS.md` : c’est une lecture, l’envoi ne le dit pas. Les fichiers reçus mesurent 1254 × 1254 pixels ; les fichiers publiés sont ces images réduites à 768 × 768 pixels et réenregistrées en JPEG, sans recadrage, et leur empreinte SHA-256 est consignée dans le fichier de réponses (`visuels_recus.empreintes_sha256`), que les deux outils `--check` et les tests comparent aux fichiers du site. Les images sont présentes dans le site, ses catalogues et les ressources natives iOS.

La série Forbach d’origine (77 images) couvrait 35 pizzas, 8 flamms, 1 article de pâtes à composer, 1 article de raviolis à composer, 2 spécialités, 5 viandes, 9 salades, 4 desserts et 12 boissons. Elle comprend **69 illustrations nouvelles ou corrigées et 8 illustrations compatibles réutilisées** de la collection précédente. Les huit réemplois sont identiques aux originaux précédents par empreinte SHA-256. Depuis les réponses du propriétaire du 10 décembre 2026, deux de ces images ne sont plus sur le site ni dans l’application : celle de la Carbo (le n° 27 est la Sucuk, qui a reçu son propre visuel le même jour) et celle du Tiramisu Nutella (une seule ligne « Tiramisu »). Elles restent dans la livraison photographique séparée.

## Formats et fichiers

- Forbach : 76 JPEG de 768 × 768 pixels dans `web/assets/img/plats/forbach/`, associés aux produits `forbach--…` de `web/assets/data/menu.json`.
- Freyming : 75 JPEG de 768 × 768 pixels dans `web/assets/img/plats/freyming/`, associés aux produits `freyming--…` de `web/assets/data/menu-autres.json` : 72 copiés du dossier Forbach par `tools/build-freyming-catalogue.cjs` et 3 propres à Freyming (flamm Carbo, salade Parisienne, Lambrusco), que l’outil vérifie sans les copier. Les 44 JPEG du catalogue provisoire ont été retirés de `web/assets/img/plats/`.
- iOS : 151 catalogues `Dish_*.imageset`, chacun avec une photo JPEG. La comparaison des **151 copies web/iOS** est conforme.
- Livraison photographique séparée `photos-carte-complete/` : galerie, 77 originaux PNG de 1254 × 1254 pixels, 77 aperçus JPEG, 77 fiches de prompt, plan de correspondance et deux photographies JPG sources de la carte Forbach.

Les photographies de la carte fournies par l’utilisateur, les anciennes séries et les archives précédentes restent conservées. La nouvelle collection photographique est également livrée dans `ocadre-forbach-carte-complete-photos.zip`, sans archive imbriquée.

## Représentation des plats

Ces images générées par IA servent d’**illustrations**. Elles ne constituent pas des photographies documentaires de portions réellement servies. Les pizzas salées et les flamms représentées restent carrées ; la pizza au Nutella de la série d’origine était ronde, d’après la lecture faite alors de la carte ; **le propriétaire a répondu le 10 décembre 2026 qu’elle est carrée** et l’image publiée depuis, fournie par lui, montre une pizza carrée. Le format carré du fichier ne détermine pas la forme du plat.

Les pâtes, raviolis, garnitures au choix et boissons montrent un exemple de présentation. Le produit commandé dépend des choix disponibles et de la confirmation du restaurant. La série ne remplace ni les ingrédients écrits, ni les informations sur les options.

## Périmètre et vérification

Forbach et Freyming sont les deux restaurants actifs ; Saint-Avold est fermé. La carte Freyming de 75 produits est documentée dans [CARTE-FREYMING.md](CARTE-FREYMING.md), avec la liste des visuels fournis par le propriétaire (plus aucun plat sans photo). Le détail de la carte Forbach est documenté dans [CARTE-FORBACH.md](CARTE-FORBACH.md).

Contrôles effectués pour la livraison photographique : comptage des 77 articles et des neuf catégories ; présence de 77 PNG, 77 JPEG et 77 prompts ; dimensions des 77 PNG vérifiées ; contrôle SHA-256 des 8 réemplois et, à l’époque, des 121 correspondances web/iOS (151 aujourd’hui). Ces vérifications de fichiers ne constituent pas une compilation native. **La compilation et les essais iOS restent à effectuer sur Mac avec Xcode.**
