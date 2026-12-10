# O’Cadre : ce que le propriétaire doit confirmer ou décider

Document du 4 décembre 2026. Il rassemble tout ce que la refonte de la carte n’a pas pu trancher seule. Rien de ce qui suit n’a été appliqué au site en devinant : quand une réponse manque, le site montre ce qui est imprimé sur le dépliant du secteur, le dit « à confirmer », ou ne montre rien.

**Comment lire.** Partie A : les choix que le site a dû faire pour fonctionner, et qui sont visibles par les clients ; une réponse suffit pour les corriger. Partie B : les 22 questions nées de la lecture des trois dépliants (texte du catalogue, `../donnees/catalogue.json`). Partie C : les décisions de fond, sans urgence. « Betting » désigne le dépliant du restaurant de Betting, qui sert la carte « Freyming-Merlebach » du site.

**Réponses reçues.** Le 10 décembre 2026, le propriétaire a répondu aux questions A3, B6 et B7, et en partie à A4 et A5. Chaque réponse est notée sous sa question (« Réponse du 10 décembre 2026 ») ; ses mots sont consignés dans `reponses-proprietaire.json` (les citations de ce document ont l’orthographe rectifiée ; le texte d’origine est dans ce fichier). Le même jour, il a aussi répondu aux questions A6, A7, A8, A9 et A10 (ce qui répond à B15 et, en partie, à B8 et B22). Les questions restent dans ce document, répondues ou non. Depuis ce document, Saint-Avold a fermé et le site ne présente plus que Forbach et Freyming. Le même jour, il a aussi répondu aux questions A11, A12, B1 à B5 et B9 à B13 (et, par elles, à A1, A2, B17, B20 et B21) : même présentation, mêmes fichiers ; `CARTE-FORBACH.md` donne le tableau des prix modifiés. Toujours le 10 décembre 2026, réponse b20 : la Pizza Nutella est en trois tailles dans les deux restaurants (notée sous B20). Toujours le 10 décembre 2026, réponses b21 à b26 (numérotation du propriétaire) : carte bancaire acceptée en livraison (notée sous B21), « Penne Rigate » et sauce « Poulet mariné crème champignons » (notées sous B22), « pignons de pin », composition commune de la sauce Rustico et prix des pâtes à 9,80 € + la sauce (notées sous B19).

**Ce qui débloque quoi.** Tant que les prix ne sont pas confirmés, le drapeau `tarifs_valides` reste à `false` et chaque page écrit « Prix de la carte publiée par le restaurant, confirmés à la commande ». Tant que les frais de livraison ne sont pas confirmés (`livraison_validee = false`), aucun frais n’est ajouté au total : le ticket écrit « frais à confirmer avec le restaurant » et cite le barème imprimé.

---

## A. Choix faits par le site, visibles par les clients

### A1. Prix : quelle grille est en vigueur dans chaque restaurant ?
Les trois dépliants ne sont pas datés et leurs prix diffèrent. Le site affiche, pour chaque restaurant choisi, la grille de son dépliant. Si une grille est périmée, le site affiche des prix faux. **À fournir : la carte en vigueur de chaque restaurant, avec sa date.**

> **Réponse du 10 décembre 2026 (appliquée), voir B1.** « b1 les prix de freyming sont les bons », puis « Oui, plats communs ». Les prix du dépliant de Freyming sont confirmés ; chaque plat présent sur les deux cartes prend ce prix à Forbach, format par format (50 articles changent : tableau dans `CARTE-FORBACH.md`). Les plats vendus seulement à Forbach gardent le prix de leur dépliant. **Toujours ouvert** : le prix de ces plats propres à Forbach ; les formats de la Pizza Nutella (deux tailles à Forbach, trois à Freyming, laissés tels quels). *Depuis la réponse b20 du même jour, ce dernier point est tranché : trois tailles dans les deux restaurants, voir B20.*

### A2. Saint-Avold : adresse, téléphone, horaires
Les dépliants de Forbach et de Saint-Avold impriment un restaurant à Saint-Avold : « Rond point du moulin neuf », 03 87 04 49 34, « 25 places assises », ouvert du lundi au samedi midi. Le site, lui, présente Saint-Avold comme un secteur desservi par Betting et fait appeler le 03 87 00 66 62, sans adresse. **Rien n’a été changé sur le site** (consigne : les coordonnées restent telles quelles). Si le restaurant de Saint-Avold existe et prend les commandes, un client de Saint-Avold appelle aujourd’hui le mauvais numéro. À confirmer : existe-t-il, à quelle adresse exacte (numéro, code postal), quel numéro prend les commandes, quels horaires, vente à emporter ou non.

> **Réponse du 10 décembre 2026, voir B2.** « b2 saint-avold est fermé définitivement ». Le site ne propose déjà plus Saint-Avold : rien à changer.

### A3. Forbach : supplément calzone et double pâte en grand format
Le dépliant de Forbach imprime « + 1,50 € » pour le calzone et « supplément double pâte fromage : + 2 € » une seule fois, sans taille. Le site applique ce montant en 29 cm et l’affiche aussi en 40 cm et en 40x60 cm, avec la mention « à confirmer » sur la fiche et sur le ticket. À Betting et Saint-Avold le supplément est imprimé par taille (double pâte : 2 / 4 / 6 €). **Quel montant par taille à Forbach ? Le calzone existe-t-il en 40x60 cm ?** (Betting et Saint-Avold n’impriment un prix de calzone qu’en 29 et 40 cm : le site ne le propose pas en 40x60 cm sur ces deux cartes.)

> **Réponse du 10 décembre 2026 (appliquée).** « Montant identique pour les 2 restos, par taille (double pâte : 2 / 4 / 6 €). Le calzone existe en 40x60 cm qui est la dimension de la pâte avant d’être pliée pour former la calzone. » Puis, à la question du supplément calzone et pâte épaisse en 40x60 cm : « +2 € ». Le site applique donc, à Forbach comme à Freyming : calzone et pâte épaisse + 1 € / + 2 € / + 2 € (29 cm / 40 cm / 40x60 cm), double pâte fromage + 2 € / + 4 € / + 6 €. Le « + 1,50 € » et le « + 2 € » sans taille du dépliant Forbach ne sont plus appliqués.

### A4. Une seule option de pâte par pizza
Le site laisse choisir une seule option parmi classique, calzone, pâte épaisse, double pâte fromage : aucun dépliant ne donne le prix d’une combinaison. Est-ce la règle ? Et quelles pizzas peuvent être faites en pâte épaisse (Betting, Saint-Avold) ou en double pâte ? Le site suppose : toutes, sauf les n° 34 et 35 qui ont déjà leur double pâte. La pâte épaisse n’est pas imprimée à Forbach : le site ne l’y propose pas.

> **Réponse du 10 décembre 2026 (partielle, appliquée).** « Ce que Betting propose, Forbach le propose aussi, le flyer de Forbach est plus ancien. » ; portée choisie : « Options seulement ». La pâte épaisse est donc proposée à Forbach, au même montant qu’à Freyming. **Toujours ouvert** : la règle « une seule option de pâte », et la liste des pizzas qui peuvent être faites en pâte épaisse ou en double pâte (le site suppose toujours : toutes, sauf les n° 34 et 35 ; aucune flamm en pâte épaisse).

### A5. Suppléments d’ingrédients : quel ingrédient dans quelle catégorie ?
Les dépliants impriment trois tarifs (« légumes », « viande / poisson », « saumon » ; à Betting et Saint-Avold « légumes / fromage / sauce » et « saumon / Saint-Jacques / escargots ») mais pas la liste des ingrédients. Le site a rangé lui-même chaque ingrédient dans une catégorie et l’écrit (« Classement proposé par le site ; le restaurant confirme le supplément »). À confirmer : la liste des ingrédients vendus en supplément et leur catégorie ; à Forbach, où ranger un fromage, une sauce, un œuf (aucun tarif imprimé) ? Les Saint-Jacques et les escargots ne sont pas proposés en supplément sur le site, faute de savoir s’ils se vendent ainsi sur une pizza. Le site limite à 4 suppléments par pizza : limite choisie par le site, à confirmer.

> **Réponse du 10 décembre 2026 (partielle, appliquée).** Forbach reprend les options de Freyming (« Options seulement ») : ses suppléments suivent donc les trois tarifs imprimés à Freyming, fromages avec les légumes (1 / 2 / 3 €), noix de Saint-Jacques et escargots avec le saumon (3 / 6 / 9 €). **Toujours ouvert** : la liste des ingrédients vendus en supplément (`supplements-ingredients.json`, proposée par le site), le supplément « sauce », l’œuf.
>
> **Réponses du 10 décembre 2026 (consignées).** « b15 les suppléments sont les mêmes dans les deux restaurants » : c’était déjà le cas sur le site, rien ne change. « b16 le supplément sauce est à 1 € », précisé « 1 € toutes tailles » ; pour la liste des sauces : « Je donne la liste ». Le prix est consigné ; aucun supplément sauce n’est proposé en ligne tant que la liste n’est pas fournie. **Toujours ouvert** : la liste des sauces (attendue), la liste des ingrédients, l’œuf. « b17 (je dois voir avec le gérant » : porte sur les photos des dépliants, voir B17.

### A6. Pizza n° 29 « Spéciale » : quels ingrédients ?
Le dépliant dit seulement « 4 ingrédients au choix ». Le site propose les garnitures imprimées sur les autres pizzas de la carte du secteur, sans le saumon ni les sauces, au prix imprimé quel que soit le choix, et écrit « Le restaurant confirme vos quatre ingrédients au téléphone ». À confirmer : la liste admise, les ingrédients exclus ou avec supplément, le même ingrédient en double ou non.

> **Réponse du 10 décembre 2026 (appliquée).** « La pizza spéciale c’est base sauce tomate ou crème + fromage et le reste des aliments c’est au choix jusqu’à 3 et si plus c’est supplément. » Le site applique, à Forbach comme à Freyming : une base obligatoire sans supplément (« Sauce tomate » ou « Crème »), le fromage compris, jusqu’à 3 ingrédients inclus (0 à 3, rien de coché d’avance), puis les suppléments payants ordinaires des pizzas au-delà. Le « 4 ingrédients au choix » imprimé sur les dépliants n’est plus appliqué ; il reste dans le relevé comme fait imprimé. **Toujours ouvert** : moins de trois ingrédients, ou aucun, est-ce permis (le site l’accepte) ? Le saumon et les noix de Saint-Jacques peuvent-ils compter parmi les trois inclus (le site les y laisse) ? Le même ingrédient deux fois (impossible parmi les inclus) ? La liste des ingrédients proposés reste celle du site (`speciale-ingredients.json`).
>
> **Précision du 10 décembre 2026, après vérification.** Tant qu’une place reste libre parmi les trois inclus, le site, le serveur et l’application ne facturent pas en supplément un ingrédient de la liste des inclus : il est compté parmi les inclus. Le panier et le ticket écrivent « Inclus : … · Suppléments : … ». La légende de la photo dit « 3 ingrédients inclus et 1 en supplément ». **Questions ajoutées** : œuf, ananas et miel sont proposés parmi les inclus mais n’ont pas de tarif de supplément : à quel tarif en quatrième ingrédient ? Les escargots n’existent qu’en supplément payant : peuvent-ils compter parmi les trois inclus ? Une deuxième portion payante d’un ingrédient déjà inclus est acceptée même s’il reste une place : est-ce voulu ?

### A7. Étoile verte « viande halal »
Le site reprend l’étoile telle qu’imprimée, restaurant par restaurant, sous le libellé « Étoile verte de la carte : viande halal », sans nommer d’organisme (aucun n’est imprimé). Il ne la reprend pas sur la salade O’Cadre, qui la porte à Betting et Saint-Avold alors que sa composition contient du jambon de Parme. À confirmer : l’étoile de la salade O’Cadre est-elle une erreur d’impression ? La n° 33 Poivre (étoile à Betting et Saint-Avold, pas à Forbach) ? Peut-on publier cette marque en ligne, et avec quelle formule ? À Betting, la légende imprimée est « Nos plats disponibles avec ✱ Viande Halal » : le plat étoilé est-il toujours préparé avec de la viande halal, ou seulement sur demande ? D’ici la réponse, la carte de Betting du site de commande écrit « Étoile verte du dépliant : viande halal » et non « Halal ».

> **Réponse du 10 décembre 2026 (partielle, appliquée).** « Halal Forbach et Freyming. » Lecture du site : la marque est la même dans les deux restaurants. Pour un produit vendu dans les deux, si l’un des deux dépliants imprime l’étoile, les deux cartes la portent : la pizza n° 33 Poivre la gagne à Forbach, la salade Poulet mariné la gagne à Freyming. Les deux cartes écrivent le même libellé court, « Viande halal » (choix du site). Aucun organisme de certification n’est nommé. **Toujours ouvert** : la salade O’Cadre (jambon de Parme) reste sans marque dans les deux restaurants ; « toujours préparé avec de la viande halal » ou « sur demande » n’est pas précisé ; le libellé reste à valider.
>
> **Question ajoutée le 10 décembre 2026, après vérification.** « Halal Forbach et Freyming » veut-il dire « les mêmes plats marqués dans les deux restaurants » (lecture retenue : seuls les plats dont un dépliant imprime l’étoile sont marqués) ou « toute la viande est halal dans les deux restaurants », y compris les plats sans étoile ?

### A8. « Sans viande ni poisson »
La marque est calculée d’après la composition imprimée et le site précise qu’elle ne dit rien des allergènes ni de la préparation. Le site ne publie aucune information sur les allergènes. **Le restaurant doit fournir sa liste d’allergènes par plat s’il veut qu’elle figure en ligne** (obligation d’information pour la vente à distance : à vérifier avec votre conseil, le site ne tranche pas ce point de droit).

> **Réponse du 10 décembre 2026.** « Je te fournirai les allergènes ultérieurement. » Rien n’est construit d’ici là : le site ne publie toujours aucune information sur les allergènes. **En attente** : la liste par plat, à fournir par le restaurant.

### A9. Créneaux de retrait et de livraison
La page Commander ne propose pas d’heure à moins de 30 minutes, par pas de 15 minutes, sur deux jours. Ces trois valeurs viennent de la version précédente du site, pas d’un dépliant. Aucune durée n’est promise au client par écrit. À confirmer ou à corriger.

> **Réponse du 10 décembre 2026 (partielle).** « 30 min. » Le délai minimum de 30 minutes est confirmé ; c’était déjà la valeur du site, rien ne change. **Toujours ouvert** : le pas de 15 minutes et l’horizon de deux jours.

### A10. Noms écrits différemment selon le dépliant
Chaque carte affiche le nom de son dépliant : « Pizza Nutella » (Forbach) / « Pizza dessert » (Betting, Saint-Avold) ; « Arancina » / « Arancini à la viande » ; « Poulet mariné chaud » / « Poulet mariné ». Quelle orthographe retenir partout ?

> **Réponse du 10 décembre 2026 (appliquée).** « Pizza Nutella, arancini, poulet mariné. » Un seul nom dans les deux restaurants : « Pizza Nutella » (et non « Pizza dessert »), « Arancini » (et non « Arancina » ou « Arancini à la viande »), « Poulet mariné » (et non « Poulet mariné chaud »). Seuls les noms changent : compositions, prix, identifiants et photos restent ceux de chaque carte ; les noms imprimés restent dans le relevé. **Toujours ouvert** : la composition de la salade « Poulet mariné » de Forbach dit encore « poulet mariné chaud » (celle de Freyming ne dit pas « chaud ») ; elle n’est pas modifiée sans validation.

### A11. Photos
Quatre photos de pizzas (n° 11, 17, 22, 24) viennent du dépliant de Forbach, affichées à leur taille d’origine (231 à 249 px) avec « Photo de la carte du restaurant. Non contractuelle. ». Le dépliant crédite « Arobase Design, O’Cadre, 123RF » : si l’une d’elles vient d’une banque d’images, elle doit être retirée ou sa licence vérifiée. Toutes les autres images de la carte sont des images de synthèse, légendées comme telles, et ne représentent aucun plat. **De vraies photos des plats, fournies par le restaurant, amélioreraient la carte plus que tout autre changement.**

> **Réponse du 10 décembre 2026 (consignée).** « a11 les photos sont à nous ». Les photos des dépliants appartiennent au restaurant. Rien ne change sur le site, qui affiche toujours des visuels d’illustration générés. **Toujours ouvert** : la mention de crédit « 123RF » imprimée sur un dépliant ; l’usage de ces photos sur le site n’a pas été demandé.

### A12. Commande : rien n’est envoyé
Le site prépare un ticket que le client lit au téléphone ; il ne transmet rien au restaurant. Les dépliants impriment « Commandez sur notre site internet www.ocadre.com » : la commande en ligne de l’ancien site est-elle toujours en service, et faut-il y renvoyer ? Un des numéros reçoit-il les SMS (le site ne propose pas l’envoi par SMS tant que ce n’est pas confirmé) ?

---

> **Réponse du 10 décembre 2026 (appliquée).** « a12 la commande en ligne est toujours en service », puis « oui ajoute le bouton ». Tant que la commande n’est pas ouverte sur ce site, un bouton « Commander sur ocadre.com » est affiché partout où le site dit que la commande est fermée ou se fait par téléphone ; il ouvre dans un nouvel onglet la page du restaurant choisi (ocadre.com/pizzeria-forbach-ocadre/ ou ocadre.com/pizzeria-merlebach-ocadre/), ou les deux sans restaurant choisi. Le texte précise que le panier préparé ici n’y est pas transféré. Rien n’ouvre la commande ici. **Toujours ouvert** : les deux adresses sont celles que le site portait déjà, non dictées par le propriétaire (elles répondent et s’intitulent « Votre espace client ») ; les prix du service existant peuvent différer de ceux affichés ici ; la question sur les SMS est restée sans réponse.

## B. Les 22 questions nées de la lecture des dépliants

### B1. Dépliants non datés, trois grilles de prix
Aucun des trois dépliants n’est daté. Les prix diffèrent entre secteurs dès le 2e palier de pizzas (40x60 cm : 26 € Forbach, 27 € Betting, 28 € Saint-Avold), pour les flamms, les salades et plusieurs boissons. Est-ce voulu par secteur, ou s’agit-il d’éditions d’années différentes ? Quelle grille est en vigueur aujourd’hui dans chaque restaurant ?

> **Réponse du 10 décembre 2026 (appliquée).** « b1 les prix de freyming sont les bons » ; portée : « Oui, plats communs ». Voir A1. La mention « non daté, à confirmer » a disparu du site ; `tarifs_valides` reste `false` (la commande n’est pas ouverte ici).

### B2. Saint-Avold : restaurant, adresse, téléphone
Les dépliants Forbach et Saint-Avold impriment un restaurant à Saint-Avold : « Rond point du moulin neuf » (sans numéro ni code postal), 03 87 04 49 34, « 25 places assises », ouvert du lundi au samedi midi. Le site présente Saint-Avold comme secteur desservi, sans adresse, avec le 03 87 00 66 62 (numéro de Betting) et fermé le samedi midi. Le dépliant Betting, lui, range Saint-Avold dans son secteur de livraison à + 2 €. Le restaurant de Saint-Avold existe-t-il toujours ? Quel numéro et quels horaires publier ? (Non appliqué au site.)

> **Réponse du 10 décembre 2026 (consignée).** « b2 saint-avold est fermé définitivement ». Conforme au site : Saint-Avold n’y est plus un restaurant ni un secteur.

### B3. Betting : horaires de midi
Trois versions imprimées : « du lundi au vendredi midi de 11h30 à 14h00 » et « Nouveau : ouvert les midis ! » (dépliant Betting) ; « Fermé les midis » (dépliant Saint-Avold) ; « ouvert tous les jours de 17h30 à 22h00 » sans midi (dépliant Forbach). Le site reprend la version du dépliant Betting. Laquelle est en vigueur ?

> **Réponse du 10 décembre 2026 (consignée).** « b3 freyming est ouvert les midis du lundi au vendredi ». Conforme au site (Freyming fermé le samedi midi et le dimanche midi).

### B4. Adresses du site sans source sur les dépliants
Les dépliants impriment « 34 Rue Nationale BETTING » (identique au site) et « 40 Rue Nationale - FORBACH » (identique au site), sans code postal. Les mentions légales du site donnent en plus « 35 rue Nationale, 57800 Betting » (siège) et « 18 rue François, 57800 Freyming-Merlebach », absents des dépliants : à confirmer. La couverture du dépliant Betting porte « FREYMING ».

> **Réponse du 10 décembre 2026 (consignée).** « b4 le siège est au 35 rue Nationale à Betting ». Conforme aux mentions légales du site.

### B5. Pizza n° 27 : Carbo ou Sucuk
Le n° 27 est « Carbo » (base carbonara, parmesan, œuf) sur le dépliant Forbach et « Sucuk » (saucisse turque, poivrons, champignons frais, olives, étoile halal) sur les dépliants Betting et Saint-Avold, où « Carbo » devient une flamm. Est-ce bien la carte actuelle de chaque secteur ?

> **Note du 10 décembre 2026.** Question toujours ouverte. Forbach ne reprend que les options de Freyming (« Options seulement »), pas ses produits : le n° 27 reste « Carbo » à Forbach. Absente du dépliant Freyming, elle n’y a pas de triangle et reste sans calzone.

> **Réponse du 10 décembre 2026 (appliquée).** « b5 le n° 27 c'est Sucuk dans les deux restaurants ». À Forbach, la n° 27 Carbo est remplacée par la Sucuk, identique à celle de Freyming (composition, prix 10,50 / 21 / 30 €, calzone, viande halal). Elle n’avait d’abord pas de photo ; celle de la Carbo est retirée. Aucune Flamm Carbo n’est ajoutée à Forbach. **Photo de la Sucuk reçue le 10 décembre 2026** : image générée et envoyée par le propriétaire (message-c2 de `reponses-proprietaire.json`), publiée dans les deux restaurants.

### B6. Calzone : pizzas concernées et supplément
Forbach : phrase d’exclusion (n° 14, 16, 21, 26, 27, 29 à 35, flamms poulet et Saint-Jacques) et « +1,50 € » sans taille. Betting et Saint-Avold : triangle par produit, et les n° 14, 21, 31, 33 y sont marqués calzone alors qu’ils sont exclus à Forbach ; supplément « pâte épaisse / calzone » +1 € / +2 € (Betting) ou +1,50 € / +3 € (Saint-Avold) en 29 / 40 cm, rien d’imprimé en 40x60 cm. Quelle règle par secteur ? Le calzone existe-t-il en 40x60 ? À Forbach, +1,50 € vaut-il pour toutes les tailles ? La « pâte épaisse » existe-t-elle à Forbach ?

> **Réponse du 10 décembre 2026 (appliquée).** Le calzone existe en 40x60 cm (« la dimension de la pâte avant d’être pliée ») ; supplément calzone et pâte épaisse en 40x60 cm : « +2 € » ; « Montant identique pour les 2 restos, par taille » ; « Ce que Betting propose, Forbach le propose aussi, le flyer de Forbach est plus ancien », portée « Options seulement ». Forbach suit donc les triangles du dépliant Freyming : les n° 14, 21, 31 et 33 y ont maintenant le calzone ; restent sans calzone les n° 16, 26, 27 (Carbo, absente du dépliant Freyming), 29, 30, 32, 34, 35 et les flamms Poulet et Saint-Jacques. La pâte épaisse est proposée à Forbach. Saint-Avold est fermé.

### B7. Supplément double pâte fromage
« + 2 € » sans taille à Forbach ; + 2 / + 4 / + 6 € selon la taille à Betting et Saint-Avold. Quel montant par taille à Forbach ?

> **Réponse du 10 décembre 2026 (appliquée).** « Montant identique pour les 2 restos, par taille (double pâte : 2 / 4 / 6 €). »

### B8. Marques halal qui diffèrent ou se contredisent
La salade O’Cadre porte l’étoile halal à Betting et Saint-Avold alors que sa composition contient du jambon de Parme (pas d’étoile à Forbach) : erreur d’impression ? La pizza n° 33 Poivre a l’étoile à Betting et Saint-Avold, pas à Forbach. La salade Poulet mariné a l’étoile à Forbach, pas ailleurs. Aucun organisme de certification n’est imprimé. Quelles mentions halal le site peut-il afficher, produit par produit ? D’ici là : étoile reprise seulement là où elle est imprimée, et jamais sur la salade O’Cadre.

> **Réponse du 10 décembre 2026 (partielle, appliquée), voir A7.** « Halal Forbach et Freyming. » La marque est désormais commune aux deux restaurants : la n° 33 Poivre la porte aussi à Forbach, la salade Poulet mariné aussi à Freyming, sous le libellé « Viande halal ». **Toujours ouvert** : la salade O’Cadre (toujours sans marque, dans les deux restaurants), l’organisme de certification (aucun n’est nommé), la liste produit par produit, que le propriétaire n’a pas dictée ; la portée de la réponse (mêmes plats marqués dans les deux restaurants, lecture retenue, ou toute la viande halal dans les deux restaurants : voir A7).

### B9. Sicilienne : huile piquante
Forbach imprime « Anchois, oignons, olives, huile piquante » avec le pictogramme piment ; Betting et Saint-Avold « Anchois, oignons, olives » sans piment. Recette différente ou oubli ?

> **Réponse du 10 décembre 2026 (appliquée).** « b9 la sicilienne est avec huile piquante ». « huile piquante » est ajoutée à la composition de Freyming, qui porte désormais la marque « épicé » ; la carte de Forbach l’imprimait déjà et ne change pas.

### B10. Produits présents sur un dépliant et pas sur un autre
Scampi (absent à Saint-Avold), Escalope Curry (absente à Saint-Avold ; « oignons » en plus à Betting), salade Parisienne (absente à Forbach), flamm Carbo (absente à Forbach), mousse au chocolat (Forbach seulement), tiramisu Nutella en ligne séparée (Forbach, Saint-Avold), Lambrusco (Betting, Saint-Avold), Bitburger, Licorne Black, San Pellegrino et sodas 50 cl (Forbach seulement), « Gratiné (au four) + 1 € » pour les pâtes (Betting, Saint-Avold). Disponibilités réelles par secteur ?

> **Réponse du 10 décembre 2026 (appliquée, en partie par lecture).** « b10 mousse au chocolat et tiramisu dans les deux restaurants ». La Mousse au chocolat est ajoutée à Freyming au prix du dépliant Forbach (3 €) ; une seule ligne « Tiramisu » à 4 € (prix de Freyming) avec parfum au choix (nature, nutella, speculos) dans les deux cartes, à la place des deux lignes de Forbach. **Lecture du site, non confirmée mot pour mot** : le prix de la mousse à Freyming, et la fusion des deux tiramisus avec ces trois parfums. Les autres produits présents sur un seul dépliant (Flamm Carbo, salade Parisienne, Lambrusco, sodas 50 cl, San Pellegrino, Bitburger, Licorne Black) restent où ils étaient.

### B11. Escalope Parmigiana
14,90 € avec « mozzarella » dans la composition à Forbach ; 14,50 € sans mozzarella à Betting et Saint-Avold. Confirmer prix et recette.

> **Réponse du 10 décembre 2026 (appliquée).** « b11 escalope parmigiana à 14,50 € avec mozzarella ». 14,50 € dans les deux cartes (14,90 € avant à Forbach) ; « mozzarella » est ajoutée à la composition de Freyming ; la carte de Forbach l’imprimait déjà et sa composition ne change pas.

### B12. Frais et zones de livraison
Forbach et Saint-Avold : barème par montant (offerte au-dessus de 25 €, 2 € de 20 à 25 €, 3 € de 15 à 20 €, 4 € en dessous de 15 €), sans zone ni minimum, bornes 15 / 20 / 25 € non départagées. Betting : barème par secteur (+ 2 €, offert pour 25 € ; hors secteur + 4 €, offert pour 40 €) avec listes de communes. Le site contient des valeurs de travail qui ne viennent d’aucun dépliant (2,50 € de frais, 15 € de minimum, gratuité à 30 €) et des listes de communes différentes (Cocheren et Rosbruck sous Forbach sur le site, sous Betting sur le dépliant ; Macheren et Saint-Avold sous Betting sur le dépliant). Quel barème et quelles communes par secteur ? (Le site garde livraison_validee = false.)

> **Réponse du 10 décembre 2026 (appliquée, corrigée par B13).** « b12 livraison offerte dès 35€ dans les deux restaurants », remplacé le même jour par « b13 […] frais de livraison 5€ jusqu'à 25€, et dégressif jusqu'à 40€ (corrige fdp gratuit a partir de 40€) », puis « oui » à la proposition de paliers. Barème appliqué aux deux restaurants : 5 € pour moins de 25 € de commande ; 4 € de 25 à moins de 30 € ; 3 € de 30 à moins de 35 € ; 2 € de 35 à moins de 40 € ; offerte à partir de 40 €. Le palier se lit sur le montant des plats avant frais, borne basse incluse (lecture du site). Le minimum de commande de 15 € (valeur de travail) est retiré. **Toujours ouvert** : minimum de commande ? ; zones et communes livrées ; la borne exacte (25,00 € paie-t-il 4 € ou 5 € ?).
>
> **Réponse du 10 décembre 2026 (appliquée).** « b14 pas de minimum de commande » (numérotation du propriétaire). Aucun minimum de commande en livraison ; ce point n’est plus ouvert. Restent ouverts : zones et communes livrées ; la borne exacte.

### B13. Pizza n° 1 : « Pepperoni »
Le mot est imprimé nettement ; le dépliant ne dit pas s’il s’agit de saucisson piquant ou de poivrons/piments. Que mettre dans la description ?

> **Réponse du 10 décembre 2026 (appliquée).** « b13 pepperoni c'est du saucisson , frais de livraison 5€ jusqu'à 25€, et dégressif jusqu'à 40€ (corrige fdp gratuit a partir de 40€) ». La n° 1 Napolitaine écrit « Pepperoni (saucisson) » dans les deux cartes ; rien d’autre ne change sur cette pizza. Pour la livraison, voir B12.

### B14. Bases des pizzas n° 12, 25, 27, 33
Le dépliant annonce « Base sauce tomate et fromage ». Dame Blanche (crème fraîche en tête de composition), Kebab (crème fraîche), Carbo (« base carbonara ») et Poivre (« base poivrée ») : la base annoncée remplace-t-elle la sauce tomate, ou s’y ajoute-t-elle ? Le catalogue garde le texte imprimé et signale l’hypothèse retenue. Même question à Betting pour les n° 34 et 35 (« mi-crème, mi-tomate ») et pour la flamm Carbo (« base sauce carbonara » sous « Base crème fraîche »).

### B15. Pizza n° 29 Spéciale
« 4 ingrédients au choix » : quels ingrédients sont éligibles (tous ceux de la carte ? saumon, Saint-Jacques compris ?) et y a-t-il un supplément selon l’ingrédient ? Le n° 29 est exclu du calzone sur les trois dépliants.

> **Réponse du 10 décembre 2026 (appliquée), voir A6.** Base sauce tomate ou crème, fromage, jusqu’à 3 ingrédients au choix, supplément au-delà. **Toujours ouvert** : le saumon et les noix de Saint-Jacques parmi les trois inclus (le site les y laisse, sans supplément), moins de trois ingrédients, le même ingrédient deux fois. Le n° 29 reste exclu du calzone. Ajouté après vérification (voir A6) : œuf, ananas et miel sans tarif de supplément ; escargots seulement en supplément payant ; aucun supplément facturé pour un ingrédient de la liste tant qu’une place incluse est libre.

### B16. Dimensions réelles
Les dépliants impriment « 29 cm », « 40 cm » et « 40x60 cm » sans le mot « carré ». L’audit suppose 29 x 29 cm et 40 x 40 cm. À confirmer, ainsi que le nombre de parts ou de personnes par taille (non imprimé pour les pizzas ; imprimé seulement pour la pizza dessert).

### B17. Photos des dépliants
Mention imprimée : « Photographies non contractuelles. Crédits photos : Arobase Design, O’Cadre, 123RF. » 123RF est une banque d’images. Quelles photos sont celles des plats de la maison (les pizzas et flamms légendées par numéro ou par nom le semblent), lesquelles viennent de la banque d’images ? Sans réponse, un recadrage ne peut pas être présenté comme la photo du plat servi.

> **Réponse du 10 décembre 2026, voir A11.** « a11 les photos sont à nous ». **Toujours ouvert** : la mention « 123RF ».
>
> **10 décembre 2026, en attente.** « b17 (je dois voir avec le gérant », précisé ensuite : « b17 c'est les photos des dépliants ». Le propriétaire voit avec le gérant ; rien n’est conclu d’ici là.

### B18. Flamm Forestière 40x60 à Forbach
24 € imprimé, soit le même prix que la Gratinée (24 €) alors que la Forestière est plus chère dans les deux autres tailles. Lu identique par les deux lecteurs et relu sur le scan : coquille du dépliant ou prix réel ?

> **Réponse du 10 décembre 2026 (déjà appliquée).** « b18 la flamm forestière 40x60 est à 27,50 € ». C’est le prix imprimé à Freyming, que Forbach affiche depuis la réponse B1 ; le 24 € du dépliant de Forbach n’est plus appliqué. Rien ne change sur le site.

### B19. Sauces Rustico et Scampi
« pignons de pain » est imprimé (Forbach, Saint-Avold) : probablement « pignons de pin ». À Betting, la composition de Rustico est plus courte (« pesto tomate séchée, jambon de Parme ») et un seul « + 5 € » est imprimé entre les lignes Rustico et Scampi : vaut-il pour les deux ? Les neuf autres sauces n’ont aucune composition imprimée. Prix des pâtes : « PÂTES 9,80 € + 1 SAUCE (+ 1 € à + 5 €) + 1 FROMAGE » est lu comme 9,80 € plus le montant de la sauce, premier fromage sans supplément (donc 10,80 € au minimum) : est-ce bien ainsi que le restaurant facture ?

> **Réponse du 10 décembre 2026 (partielle, déjà appliquée).** « b19 le + 5 € vaut pour rustico et scampi ». Les deux cartes appliquaient déjà + 5 € aux deux sauces ; rien ne change. **Toujours ouvert** : « pignons de pain » ou « pignons de pin », la composition de Rustico (plus courte à Freyming), et la lecture du prix des pâtes (9,80 € plus la sauce, donc 10,80 € au minimum).

> **Réponses du 10 décembre 2026 (appliquées, en partie par lecture).** « b24 pignons de pin », « b25 la rustico a la même composition dans les deux restaurants », « b26 le prix des pâtes est 9,80 € + la sauce » (numérotation du propriétaire ; les trois répondent à cette question B19). Ces réponses remplacent le « Toujours ouvert » de la note précédente. La sauce Rustico a la même composition dans les deux cartes : « Pesto tomate séchée, tomate cerise, copeaux parmesan, jambon de Parme, pignons de pin ». Lecture du site : le propriétaire n’a pas dit lequel des deux textes imprimés vaut ; le plus complet (dépliant de Forbach) est repris avec l’orthographe corrigée, celui de Freyming en étant un sous-ensemble. « pignons de pain » n’est plus affiché ; le relevé garde le texte imprimé. Prix des pâtes : 9,80 € plus le supplément de la sauce, confirmé ; aucun prix ne change. **Toujours ouvert** : laquelle des deux compositions de Rustico vaut (à confirmer) ; le premier fromage compté sans supplément, dont la réponse ne parle pas ; les raviolis (10,80 € + la sauce), non mentionnés ; les neuf autres sauces n’ont aucune composition imprimée.
>
> **Réponse du 10 décembre 2026 (déjà appliquée).** « b27 le premier fromage est compris dans le prix ». Le site le comptait déjà sans supplément ; rien ne change. **Toujours ouvert** : les raviolis (10,80 € + la sauce), le « Gratiné (au four) » à + 1 € imprimé à Freyming, la composition de Rustico retenue.
>
> **Réponses du 10 décembre 2026 (déjà appliquées).** « b28 les raviolis c'est 10,80 € + la sauce  et non mi bad le premier fromage n'est pas compris », puis, à la question du prix de ce premier fromage : « my bad lepremier gratuit ». Raviolis à 10,80 € + la sauce : confirmé. Premier fromage : gratuit, comme en b27. Rien ne change sur le site. **Toujours ouvert** : le « Gratiné (au four) » à + 1 € imprimé à Freyming, la composition de Rustico retenue.

### B20. Desserts
Tiramisu à 4,50 € (Forbach, Saint-Avold) ou 4 € « au choix : nature / nutella / speculos » (Betting). « Pizza Nutella » Normale (4 personnes) 11 € / Maxi (8 personnes) 20 € à Forbach ; « Pizza dessert » 2-4 pers. 11 €, 4-8 pers. 20 €, 8-12 pers. 30 € à Betting et Saint-Avold, avec une composition différente. Quelle version par secteur ?

> **Réponse du 10 décembre 2026 (appliquée, en partie par lecture), voir B10.** Mousse au chocolat et Tiramisu dans les deux restaurants ; la Pizza Nutella garde ses formats propres à chaque carte.

> **Réponse du 10 décembre 2026 (appliquée, en partie par lecture).** « b20 la pizza nutella est en 3 tailles dans les deux restaurants ». Cette réponse remplace la fin de la note précédente : la Pizza Nutella de Forbach passe de deux à trois tailles. Lecture du site : la troisième taille n’est imprimée qu’à Freyming, sous l’intitulé « 8-12 personnes » ; Forbach reprend donc ensemble les trois intitulés et les trois prix du dépliant de Freyming (2-4 personnes 11 €, 4-8 personnes 20 €, 8-12 personnes 30 €), à la place de « Normale · 4 personnes » et « Maxi · 8 personnes ». Les deux premières tailles gardent leur prix. Rien d’autre ne change à Forbach (nom, composition, un à trois fruits parmi banane, poire et ananas, photo), et rien ne change à Freyming. **Toujours ouvert** : la composition et le choix des fruits diffèrent entre les deux restaurants (Forbach : crème dessert, un à trois fruits parmi trois ; Freyming : nappage chocolat, un fruit parmi cinq) ; les intitulés en nombre de personnes affichés à Forbach sont ceux du dépliant de Freyming (le dépliant de Forbach imprimait 4 et 8 personnes).

> **Question née du visuel reçu le 10 décembre 2026 (rien n’a été modifié).** L’image carrée de Pizza Nutella envoyée par le propriétaire (message-c2) sert aux deux restaurants. Elle montre Nutella, crème dessert et banane, ce que dit la carte de Forbach. La carte de Freyming imprime « Nappage : chocolat » et ne mentionne pas de crème dessert : la Pizza Nutella de Freyming porte-t-elle aussi de la crème dessert, ou faut-il un autre visuel pour Freyming ? En attendant, l’image reste légendée « visuel d’illustration » et la composition de Freyming reste celle de son dépliant.

### B21. Mentions de commande et de paiement
Les dépliants impriment « Commandez sur notre site internet www.ocadre.com » et, à Forbach et Saint-Avold, « Carte bancaire acceptée en livraison » (absent à Betting). Toujours d’actualité, et vrai aussi à Betting ?

> **Réponse du 10 décembre 2026 (partielle), voir A12.** La commande en ligne d’ocadre.com est toujours en service ; un bouton y renvoie. Les mentions de paiement des dépliants n’ont pas été abordées.

> **Réponse du 10 décembre 2026 (appliquée).** « b21 la carte bancaire est acceptée en livraison dans les deux restaurants ». La page Livraison l’écrit : « Carte bancaire acceptée en livraison, à Forbach comme à Freyming. » Le formulaire de commande proposait déjà « Carte bancaire » comme moyen prévu ; aucun paiement en ligne n’est ouvert sur ce site. **Toujours ouvert** : le formulaire propose aussi « Espèces » et « Tickets restaurant », dont la réponse ne parle pas (non modifié) ; le Chèque-Vacances imprimé sur les dépliants n’est pas proposé.

### B22. Orthographes qui varient
« Arancina à la viande » (Forbach) / « Arancini à la viande » (Betting, Saint-Avold) ; « Poulet mariné chaud » (Forbach) / « Poulet mariné » ; « Penne » / « Penne Rigate » (Betting) ; « Crème champignons - poulet mariné » / « Poulet mariné crème champignons » (Betting). Quelle forme retenir ?

> **Réponse du 10 décembre 2026 (partielle, appliquée), voir A10.** « Arancini » et « Poulet mariné » (la salade) sont retenus dans les deux restaurants. **Toujours ouvert** : « Penne » / « Penne Rigate » et le nom de la sauce au poulet mariné, que la réponse ne mentionne pas ; chaque carte garde l’intitulé de son dépliant. La composition de la salade Poulet mariné de Forbach dit encore « poulet mariné chaud » (voir A10).

> **Réponses du 10 décembre 2026 (appliquées).** « b22 penne rigate dans les deux restaurants » et « b23 la sauce s'appelle poulet mariné crème champignons » (numérotation du propriétaire ; les deux répondent à cette question B22). Ces réponses remplacent le « Toujours ouvert » de la note précédente : les deux cartes écrivent « Penne Rigate » et « Poulet mariné crème champignons », intitulés du dépliant de Freyming. Les identifiants techniques des choix ne changent pas. La question B22 est entièrement tranchée ; reste, hors de cette question, la composition de la salade Poulet mariné de Forbach, qui dit encore « poulet mariné chaud » (voir A10).

---

## C. Décisions de fond (aucune n’est engagée)

1. **Mesurer avant de retirer.** Aucune recette n’a été retirée ni masquée. `MENU_ENGINEERING.md` décrit ce qu’il faudrait relever en caisse pendant 8 à 12 semaines (ventes par produit, par taille, par restaurant ; coût matière) pour décider sur preuves. Le restaurant veut-il faire ce relevé ?
2. **Idées de produits nouveaux** (pizza deux saveurs, quatre quarts, pizza du mois, formats à partager, formules) : décrites dans `CONCEPTS.md` avec leurs contraintes de cuisine. Aucune n’existe sur un dépliant, aucune n’est affichée. Lesquelles intéressent la maison ?
3. **Une recette « à l’affiche ».** L’emplacement existe et reste éteint. Seul le propriétaire peut y nommer une recette et dire pourquoi.
4. **Les noms des collections** (Les Signatures, Les Classiques, Les Gourmandes, Les Intenses, Mer & Jardin, L’Atelier italien) et des cinq envies de l’entrée sont des propositions éditoriales du site, pas des intitulés des dépliants. À valider ou à renommer.
5. **Dimensions.** Le site écrit « 29 cm », « 40 cm », « 40x60 cm » comme les dépliants et ne donne ni nombre de parts ni nombre de personnes pour les pizzas (non imprimé). La page d’accueil compare la surface d’un carré à celle d’un rond : le carré fait-il bien 29 x 29 cm et 40 x 40 cm ?

---

## D. Hors carte : avis, formulaires, mentions légales (ajout du 10 décembre 2026)

Ces points ne viennent pas des dépliants. Ils ont été posés au propriétaire après la passe de finition du site ; ses mots sont dans `reponses-proprietaire.json` (messages `message-c1`, `message-c3`, `choix-avis`).

### D1. Avis clients
Le site affichait « 4,8 / 5 » sur 42 avis et une sélection de témoignages, repris de l’ancien site (pas de Google).

> **Réponses du 10 décembre 2026 (appliquées).** « 1 avis google a update », puis « retire l'avis google » ; à la question de ce qu’il fallait retirer (le site n’affichait aucun chiffre Google), il a choisi « Retirer tous les avis ». La page Avis, la note et les témoignages de l’accueil, les liens du menu et du pied de page sont retirés. **Toujours ouvert** : les avis pourront revenir quand il aura des chiffres à jour (note Google et nombre d’avis de chaque restaurant, datés).

### D2. Formulaires
> **Réponses du 10 décembre 2026 (en attente).** « 3 a voir avec le gérant », puis « formulaires a la fin ». Le formulaire de demande de devis reste remplacé par les deux numéros de téléphone ; le formulaire d’avis a disparu avec la page Avis. **À fournir à la fin** : l’adresse ou le service qui recevra les demandes de devis.

### D3. Mentions légales
> **Réponses du 10 décembre 2026 (en attente).** « 4 a la fin », puis « mention legale a la fin ». **À fournir à la fin** : hébergeur, e-mail de contact, responsable des données.

### D4. Questions de carte encore ouvertes
> **10 décembre 2026, en attente.** « idem questions de carte je dois voir avec le gerant ». Les questions des parties A, B et C marquées « Toujours ouvert » attendent ce que dira le gérant ; rien n’est modifié sur les cartes d’ici là.
