# O'Cadre : le système (v5 « Le Carré »)

Le langage visuel du site. Une seule feuille, `assets/css/ocadre.css` : elle porte en tête son sommaire et ses
règles d'emploi, et chaque composant y est précédé d'un exemple de balisage. Ce document dit le pourquoi et les
règles ; la feuille dit le comment.

## 1. L'idée

Un sol presque noir, UN accent (le rouge du logo), des capitales grotesques serrées dont les mots-clés passent
en sérif rouge, des cartes à encoche, des coutures courbes, et la géométrie de la maison partout : **le carré**.
Là où un site dessinerait des courbes de niveau, O'Cadre dessine des carrés concentriques ; l'objet du site est
la carrée vue de dessus (une vraie photo) et le carré lui-même.

## 2. Jetons (`:root`)

| Famille | Jetons | Emploi |
| --- | --- | --- |
| Rouge | `--rouge-400` `#ff5346` | texte et traits d'accent sur sombre (5,3:1 sur le sol) |
| | `--rouge-500` `#e0211a` | l'aplat vif : bouton, carrés d'interface (texte blanc pur, 4,8:1) |
| | `--rouge-600` `#c81812` | aplat profond : cadre du pied (blanc 5,9:1) |
| | `--rouge-700` `#a8120f` | encre rouge sur crème (6,9:1), état enfoncé |
| Sol | `--sol` `#241a18`, `--sol-2`, `--sol-3` | le fond, teinté brun-rouge ; survols |
| | `--noir` `#0f0d0d` | sections noires (la carte) |
| Texte | `--creme` `#f4efe6`, `--creme-2`, `--gris` | texte, grands titres, micro-légendes |
| | `--encre`, `--encre-2` | texte sur section crème |
| Contexte | `--bg --fg --fg-titre --fg-2 --fg-3 --accent --rule --focus` | redéfinis par `.sec--noir`, `.sec--creme`, `.ctx-nuit` ; les composants ne lisent que ceux-ci |
| Type | `--fs-micro` (10 à 11 px) … `--fs-titre` (h2), `--fs-ouvre` (h1 de page intérieure), `--fs-impact` (manifeste), `--fs-geant` (un mot, un chiffre) | une échelle, pas de taille libre |
| Espace | `--s1` … `--s10`, `--marge` (bord d'écran), `--gutter` (colonne de texte), `--sec` | |
| Rayons | `--r-btn` 8 px, `--r-carte` 10 px, `--r-grand` | aucune pilule |
| Plans | `--z-barre` 50 < `--z-note` 52 < `--z-menu` 55 < `--z-entete` 60 < `--z-rideau` 100 | la note passe sous le menu |
| Mouvement | `--e-expo` (tout), `--e-inout` ; `--t-appui`, `--t-etat`, `--t-pose`, `--t-rideau` | une courbe, quatre durées |

## 3. Typographie : deux voix

- **Mona Sans** (variable, axes largeur et graisse) : tout le texte, et les titres en CAPITALES serrées
  (graisse 750, largeur 93 %, interligne 0,94 : en dessous, les accents français touchent la ligne du dessus).
- **Playfair Display** 500 : la seconde voix. Dans une phrase en capitales, 1 à 3 mots-clés passent en sérif
  rouge (`<span class="serif">` ou `<em>` dans un titre). Jamais toute la phrase.
- `.micro` : micro-légende en capitales espacées (légende de photo, sur-titre). `.label` : la même, précédée du
  carré rouge. `.citation` : la sérif en bas de casse, entre deux photos.
- Une requête Google Fonts, non bloquante (`preload` puis `stylesheet`), `font-display: swap`, trois polices de
  repli calées en largeur (`Mona Repli`, `Mona Repli Titre`, `Playfair Repli`) : rien ne saute à l'arrivée.
- Mona Sans a un zéro barré en chiffres tabulaires : le site ne les emploie pas.

**Échelle des titres, la même sur les six pages** : h1 d'accueil = `--fs-geant` (le mot « carrée ») ; h1 de page
intérieure = `--fs-ouvre` ; h2 = `--fs-titre` ; h3 = `--fs-h3`. Bord gauche : `--gutter` pour les ouvertures et les
colonnes de texte (`.wrap`), `--marge` pour les grilles pleine largeur (`.wrap--large`).

## 4. Composants

| Composant | Classe | Règle |
| --- | --- | --- |
| Bouton | `.btn` + `--primary` (rouge), `--paper` (crème), `--outline`, `--ghost` ; `--sm`, `--lg` | rectangle, rayon 8 px, capitales étroites. Un seul aplat rouge par écran |
| Lien | `.more` (capitales soulignées, flèche), `.link` | |
| Section | `.sec` + `.sec--noir`, `.sec--creme` ; `.sec--tete` (dégage l'en-tête) | la section pose le contexte |
| Couture | `.sec--arc` (fin en courbe convexe), `.sec--sous-arc`, `.sec--feuille` (feuille crème à coins ronds) | une section ne finit pas sur une droite |
| Contours | `.contours[data-contours]` | carrés concentriques sur `<canvas>` (fx.js) ; motif fixe en CSS sans script ou en mouvement réduit ; à l'arrêt hors écran ; dessinés une seule fois sur téléphone |
| Carte à encoche | `.entaille` > `.entaille__corps` + `.entaille__onglet` | contour fin, coin bas droit coupé par un onglet qui porte l'étiquette. `--e-l` = largeur de l'onglet, à régler par carte (un libellé plus long est rogné). `--pleine` : fond plein ; `--libre` : hauteur libre |
| Tirage | `.tirage` (+ `--gris`) | petite photo, micro-légende au-dessus. `--l` ne dépasse jamais la largeur de la source |
| Éparpillé | `.eparpille` | dispersion de tirages et de citations sur 12 colonnes (`--c`, `--e`, `--y`), parallaxe `[data-px]` |
| Objet | `.objet` | la carrée vue de dessus (380 px natifs au plus) dans ses cadres concentriques |
| Secteur | `.zone` (accueil, carte à encoche) et `.sector` (étape 1 et fin de la page Carte) | le même visage : code postal en micro-légende, nom en capitales de titre, flèche rouge |
| Défilé | `.defile` | une rangée de mots de la maison qui passe ; immobile en mouvement réduit |
| Chiffre | `.geant`, `.chiffre` | 35, 8, +27 %, 4,8/5 |

## 5. Structure commune (même balisage sur les six pages)

- **Rideau** `.rideau` : plein écran rouge, « Cadrage en cours », 1 s en CSS seul, une fois par session
  (`sessionStorage` `ocadre-vu`), jamais sans JavaScript ni en mouvement réduit. Le contenu est dessous dès le
  premier octet.
- **En-tête** `.entete` : fixe, sans barre. Logo à gauche (plaque sombre dès que la page défile), UN bouton
  « Commander », le bouton du menu. Sur le cadre rouge du pied le bouton s'inverse en crème (`html.sur-pied`) ;
  sur téléphone et sur la page Commander il devient une plaque sombre à filet, le rouge restant à la barre du bas.
- **Menu** `.menu` : rideau sombre qui descend en arc, pages en très grandes capitales, les deux numéros et les
  horaires complets. Liens de 44 px au moins.
- **Pied** `.pied` : une carte sombre à onglet (`.pied__carte`) dans un cadre rouge ; devise à deux voix, objet,
  deux colonnes de liens, défilé, mentions sur le cadre. `--pied-haut` et `--pied-braise` règlent la sortie depuis
  une section sombre ou crème. Sur téléphone il tient en un peu plus d'un écran.
- **Barre** `.barre` (moins de 900 px) : « Commander en ligne » et le choix du numéro. Sur la page Commander, le
  socle du panier (`.cart-dock`) prend sa place.
- **Note** `.note` : la phrase entière et son lien à toutes les largeurs ; dans la rangée de l'en-tête sur
  ordinateur, au-dessus de la barre sur téléphone ; s'efface au premier défilement, au premier geste ou après 12 s.

## 6. Mouvement

`[data-rv]` (révélation : `masque`, `zoom`, défaut), `[data-px]` (parallaxe), `[data-mots]` (le manifeste s'allume
mot à mot), `[data-preuve]` (la scène +27 % : seul épinglage du site, ordinateur seulement ; le chiffre compte une
fois en 0,7 s et vaut toujours 27 à l'arrêt). Tout est dans `fx.js`, facultatif : sans lui, ou en mouvement réduit,
chaque page est dans son état final.

## 7. Règles

1. Un accent, le rouge. Texte rouge sur sombre : `--rouge-400` ; aplat : `--rouge-500` avec du blanc pur.
2. Le logo `assets/img/logo.png` n'est jamais redessiné, recoloré, étiré ni rogné.
3. De vraies photos, petites, jamais plus larges que leur source. Pas d'illustration de plat.
4. On commande depuis chaque écran : bouton de l'en-tête, barre du bas sur téléphone.
5. Les noms de classe et les `id` de la commande sont des crochets d'`order.js` : ne pas les renommer.
6. Rien d'inventé : pas de prix ni de frais présentés comme confirmés, avis mot pour mot, aucune commande dite
   « envoyée » (le client appelle, ticket sous les yeux).
7. Contraste AA, focus visible, cibles de 44 px, un seul h1, pas de défilement horizontal de 320 à 1920 px.
