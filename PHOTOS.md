# Photos individuelles des plats

Le projet contient désormais **121 visuels d’illustration** : **77 articles de la nouvelle carte Forbach** et les **44 articles Betting conservés**. Les JPEG de 768 × 768 pixels sont intégrés à la carte web, à la commande et aux ressources natives iOS. Saint-Avold est fermé.

La carte et la commande affichent ces photos dans des fiches adaptatives avec chargement différé et textes alternatifs. Les URL renvoyées par l’API sont conservées si elles sont du même site ; une URL externe est écartée au profit du fichier local. Les favoris reprennent également les photos.

Le seed serveur utilise la photo du produit, puis celle de la catégorie en repli. Pour une base déjà initialisée, relancer le seed selon `server/README.md` pour synchroniser les URL. Aucun seed n’a été exécuté sur une base réelle dans cette livraison.

L’application embarque 121 catalogues `Dish_*`, sélectionnés par identifiant de produit avant le repli de catégorie ; les photos restent donc disponibles hors ligne, même avec une ancienne URL de catégorie côté API. Les fiches et le panier utilisent cette correspondance.

La nouvelle série Forbach compte 69 images nouvelles ou corrigées et 8 images compatibles réutilisées. Les pizzas salées et les flamms représentées sont carrées ; la pizza au Nutella reste ronde, conformément à la vraie carte fournie. Les compositions au choix montrent une présentation possible.

La galerie Forbach, ses 77 originaux PNG de 1254 × 1254 pixels, ses 77 aperçus JPEG, ses prompts et les deux JPG sources de la carte sont livrés séparément dans `photos-carte-complete/` et dans l’archive `ocadre-forbach-carte-complete-photos.zip`. Ce sont des images générées à titre d’illustration. Les anciennes collections et archives sont préservées.

Les formats, la provenance, les chemins d’intégration et les contrôles sont détaillés dans [PHOTOS-MENU.md](PHOTOS-MENU.md). La répartition des 77 articles Forbach figure dans [CARTE-FORBACH.md](CARTE-FORBACH.md).

Les 121 copies JPEG web/iOS ont été comparées par SHA-256 et correspondent. Ce contrôle de ressources a été effectué sous Windows ; la compilation et le rendu natif iOS restent à vérifier sur Mac avec Xcode.
