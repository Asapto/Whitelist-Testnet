# O’Cadre, la carte : comparaison, choix, greffes

Document de décision du 3 décembre 2026. Il compare les trois directions artistiques prototypées (dossiers de prototypes, non joints au site), tranche, dit ce qui est greffé des deux autres, puis confirme ou amende la combinaison stratégique de `STRATEGIES.md`. La suite opérationnelle (la spécification de construction) n’est pas jointe : ce qui a été construit est décrit dans `../SYSTEME.md`.

**Ce qui est mesuré, ce qui est jugé.** Les nombres de taps de la partie 2 ont été mesurés par script (Chromium, 390 × 844) sur les trois prototypes servis en local. Tout le reste de la grille (désir, appropriation, cohérence, risques, coût) est un jugement de direction, fait à partir des prototypes ouverts à 390 × 844 et 1440 × 900 (captures non jointes), pas à partir des notes de leurs auteurs. Les six personas sont des hypothèses de travail : aucune étude de clientèle n’existe.

---

## 1. Les trois directions, en une phrase

| | Idée | Entrée | Liste complète |
|---|---|---|---|
| **1. Damier** | La carte est un plateau de cases carrées jointives. | 6 cases par famille de produit (Pizzas, Flamms, Pâtes, Salades & plats, N°, Toute la carte) | page crème, par numéro |
| **2. Éditorial ardoise** | La carte est un magazine : un numéro de pizza est un numéro de page. | 5 intentions en titres de chapitre | page crème, bandes de prix |
| **3. Atelier du carré** | La carte est un plan : le carré vu de dessus, en fil de fer. | 5 envies posées autour du carré filaire + la n° 29 | page crème, bandes de prix ; plan 6 × 6 des numéros |

---

## 2. Vitesse de décision : taps mesurés

Convention : départ sur l’écran d’entrée, secteur déjà choisi (Forbach), téléphone 390 × 844. « Prix » = nombre de taps avant que le prix cherché soit affiché ; « ticket » = nombre de taps jusqu’à la ligne dans le ticket (compteur du ticket vérifié à 1). Les frappes au clavier sont comptées à part (« + 2 touches »).

| Persona (hypothèse) | Tâche mesurée | DA 1 prix / ticket | DA 2 prix / ticket | DA 3 prix / ticket |
|---|---|---|---|---|
| Le pressé | n° 2 Reine, 29 cm | 1 / 3 | 1 / 3 | 1 / 3 |
| Le nouveau | n° 30 O’Cadre | 2 / 4 | **1 / 3** | 2 / 3 |
| Le groupe qui hésite | n° 17 Dynamite en 40x60 | 3 / 5 | **1 / 4** | **1 / 4** |
| Sans viande ni poisson | n° 9 Végétarienne | 2 / 4 | 2 / 4 | **1 / 3** |
| Le budget serré | premier niveau de prix (n° 1) | 1 / 3 | 1 / 3 | 1 / 3 |
| L’habitué | la 17 en 40 cm | 1 + 2 touches / 4 + 2 touches | 2 + 2 touches / 4 + 2 touches | 2 / 4 |
| **Somme** | | **10 / 23** | **8 / 21** | **8 / 20** |

Lecture :

- Les trois tiennent la promesse « un prix en un tap » pour qui connaît la carte (Toute la carte dans la barre fixe).
- Le Damier perd un tap partout où il faut passer par « Pizzas » puis une porte : son entrée range par famille de produit, pas par envie.
- L’Éditorial gagne chez le nouveau et le groupe : l’intention mène droit à une liste courte avec les trois prix.
- L’Atelier gagne sur le filtre alimentaire (une envie « sans viande ni poisson » dès l’entrée) et sur le numéro (le plan se touche, sans clavier), mais il n’a aucun chemin éditorial vers la n° 30 : il faut connaître son numéro.
- Limites de la mesure : un seul secteur, un seul chemin par persona (le plus court que j’ai trouvé), Chromium seul. Mon contrôle « le prix est-il dans l’écran sans défilement » n’est pas fiable (il cherche une chaîne de caractères) : je ne le rapporte pas.

---

## 3. Grille de comparaison

Notes de 1 (faible) à 5 (fort). Hors ligne « vitesse », ce sont des jugements.

| Critère | DA 1 Damier | DA 2 Éditorial | DA 3 Atelier | Ce que j’ai vu |
|---|---|---|---|---|
| Vitesse de décision (mesurée) | 3 | 5 | 5 | Sommes 10 / 23, 8 / 21, 8 / 20. |
| Désir | 3 | **5** | 3 | DA 2 est la seule où l’on a faim : grande image, titres qui parlent (« Six garnitures, ou la pâte en double. »), vraie photo sur la fiche. DA 1 est belle et froide. DA 3 informe (schéma de composition) sans donner envie. |
| Appropriation, logo caché | **5** | 3 | 4 | Le plateau de cases jointives et le clavier en damier ne peuvent être que d’une maison de pizza carrée. Le plan 6 × 6 de DA 3 aussi. DA 2, logo caché, est un bon magazine de cuisine : ses carrés (diptyque, lettrine) sont des détails, pas une structure. |
| Cohérence avec le site actuel (v6) | 3 | 2 | **5** | DA 3 reprend le sol vert-noir, la tomate, les mono en capitales et surtout le fil de fer, signature de la v6. DA 1 passe au noir neutre et au crème. DA 2 change de typographie (grande sérif), de fond (ardoise, crème) et de ton. Les trois ajoutent une police sérif que le site n’a pas. |
| Risque d’accessibilité | 3 | 3 | 3 | DA 1 : chiffres dessinés qui se lisent mal en petit, compositions tronquées sur les cases. DA 2 : textes posés sur image (contraste non échantillonné), page de 256 Ko. DA 3 : plan de numéros sans noms sur téléphone, emblèmes approximatifs (un oignon pour « côté viandes »). D’après leurs auteurs (non recontrôlé ici) : cibles d’au moins 44 px, un seul h1, carte lisible sans JavaScript dans les trois. |
| Risque de performance | 4 | 2 | 3 | Poids relevés : DA 1 132 Ko de code + 444 Ko d’images ; DA 2 300 Ko de code (dont 256 Ko de HTML) + 1,4 Mo d’images ; DA 3 186 Ko de code + 1,2 Mo d’images (découpes d’ingrédients de 900 px pour des pastilles de 40 px). CLS mesuré par leurs auteurs : 0,001 / 0,000 / 0,055. |
| Coût de fabrication (mon estimation) | 3 | 3 | 2 | DA 1 : chiffres SVG sur mesure, mini-cartes par porte. DA 2 : le plus simple à écrire, mais demande des images fortes que nous n’avons pas pour chaque chapitre. DA 3 : schéma de composition par recette, plan interactif, configurateur. |

---

## 4. Le choix

**Base retenue : DA 3 « Atelier du carré », pour sa matière ; structure d’entrée : celle de DA 2 ; forme du premier écran : celle de DA 1.**

Aucune des trois n’est prise telle quelle. Le raisonnement :

1. **La matière vient de DA 3**, parce que la carte doit rester le même site. Le propriétaire a demandé la v6 (sol vert-noir, blanc, tomate, fil de fer) et l’a obtenue le jour même ; une page carte ardoise et sérif serait un second site. Le fil de fer vu de dessus est aussi la seule imagerie de synthèse qui soit *alignée* avec le sujet : c’est littéralement le carré qu’on compose.
2. **L’entrée vient de DA 2**, parce que c’est elle qui répond au brief (« d’un catalogue à une découverte guidée ») et qui gagne chez les deux personas qui ne connaissent pas la carte. Cinq intentions, chacune sous-titrée par sa règle de composition, jamais par une promesse de popularité.
3. **La forme du premier écran vient de DA 1**, parce que c’est la plus identitaire logo caché : un plateau de six cases carrées jointives. Six cases = cinq intentions + « Toute la carte ». Le damier donne le relief et l’identité que le propriétaire réclame (« je trouve le design plat », « un truc plus identitaire ») sans image lourde.

### Ce qui est gardé de DA 3

- Palette et contextes de la v6 ; aucune couleur nouvelle.
- Le **plan 6 × 6** des numéros (35 cases + une 36ᵉ « Toute la carte ») : il devient le panneau « N° », sous le champ numérique. Les cases mesurent 48 px à 320 px de large.
- Le **carré de composition** de la fiche (une case par garniture imprimée, les cinq découpes de synthèse pour tomate, basilic, champignon, olive, oignon), légendé « Schéma de composition, pas une photo du plat ».
- Le **configurateur 2 × 2** de la n° 29, posé sur le carré filaire.
- Les trois boutons de taille avec leurs trois prix.

### Ce qui est retiré de DA 3

- Les **lignes de cote** « 29 cm » sur les deux côtés du carré : elles affirment 29 × 29 cm, qui n’est qu’une hypothèse du catalogue.
- Les envies de l’entrée (« jambon & champignons », « côté viandes » sous un oignon) : remplacées par les intentions.
- Le plan comme écran obligatoire entre l’entrée et la liste.
- Le secteur Forbach choisi d’office sans le dire.

### Greffes de DA 2 « Éditorial ardoise »

- Les **cinq intentions** et leurs phrases : « Un classique : Jambon, champignons, olives. », « Découvrir : Le carré qui porte notre nom. », « Généreux : Six garnitures, ou la pâte en double. », « Relevé : Poivre, moutarde, épices. », « Composer : Quatre ingrédients. Les vôtres. »
- La **ligne de recette** : case du numéro, nom, composition imprimée, trois prix en mono, flèche.
- Le **diptyque de deux carrés égaux** en tête de fiche : le numéro à gauche, à droite la vraie photo du dépliant quand elle existe (n° 11, 17, 22, 24), sinon le carré de composition.
- « Toute la carte » en **bandes de prix** (une bande par niveau, puis les numéros), page claire, filets fins.
- Les notes d’honnêteté sous les titres (« “Généreux” décrit la composition imprimée, pas un poids »).
- La barre fixe à quatre cibles avec **Appeler**.
- La navigation page précédente / page suivante par numéro, en pied de fiche.

Non greffé : la sérif d’affichage, le fond ardoise, les pages crème saturées, les grandes images de synthèse en tête de chaque chapitre (elles ne montrent aucun plat de la carte et pèsent 1,4 Mo), les chiffres romains encadrés au-delà du plateau d’entrée.

### Greffes de DA 1 « Damier »

- Le **plateau de cases jointives** en premier écran (2 × 3 sur téléphone, 3 × 2 au-delà).
- L’**aperçu immédiat du numéro** : dès qu’un numéro est saisi, le nom et les trois prix s’affichent, sans valider.
- La **mini-carte** : dans la case « Toute la carte », le plan 6 × 6 en pictogramme.
- La règle « un seul rouge par écran » : la tomate marque l’action, pas le décor.
- Les lignes du ticket qui portent le numéro en case.

Non greffé : les chiffres carrés dessinés (lus comme un afficheur numérique en petit), le clavier en damier (le clavier numérique du téléphone est plus rapide et accessible ; le plan 6 × 6 le remplace pour qui préfère toucher), l’entrée par famille de produit, les six « portes » à appartenance multiple (remplacées par les collections à appartenance unique de la stratégie).

### Décisions typographiques et d’image

- **Aucune police nouvelle.** Geist et Geist Mono, comme le reste du site. Les trois prototypes ajoutent une sérif ; c’est elle qui fait une bonne part du charme de DA 2, et c’est un renoncement assumé au profit de la cohérence et du poids.
- **Images de synthèse** : uniquement le carré filaire vu de dessus (entrée sur grand écran, configurateur) et les cinq découpes d’ingrédients (carré de composition, palette), toujours légendées « Image de synthèse », jamais à la place d’un plat. Versions réduites à produire : les découpes font 900 px pour un emploi à 96 px.
- **Photos réelles** : les quatre recadrages du dépliant Forbach (231 à 249 px, jamais agrandis, sans leur légende imprimée), sous la mention « Photo de la carte du restaurant. Non contractuelle. » Le dépliant crédite « Arobase Design, O’Cadre, 123RF » sans dire quelle photo vient d’où : question ouverte au propriétaire ; un drapeau de données (`photos.depliants_actives`) les retire d’un geste.

---

## 5. Les stratégies : la combinaison est confirmée, avec sept amendements

Recommandation du stratège : façade « signature » (C), mécanisme de A (rien retiré, tout visible, numéros partout), rationalisation B reportée après 8 à 12 semaines de relevés de caisse. **Confirmée.** C’est la seule combinaison qui réponde à « moins de choix apparents, plus de désir, une identité plus forte » sans rien inventer ni rien retirer à l’aveugle. B reste un dossier pour le propriétaire, hors du site.

L’architecture en six portes et onze collections est reprise telle quelle dans `menu.json` ; l’affectation est recalculée par règle dans `../donnees/construire_menu.py` et contrôlée (79 produits, une collection chacun).

Amendements :

1. **Le premier écran montre six cases, pas cinq intentions + cinq fiches Signatures + les portes.** Les Signatures passent sous l’intention « Découvrir » (un tap) et en tête des collections, sous le plateau. Raison : trois à six choix forts au premier écran ; à 390 × 844, le plateau occupe déjà l’écran.
2. **Les variations ne sont pas « pliées ».** Aucune ligne n’est masquée derrière une recette de tête. Dans Les Classiques, une variation porte son écart calculé (« la Reine + anchois ») ; dans Toute la carte, les 35 numéros restent dans l’ordre du dépliant. Écarts calculés : n° 1 (+ pepperoni), 6 (+ anchois), 8 (+ œuf), 11 (+ artichauts, asperges, poivrons), 12 (+ crème fraîche), 15 (+ chèvre, miel), 19 (+ câpres, anchois), 20 (+ ananas). La n° 13 n’a pas de champignons : pas d’écart affiché.
3. **L’étoile verte est affichée dès maintenant, telle qu’imprimée**, secteur par secteur, sous le libellé « Étoile verte de la carte : viande halal », et sert de filtre. Le stratège voulait attendre la réponse du propriétaire ; la consigne autorise la marque là où le dépliant l’imprime. Exception maintenue : jamais sur la salade O’Cadre (jambon de Parme dans la composition), où la donnée est conservée mais non affichée.
4. **Pas de bascule « En 40x60, à partager ».** Chaque ligne de pizza ou de flamm montre toujours ses trois prix ; la bascule ajoutait un choix sans retirer un tap (compté sur le parcours du groupe : intention, recette, taille, ajouter, avec ou sans elle). Le 40x60 est présenté sur la fiche comme « une seule pièce », sans nombre de parts ni de personnes.
5. **Le filtre « Épicé » ne s’appuie que sur le pictogramme piment imprimé** (n° 3 à Forbach, sauce Arrabbiata). L’intention « Relevé » reste éditoriale et ne dit jamais « piquant » ailleurs.
6. **Une option de pâte à la fois.** Classique, calzone, pâte épaisse (Betting et Saint-Avold) ou double pâte fromage : les dépliants ne tarifent aucune combinaison. C’est une hypothèse d’interface, signalée comme telle dans les données, à faire confirmer.
7. **La n° 29 guidée propose les garnitures imprimées sur les pizzas, hors saumon et hors sauces et condiments**, avec la mention « Le restaurant confirme vos quatre ingrédients au téléphone ». Aucune liste n’est imprimée : c’est une lecture, pas un fait.

Sur les concepts (`CONCEPTS.md`) : verdicts confirmés. Sont construits maintenant, parce qu’ils présentent des produits réels : collections, Signatures existantes, 40x60, parcours par ingrédient (recherche et carré de composition), n° 29 guidée, suppléments imprimés, pâtes composées, suggestions « Avec ça » au prix imprimé (jamais d’alcool, une à la fois). Restent derrière `concepts.actif = false`, invisibles : pizza deux saveurs, Carré⁴, Carré du Mois, formats de partage au-delà du 40x60, formules, configurateur libre. L’emplacement « à l’affiche » existe dans les données, éteint.

---

## 6. Ce que cette décision ne règle pas

- Les 22 questions ouvertes du catalogue (`AUDIT.md`, § 9) restent ouvertes. Celles qui pèsent sur la carte en ligne : grille de prix en vigueur par secteur, n° 27, règles calzone, liste de la n° 29, marques halal, origine des photos, pâte épaisse à Forbach, Saint-Avold (adresse et téléphone imprimés différents de ceux du site : non appliqués).
- Les taps cibles de la spécification étaient des objectifs tirés des meilleurs résultats mesurés ici ; ils ont été re-mesurés sur la page construite (§ 7).
- Rien n’a été testé hors Chromium, ni avec un lecteur d’écran, ni sur un vrai téléphone.

---

## 7. Ce qui a été construit, et où le site s’écarte de cette décision (4 décembre 2026)

**Taps re-mesurés sur la page construite** (script `../tests/fumee-carte.js`, Chromium, 390 × 844, secteur déjà choisi ; mêmes résultats sur les trois cartes) :

| Persona (hypothèse) | Tâche | Prix / ticket |
|---|---|---|
| Le pressé | n° 2 Reine, 29 cm | 1 / 3 |
| Le nouveau | n° 30 O’Cadre | 1 / 3 |
| Le groupe | n° 17 Dynamite en 40x60 | 1 / 4 |
| Sans viande ni poisson, par le raccourci de l’entrée | n° 9 Végétarienne | 1 / 3 |
| Sans viande ni poisson, par le filtre de Toute la carte | n° 9 Végétarienne | 2 / 4 |
| Le budget serré | n° 1, premier niveau de prix | 1 / 3 |
| L’habitué | la 17 en 40 cm, par son numéro | 1 / 3, plus la saisie du numéro |
| Le compositeur | n° 29, quatre ingrédients | 6 jusqu’au ticket |

Au premier passage, un tap de plus : « Pour quel restaurant ? ».

**Écarts avec ce document.**

1. **Tout le site est passé au carré.** La décision ne portait que sur la carte ; les rayons des boutons, des cartes et des images sont à 0 sur les six pages (seule la capsule d’en-tête garde 8 px), pour qu’un bouton arrondi de l’ancien système ne côtoie pas une case carrée.
2. **Une seule feuille de styles.** Les deux feuilles de page prévues pendant la construction ont été fondues dans `assets/css/ocadre.css` (sections 14 et 15), comme le veut `../SYSTEME.md`.
3. **La barre d’action de la fiche est fixe au téléphone**, au-dessus de la barre de navigation : le total et « Ajouter au ticket » restent à l’écran pendant qu’on choisit la taille, la pâte ou les ingrédients. Après l’ajout, la même barre devient la confirmation : « Voir le ticket », « Continuer » (retour à la liste, à l’endroit quitté), « En ajouter une autre ».
4. **Première visite : le prix ne change jamais en silence.** Si la carte du restaurant choisi donne un autre prix que celui affiché avant la question, rien n’est ajouté : le nouveau prix est écrit (« Carte de Saint-Avold : 28,50 €, et non 28,00 € ») et il faut toucher « Ajouter au ticket » une seconde fois. À prix égal, l’ajout se fait seul.
5. **« Généreux » commence par les six garnitures**, puis les deux doubles pâtes (n° 35, n° 34), avec la phrase « Chaque pizza existe aussi en 40x60 cm (sauf n° 34 et 35) » : le groupe trouve sa grande pièce sans tomber d’abord sur deux pizzas qui n’existent qu’en 29 cm.
6. **Les libellés des filtres sont courts** (« Sans viande ni poisson », « Étoile verte », « Épicé ») ; la précision (« d’après la composition imprimée », « selon la carte du restaurant », « pictogramme piment de la carte ») est lue par les lecteurs d’écran et écrite sous les filtres quand l’un d’eux est actif.
7. **Les autres pages mènent à la carte, pas à la page Commander.** Tant que le ticket est vide, « Commander » ouvre `carte.html` ; dès qu’il contient une ligne, les mêmes liens ouvrent `commander.html`.
8. **Cible non tenue : la plus grande image au chargement (LCP) à 1440 px** est le carré filaire de décor de l’entrée, pas du texte. Sans effet sur l’accès aux prix (ils sont dans le HTML), mais l’objectif « LCP = texte » de la spécification n’est atteint qu’au téléphone.

Ce qui n’a pas changé : six cases à l’entrée, rien de retiré, numéros partout, trois prix par ligne de pizza ou de flamm, concepts éteints (`concepts.actif = false`), prix présentés comme « prix de la carte publiée par le restaurant, confirmés à la commande ».

