# O'Cadre : le site, version 7

Site statique en HTML, CSS et JavaScript (aucune dépendance, aucun build) des restaurants pizzerias
**O'Cadre** : Forbach, Freyming-Merlebach (Betting), Saint-Avold.

## Ce que change la v7 : la carte

La v7 garde le langage visuel de la v6 et refait la carte et la commande.

- **La vraie carte.** Les trois dépliants du restaurant ont été transcrits : 79 produits, dont 35 pizzas
  numérotées, avec leurs prix par restaurant et par taille. Chaque restaurant a sa grille ; le site
  affiche celle du restaurant choisi, sous la phrase « Prix de la carte publiée par le restaurant,
  confirmés à la commande. »
- **Choisir avant de lire.** `carte.html` s'ouvre sur six cases : cinq envies (un classique, découvrir,
  généreux, relevé, composer) et « Toute la carte ». Rien n'est retiré : les 35 numéros restent, dans
  l'ordre du dépliant, avec recherche, filtres et tri.
- **Commander depuis la carte.** Une fiche par recette (taille, pâte, suppléments imprimés), la n° 29 à
  composer, les pâtes fraîches à composer, un ticket. `commander.html` ne fait plus que finir : créneau,
  coordonnées, ticket à lire au téléphone. Le site n'envoie toujours rien.
- **Tout est carré** : les rayons sont passés à 0 sur les six pages.
- **Ce qui n'est pas vérifié n'est pas affiché** : aucune popularité, aucun allergène, aucun délai,
  aucun produit qui ne soit sur un dépliant. Les idées de produits nouveaux restent dans les documents.

Les décisions, l'audit de la carte et **la liste de ce que le propriétaire doit confirmer** sont dans
[`docs/carte/`](docs/carte/) ; commencer par [`docs/carte/QUESTIONS_PROPRIETAIRE.md`](docs/carte/QUESTIONS_PROPRIETAIRE.md).

## Ce qu'était la v6 (toujours vrai pour le reste du site)

Le même site que la v5 (mêmes pages, mêmes textes, même commande), dans un nouveau langage visuel
demandé par le propriétaire d'après un site qu'il aime. C'est une **adaptation de principes** : aucun
code, texte, image, police ni fichier n'en vient.

- Un sol vert-noir « basilic » et des pages blanches, un seul accent : la tomate, de la famille du
  rouge du logo.
- Geist pour le texte (bas de casse, graisses légères), Geist Mono en petites capitales espacées pour
  les étiquettes et les boutons.
- Des **images de synthèse** (générées avec ChatGPT et fournies par le propriétaire ; les premières versions étaient des rendus Blender, voir `docs/RENDUS.md`) : une pizza carrée sur sa pelle, entourée
  de légumes, et des ingrédients détourés. Chaque scène existe en rendu chaud et en fil de fer ; au
  défilement, l'une se fond dans l'autre. Elles sont légendées « Image de synthèse » et créditées dans
  les mentions légales. Les plats de la carte gardent les vraies photos du restaurant.
- Des découpes : coutures de section à encoche, cartes vertes à onglet, images à cran, étiquettes à
  trait de rappel.

**L'accueil, dans l'ordre** : une scène d'ouverture épinglée (le rendu, puis son fil de fer, puis la
phrase « Goûtez la différence… » qui s'écrit) ; la carte en chiffres et la commande ; le calcul
carré / rond à largeur égale ; trois traits (dont la vue technique de la carrée) ; un avis ; les
restaurants ; le pied.

Le système (jetons, composants, mouvement, règles, fabrication des rendus) : [`docs/SYSTEME.md`](docs/SYSTEME.md).

## Pages

| Fichier | Contenu |
| --- | --- |
| `index.html` | Accueil |
| `carte.html` | La carte : envies, collections, toute la carte, fiches, composition, ticket. C'est ici qu'on choisit |
| `commander.html` | Fin de commande sans inscription : ticket, créneau, coordonnées, ticket à annoncer par téléphone |
| `avis.html` | Note moyenne, avis repris mot pour mot, formulaire d'avis |
| `contact.html` | Demande de devis, horaires, trois secteurs, deux plans, questions |
| `mentions-legales.html` | Mentions légales, hébergeur, droits d'auteur, images de synthèse, confidentialité |

## Structure

```
index.html, carte.html, commander.html, avis.html, contact.html, mentions-legales.html
assets/
  css/ocadre.css   # LA feuille du site (une seule, quinze sections, sommaire en tête)
  js/main.js       # capsule et menu, statut ouvert / fermé (heure de Paris), choix du numéro à appeler,
                   # filtres, formulaires, note « données », année
  js/fx.js         # mouvement, facultatif : sans lui tout reste lisible et immobile
  js/order.js      # moteur de commande (prix, refus, ticket : window.OCadre.commande) et page Commander
  js/carte.js      # la carte : vues, recherche, filtres, fiche, composition, ticket
  data/menu.json   # GÉNÉRÉ par docs/donnees/construire_menu.py : ne pas modifier à la main
  img/logo.png     # le logo : jamais redessiné, recoloré ni déformé
  img/cadres/      # photos du restaurant, à leur taille native
  img/3d/          # images de synthèse (WebP) : scènes en paires jour / fil, découpes d'ingrédients
  img/carte/       # carré filaire et découpes de la carte (images de synthèse), quatre photos du dépliant de Forbach
  img/hero.jpg (image de partage), favicon-32.png, apple-touch-icon.png
docs/
  SYSTEME.md       # le système de design
  RENDUS.md        # inventaire des rendus 3D, alignement des paires, limites
  blender/         # scripts qui fabriquent les rendus
  donnees/         # catalogue.json (les dépliants transcrits) et les trois scripts : construire, valider, générer
  carte/           # audit, stratégies, concepts, comparaison, menu engineering, parcours, questions au propriétaire
  tests/           # quatre tests Playwright (voir docs/SYSTEME.md, chapitre 8)
```

La liste des plats de `carte.html` est générée (`python3 docs/donnees/generer_carte.py`) entre deux
marqueurs : toute la carte et ses prix sont dans le HTML, lisibles sans JavaScript. Pour changer un prix
ou une recette : corriger `docs/donnees/catalogue.json`, puis lancer `construire_menu.py`,
`valider_menu.py` et `generer_carte.py`.

## Ce qui ne doit pas être publié

Publier les six fichiers `.html` et le dossier `assets/`, rien d'autre. **Ne pas mettre en ligne** :

- `CLAUDE.md` : notes de travail internes (préférences du propriétaire, références). Ce fichier n'a pas
  été modifié pendant la v6 ;
- `README.md` et tout le dossier `docs/` (dont les scripts Blender) ;
- le dossier `.git`.

## Commande en ligne

On choisit sur `carte.html`, on finit sur `commander.html`. Tout est piloté par
`assets/data/menu.json` :

- `tarifs_valides` (`false`) : les prix sont ceux des dépliants, non datés ; chaque page écrit « Prix de
  la carte publiée par le restaurant, confirmés à la commande. » Passer à `true` quand le propriétaire a
  confirmé la grille de chaque restaurant.
- `livraison_validee` (`false`) : aucun frais n'est ajouté au total ; le ticket cite le barème imprimé
  et dit « frais à confirmer avec le restaurant ».
- `concepts.actif` (`false`) : les idées de produits des documents de stratégie ne sont pas affichées.
- `commande.sms_commande` (`false`) : la page propose l'appel et la copie du ticket.
- `commande.endpoint` (vide) : rien n'est envoyé par le site. Le client annonce sa commande par
  téléphone ; la page ne dit jamais qu'elle est partie ou reçue.
- Saint-Avold n'a pas d'adresse : la page écrit « secteur desservi » et « lieu de retrait à confirmer ».

Le ticket et le secteur sont gardés dans le navigateur (`localStorage`, clé `ocadre-commande-v7`) ; la
dernière commande préparée reste affichée si la page est rechargée (`sessionStorage`,
`ocadre-derniere-commande-v7`). Les clés de la v6 sont effacées au premier passage. La note « données » se souvient d'avoir été fermée
(`ocadre-cookies-ok`).

Le formulaire signale en une fois tout ce qui manque (créneau, champs, paiement), avec un message sous
chaque champ fautif ; les retraits et les quantités sont annoncés aux lecteurs d'écran.

## Formulaires à brancher

Les formulaires d'`avis.html` et de `contact.html` portent `action="#"` : `main.js` n'envoie rien et le
dit au visiteur, avec les deux numéros. Renseigner l'adresse d'un script serveur dans `action` pour que
`main.js` envoie les champs en `POST`.

## Services tiers

Polices : Google Fonts (Geist, Geist Mono). Plans de `contact.html` : Google Maps. Aucun cookie
publicitaire ni mesure d'audience.

## Aperçu local

```
python3 -m http.server 8931 --bind 127.0.0.1
```

puis ouvrir <http://127.0.0.1:8931/>. Les tests (`docs/tests/`, Playwright) se lancent sur ce port.

## Limites connues

- **Vérifié avec Chromium seulement.** Safari, Firefox et un vrai téléphone restent à tester, ainsi que
  les lecteurs d'écran. Le rendu en couleurs forcées et à l'impression est écrit, pas revu à l'œil.
- Les images de synthèse sont des illustrations, pas des photos des plats. En zoom, la mozzarella fondue
  et les lamelles de champignon de la pizza restent simplifiées ; détail dans `docs/RENDUS.md`.
- Les photos du restaurant sont celles du site d'origine, petites : elles ne sont jamais agrandies.
- **Les prix sont ceux de dépliants non datés.** Tant que le propriétaire n'a pas confirmé la grille de
  chaque restaurant, un prix affiché peut être périmé ; le site le dit, sans pouvoir le savoir.
- **Saint-Avold** : les dépliants impriment une adresse et un numéro que le site n'utilise pas ; rien n'a
  été changé (voir `docs/carte/QUESTIONS_PROPRIETAIRE.md`, A2).
- Sur la carte, chaque vue est inscrite dans l'historique (« retour » revient à la vue précédente). Sur
  `commander.html`, les étapes ne le sont pas : « retour » quitte la page, le ticket est conservé.
- Les coordonnées saisies à l'étape 3 ne sont pas conservées si la page est rechargée avant la fin.
- Au premier passage sur téléphone, la note « données » recouvre le bas du premier écran jusqu'à ce
  qu'on la ferme.
- Sans JavaScript, la carte entière reste lisible avec ses prix ; la commande et les formulaires
  renvoient vers la carte et les deux numéros.
- Les scripts Blender copiés dans `docs/blender/` n'ont pas été relancés depuis cet emplacement.

## Pour les propriétaires

La liste complète, à jour, est dans [`docs/carte/QUESTIONS_PROPRIETAIRE.md`](docs/carte/QUESTIONS_PROPRIETAIRE.md).
L'essentiel :

1. **La carte en vigueur de chaque restaurant, datée** : les trois dépliants transcrits ne le sont pas
   et leurs prix diffèrent. Puis `tarifs_valides: true`.
2. **Les conditions de livraison** : communes livrées par restaurant, frais, minimum, seuil de
   gratuité, puis `livraison_validee: true`.
3. **Les SMS** : l'un des numéros lit-il les SMS ? Sinon, une adresse de réception des commandes
   (`commande.endpoint`).
4. **Saint-Avold** : y a-t-il un point de retrait, à quelle adresse ? En attendant, une réponse de la
   page Contact dit : « Pour Saint-Avold, le lieu de retrait à emporter est à confirmer avec le
   restaurant. » Phrase ajoutée en v6, à valider.
5. **Les images de synthèse** : conviennent-elles comme images principales, ou préférez-vous de vraies
   photos (pizza carrée vue de dessus, au moins 1 200 px de côté ; plats ; salles ; une flamm) ?
6. **Les avis** : la page affiche 4,8 sur 5, 42 avis et 35 notes maximales. Le détail par note
   (combien de 4, combien de 3) a été retiré en v6 : il n'était pas écrit tel quel sur le site d'origine.
7. **Les mentions légales** : développeur et hébergeur sont ceux du site d'origine, à mettre à jour si
   besoin. À vérifier aussi : le siège social y est écrit « 35 rue Nationale, 57800 Betting », le
   restaurant « 34 rue Nationale » (données reprises telles quelles).
8. **Les horaires** : midis des jours fériés ; midis en semaine à Betting et Saint-Avold.
9. **L'histoire** : fondateur, origine du nom, raison du carré. Rien n'en est écrit, faute de source.
10. **Un service d'envoi** pour les deux formulaires.
