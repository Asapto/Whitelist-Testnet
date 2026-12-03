# O'Cadre : le système

Ce document décrit le système de design du site : jetons, composants, règles d'emploi. Il accompagne
`assets/css/ocadre.css`, la seule feuille de style du site. À lire avant de modifier une page.

- Une feuille : `assets/css/ocadre.css`, en dix parties (jetons, base, mise en page, typographie, composants,
  structure, accueil et pages intérieures, mouvement, accessibilité, commande et carte).
- Trois scripts : `assets/js/main.js` (menu, lien actif, statut ouvert/fermé, choix du numéro à appeler,
  formulaires, note cookies, année), `assets/js/fx.js` (âge et frise, « jouer une fois », preuve du hero),
  `assets/js/order.js` (commande, et carte en lecture seule sur `carte.html`).
- L'en-tête, le pied, la barre mobile et la note cookies sont identiques sur les six pages : pour les modifier,
  reportez le même balisage partout (seul `aria-current="page"` change).

## 1. Jetons

| Famille | Jetons | Valeurs |
|---|---|---|
| Rouge (teinte du logo) | `--red-400` `--red-500` `--red-600` `--red-700` | `#ff5346` `#e0211a` `#c81812` `#a8120f` |
| Papier | `--paper` `--paper-2` `--paper-3` `--card` `--ink` `--ink-2` `--ink-3` `--line` | `#f4f0e8` `#ebe5da` `#ded6c8` `#fffdf9` `#161413` `#4a4541` `#6b645e` `rgba(40,24,10,.14)` |
| Nuit | `--night` `--night-2` `--night-3` `--night-4` `--on-night` `--on-night-2` `--on-night-3` `--line-night` | `#0c0b0b` `#171514` `#221f1d` `#332e2b` `#f4f0e8` `#b8b2ac` `#8f8882` `rgba(255,255,255,.12)` |
| État | `--ok` (sur papier) `--ok-night` (sur nuit) | `#1b7a38` `#4cc777` |
| Contexte (posé par chaque bande) | `--bg` `--fg` `--fg-2` `--fg-3` `--accent` `--rule` `--focus` | voir `.band--*` |
| Familles | `--ff-text` (Inter, axe optique) `--ff-title` (Inter, titres) `--ff-sig` (Unbounded) | chacune avec sa police de repli calée |
| Tailles | `--fs-label` 12 · `--fs-small` 14 · `--fs-ui` 15 (contrôles) · `--fs-field` 16 (champs) · `--fs-body` 17 · `--fs-lead` 18-21 · `--fs-h3` 22-28 · `--fs-h2` 34-64 · `--fs-h1` 54-104 · `--fs-sig` 40-88 · `--fs-num` 88-188 | |
| Graisse Unbounded | `--fw-sig` | 600, la seule |
| Espace (9 pas) | `--s1` ... `--s9` | 4 8 12 16 24 32 48 72 112 |
| Gabarit | `--sec` `--wrap` `--gutter` `--header-h` `--dock-h` | `--s9` (72 px sous 640) · 1200 · `clamp(20px,5vw,80px)` · 64 · 68 |
| Rayons | `--r-photo` `--r-control` `--r-card` `--r-sheet` | 4 10 16 28 |
| Boutons | `--h-sm` `--h-md` `--h-lg` | 36 44 52 |
| Élévations | `--el-1` `--el-2` (papier) `--el-3` (sur nuit) `--el-red` (variante d'`--el-2` sur bande rouge) | |
| Matières | `--lacquer` (bouton laqué) `--band-red` (bande rouge éclairée par le haut) `--grain` (papier seulement) | |
| Durées | `--t-press` `--t-state` `--t-lock` `--t-pose` `--t-trace` | 90 180 320 520 900 ms |
| Courbes | `--e-out` (ce qui entre) `--e-trace` (ce qui se trace) `--e-lock` (le verrouillage) | |

Contrastes mesurés : blanc sur `--red-600` 5,8:1 ; blanc sur le haut de `--lacquer` 4,98:1 ; `--red-400` sur nuit
6,2:1 ; `--red-700` sur papier 6,7:1 ; `--ink-3` sur papier 5,1:1 ; `--on-night-2` sur nuit 9,4:1 ;
`--on-night-3` sur nuit 5,6:1. `--red-500` sur nuit ne fait que 4,1:1 : traits et aplats, jamais du texte.
Sur une bande rouge, tout texte est blanc pur.

Hors jetons, seuls `#fff` et `#000`, les dégradés déclarés dans les jetons de matière et les teintes de lumière
du hero (halo, sol) apparaissent en clair dans la feuille.

Polices de repli : `Inter Fallback`, `Inter Fallback Titre` et `Unbounded Fallback` pointent sur Arial (ou
Liberation Sans, Arimo) avec `size-adjust`. Les largeurs de texte (`max-width`) sont en `em`, pas en `ch` :
un `ch` change avec la police, et un titre changerait de nombre de lignes quand Inter arrive.

## 2. Composants (noms de classes)

Mise en page
- `.wrap` : colonne de 1200 px + gouttières.
- `.band` + `.band--paper` (grain) / `.band--night` / `.band--red` / `.band--tint` : une section. Chaque variante
  pose les jetons de contexte ; les composants lisent `--fg`, `--fg-2`, `--accent`, `--rule`, `--focus`.
- `.band--sheet` : LA couture (marge haute de -28 px, coins hauts de 28 px). Une par page.
- `.band__head`, `.band__head--row` (titre à gauche, lien à droite), `.split` (+ `.split__head`).

Typographie
- `h1` `h2` : Inter 300 (`--ff-title`) ; `<em>` dans un titre = l'UNE expression en gras rouge. `h3` : Inter 600.
- `.label` (+ `.label--plain` sans le carré) : la seule étiquette en capitales (12 px, +0,14em).
- `.lead`, `.small`, `.tnum`, `.price`, `.tel`, `.nowrap`.
- `.sig` : Unbounded, mot-signature (`<em>` = partie rouge). `.num` : Unbounded, grand chiffre (`<small>` = unité).
  `.n` : un chiffre Unbounded dans un titre Inter. `.sqdot` : le point carré rouge (avec l'anneau du O
  seulement après le mot du hero).

Contrôles
- `.btn` + `.btn--primary` (laqué rouge) / `.btn--dark` / `.btn--outline` / `.btn--ghost` (sur nuit) /
  `.btn--paper` (crème, texte rouge : le bouton de l'en-tête) ; tailles `.btn--sm` 36, défaut 44, `.btn--lg` 52 ;
  `.btn--block` ; état `disabled` / `aria-disabled="true"`.
- `.more` (lien fléché), `.link` (lien souligné), `.tag` + `.tag--red` / `.tag--line`.
- `.field`, `.input`, `.field__help`, `.form-msg` (`.is-ok` / `.is-err`), `[aria-invalid="true"]` (filet rouge).
  Focus d'un champ : filet intérieur de 2 px ET contour extérieur du site.
- `.seg` : onglets à deux choix. Son rayon intérieur (`--r-control` moins 3 px) est une exception voulue :
  deux rayons concentriques.

Objets
- `.card`, `.card--raised`, `.card--night`, `.formcard`.
- `.cadre` : petit tirage carré encadré, pour une photo basse définition (`--cadre-max` = largeur native).
- `.lieux` (+ `.lieux--4`) : une rangée de tirages des lieux, légèrement tournés.
- `.photo` : grande photo (source d'au moins 800 px), `--photo-max` = largeur maximale affichée.
- `.marks` : repères d'angle (variables `--m-c`, `--m-arm`, `--m-w`, `--m-off`). L'élément ne doit pas utiliser
  `::after` pour autre chose. Avec `data-lock`, ils se verrouillent à l'entrée à l'écran.
- `.ring`, `.ring-under` : l'anneau SVG (`<circle pathLength="1">`).
- `.frise` (`<i>` par année, `<i class="is-now">` pour l'année en cours), `.frise-legend`.
- `.note` : la note d'un avis, cinq carrés.

Structure (identique sur les six pages)
- `.skip-link`, `.visually-hidden`.
- `.site-header`, `.brand`, `.nav`, `.nav__links`, `.nav__calls`, `.nav-toggle`, `.nav-fallback` (sans JavaScript,
  sous 900 px : lien « Menu » vers les liens du pied) ; états `.nav-open` et `html.nav-lock`.
- `.site-footer` (`#pied`), `.foot-ev`, `.foot-sign` (« Carré. Maison. Depuis 2008. », une fois par page),
  `.foot-cols`, `.foot-brand`, `.foot-restos` (+ `.foot-hours`, les horaires), `.foot-links`, `.foot-legal`.
- `.mobile-bar` (sous 900 px, fixe, 68 px) : le bouton rouge et le bouton d'appel `[data-calls]`, qui ouvre
  `.callsheet` (deux restaurants, deux numéros). `.cookie` (`.is-visible`, `.is-mini`, `.is-away`).

Accueil (`body.page-home`)
- Hero : `.hero`, `.hero__pin`, `.hero__wrap`, `.hero__grid`, `.hero__swap`, `.hero__a`, `.hero__h1`, `.hero__pre`,
  `.hero__word`, `.hero__lead`, `.hero__cta`, `.hero__status` (+ `.dot`, `[data-open]`), `.proof`, `.proof__obj`,
  `.proof__veil`, `.proof__corners`, `.proof__dots`, `.proof__cap`, `.hero__b` ; états `.is-pinned`, `.is-proof`.
- `.maison__grid`, `.linklist` · `.planche`, `.print` · `.commande`, `.chooser`, `.sectors`, `.sector`,
  `.chooser__steps` · `.depuis__head`, `.depuis__age`, `.depuis__grid`, `.restos`, `.resto`, `.hours` ·
  `.avis__grid`, `.avis__score`, `.quote`, `.quote-cite`, `.avis__links`.

Pages intérieures
- `.opener` (+ `.opener--phrase`, `.opener__grid`, `.opener__main`, `.opener__side`, `.opener__h1`, `.opener__say`,
  `.opener__act`, `.opener__calls`) : l'ouverture typographique, sur nuit, avec UN fait.
- Avis : `.wall-pull` (une citation en grand), `.wall` (grille régulière), `.avis-item` (une seule taille de texte),
  `.wall-note`, `.rate`, `.form-aside`.
- Contact : `.facts`, `.restos`, `.maps`, `.mapcard`. Mentions : `.legal`, `.legal__toc`, `.prose`.

Commande et carte (partie 10 de la feuille, `body.page-commander` et `body.page-carte`)
- Ouverture : `.order-hero`, `.stepper`, `.ctx` (ligne de contexte sur téléphone), `.chooser`, `.mode-pick`,
  `.cp-row`, `#cp`, `.cp-msg`, `.sector-pick` (`.is-active` = repères d'angle), `.secteur-info`,
  `.order-nojs`, `.order-fallback` ; états `html.is-located`, `html.order-failed`, `body.order-ready`.
- Feuille : `.order-body`, `.order-layout`, `.order-main`, `.carte-nav`, `.carte-search`, `.cat`, `.items`, `.item`
  (`.is-in` = dans le panier), `.item__add`, `.tarifs-notice`.
- Panier : `.cart-dock`, `.panier`, `.ligne`, `.sugg`, `.cart-bar` (quai sous 900 px), `.drawer-backdrop`.
- Options : `.modal`, `.opt`, `.radios`, `.qty`. Coordonnées : `.checkout`, `.slots`, `.form-grid`, `.recap`.
- Envoi : `.confirm`, `.confirm__say`, `.confirm__actions`, `.ticket-wrap`, `.ticket` (l'heure du ticket, en
  Unbounded à 34 px, est une exception voulue à la règle « un Unbounded par écran »).
- Carte en lecture seule : `.carte-body`, `.chap`, `.items--lecture`, `.item--lecture`, `.carte-fin`.

Attributs lus par les scripts
- `data-open-status` (main.js : statut, pose `data-open="1|0"` sur le parent, ou rien un jour férié avant le soir).
- `data-calls` (main.js : choix du numéro), `data-form` (formulaires), `data-year`.
- `data-age`, `data-frise` (fx.js : âge calculé au 14 février, un carré par année).
- `data-pose`, `data-lock`, `data-frise` : reçoivent `.is-in` à l'entrée à l'écran.
- `data-hero`, `data-hero-b`, `data-hero-b-home` (preuve du hero).
- `data-carte-cats="id,id"` (order.js : remplit un chapitre de `carte.html` en lecture seule),
  `data-tarifs-notice`, `data-carte-note`, `data-mode`, `data-secteur`.

## 3. Règles d'emploi

Unbounded
- Seulement pour un mot-signature (`.sig`, `.hero__word`) ou un grand chiffre (`.num`, `.n`), en graisse 600.
- Une fois par écran, jamais sous 28 px, une douzaine de signes au plus.
- Exceptions déclarées : la signature du pied (elle peut partager le dernier écran de l'accueil avec la note
  « 4,8 ») ; l'heure du ticket de commande.
- Jamais pour un titre courant, un bouton, une étiquette, un prix dans une liste.

Rouge
- Un seul bouton rouge (`.btn--primary`) par écran. L'en-tête porte un bouton crème pour laisser ce rôle à la
  page ; sous 900 px, c'est la barre fixe qui porte le bouton rouge.
- Deux bandes rouges au plus par page. Dans un titre, une seule expression en gras rouge (`<em>`).
- Texte rouge : `--red-700` sur papier, `--red-400` sur nuit, jamais sur une bande rouge.
- Les formulaires s'envoient avec `.btn--dark`. Une ligne déjà dans le panier n'a pas de bouton rouge plein.

Repères d'angle (`.marks`)
- Un état, pas un décor : une photo qui arrive, un objet sélectionné ou ajouté.
- Une fois par écran au plus. Jamais autour d'une carte de texte, d'une section, d'un formulaire.

Anneau et rond
- L'anneau se trace une seule fois par page (accueil : sur la photo du hero ; commande : sur le ticket).
- Le cercle est réservé au O : anneau, année en cours de la frise, pastille de statut. Aucun bouton, aucune
  étiquette en pilule (rayons 4, 10, 16, 28).

Grain : sur papier uniquement. Jamais sur nuit ni sur rouge.

Relief (ne pas aplatir)
- Halo et ombre de contact de la photo du hero, lumière du sol, mot du hero en dégradé clair, couture de feuille
  (`.band--sheet`), bouton laqué (`--lacquer`), bandes rouges éclairées par le haut, panier levé (`--el-2`).

Photos
- Jamais plus large que la source : `--photo-max` ou `--cadre-max` vaut la largeur native ou moins.
- Sources : `assets/img/cadres/` (carree-dessus 380 ; pizzas, raviolis, specialites, salades, comptoir, salle,
  banquette, tables 400 ; pates 285 ; desserts 552), `storefront.jpg` 800, `hero.jpg` 1600 (image de partage).
- Aucun filtre. `alt` : ce qu'on voit, rien d'inventé ; `alt=""` quand le texte voisin dit déjà tout.

Mouvement (« Le Cadrage »)
- CADRER (320 ms, `--e-lock`) : les repères se verrouillent. TRACER (900 ms, `--e-trace`) : l'anneau.
  POSER (520 ms, `--e-out`) : un bloc ou un grand mot se pose. Rien d'autre.
- Hero, bureau (au moins 1024 × 600) : l'écran est épinglé 80vh ; le rond s'assombrit, les quatre coins
  s'allument, « +27 % » remplace le mot. Ailleurs : le même geste se joue une fois au chargement, puis la photo
  retrouve sa lumière.
- L'état de départ n'est masqué que sous `html.fx`, posée par `fx.js` après une initialisation réussie.
  Sans JavaScript, script bloqué ou `prefers-reduced-motion` : tout est dans son état final.

Robustesse
- `html.js` est posée dans le `<head>` ; si `main.js` ne confirme pas (`js-ok`) en 3 s elle est retirée, et
  `main.js` la repose quand il arrive.
- `commander.html` pose `html.is-located` avant le premier rendu (secteur dans l'adresse ou déjà mémorisé) :
  la page ne saute pas quand `order.js` arrive. Si la carte ne se charge pas, `html.order-failed` affiche les
  deux numéros de téléphone.
- Heures : toujours l'heure de Paris, jamais celle de l'appareil. Jours fériés (Moselle : Vendredi saint et
  26 décembre compris) : seul « ouvert le soir » est connu, le midi n'est ni annoncé ouvert ni proposé en ligne.

Micro-typographie française
- Apostrophe ’ ; guillemets « » avec espaces insécables ; espace fine insécable (U+202F) avant `? ! ; %` et dans
  `11 h 30` ; espace insécable avant `:` ; tiret demi-cadratin pour les plages horaires ; trait d'union insécable
  (U+2011) dans Freyming‑Merlebach et Saint‑Avold ; numéros de téléphone avec espaces insécables.

## 4. Vérité du contenu

Rien n'est affirmé qui ne vienne du site d'origine ou de l'arithmétique. Voir la liste des faits et des points
à confirmer dans `README.md`. Trois clés de `assets/data/menu.json` gardent la page honnête tant que le
restaurant n'a pas validé : `tarifs_valides` (« prix indicatifs »), `livraison_validee` (« à confirmer »),
`commande.sms_commande` (pas de SMS proposé vers une ligne fixe).
