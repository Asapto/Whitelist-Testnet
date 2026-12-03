# O'Cadre : le site, version 6 « Le Fil »

Site statique en HTML, CSS et JavaScript (aucune dépendance, aucun build) des restaurants pizzerias
**O'Cadre** : Forbach, Freyming-Merlebach (Betting), Saint-Avold.

## Ce qu'est la v6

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
| `commander.html` | Commande sans inscription : secteur, carte avec options, panier, créneau, coordonnées, ticket à annoncer par téléphone |
| `carte.html` | La carte par famille, en lecture seule (mêmes données que la commande) |
| `avis.html` | Note moyenne, avis repris mot pour mot, formulaire d'avis |
| `contact.html` | Demande de devis, horaires, trois secteurs, deux plans, questions |
| `mentions-legales.html` | Mentions légales, hébergeur, droits d'auteur, images de synthèse, confidentialité |

## Structure

```
index.html, carte.html, commander.html, avis.html, contact.html, mentions-legales.html
assets/
  css/ocadre.css   # LA feuille du site (une seule, treize sections, sommaire en tête)
  js/main.js       # capsule et menu, statut ouvert / fermé (heure de Paris), choix du numéro à appeler,
                   # filtres, formulaires, note « données », année
  js/fx.js         # mouvement, facultatif : sans lui tout reste lisible et immobile
  js/order.js      # commande (secteur, carte, options, panier, créneaux, ticket) et carte en lecture seule
  data/menu.json   # carte, prix, options, secteurs, horaires, réglages de commande
  img/logo.png     # le logo : jamais redessiné, recoloré ni déformé
  img/cadres/      # photos du restaurant, à leur taille native
  img/3d/          # images de synthèse (WebP) : scènes en paires jour / fil, découpes d'ingrédients
  img/hero.jpg (image de partage), favicon-32.png, apple-touch-icon.png
docs/
  SYSTEME.md       # le système de design
  RENDUS.md        # inventaire des rendus 3D, alignement des paires, limites
  blender/         # scripts qui fabriquent les rendus
```

`carte.html` n'a pas sa propre liste de plats : chaque chapitre porte `data-carte-cats` et `order.js` y
écrit les lignes de `menu.json`, sans prix ni bouton.

## Ce qui ne doit pas être publié

Publier les six fichiers `.html` et le dossier `assets/`, rien d'autre. **Ne pas mettre en ligne** :

- `CLAUDE.md` : notes de travail internes (préférences du propriétaire, références). Ce fichier n'a pas
  été modifié pendant la v6 ;
- `README.md` et tout le dossier `docs/` (dont les scripts Blender) ;
- le dossier `.git`.

## Commande en ligne

Le fonctionnement est celui de la v5 ; seul l'habillage a changé. Tout est piloté par
`assets/data/menu.json` :

- `tarifs_valides` (`false`) : la carte et les prix sont **indicatifs**, la page l'écrit. Mettre les
  vrais prix, puis passer à `true`.
- `livraison_validee` (`false`) : frais, minimum et seuil de gratuité ne sont ni affichés ni appliqués ;
  le panier dit « À confirmer ».
- `commande.sms_commande` (`false`) : la page propose l'appel et la copie du ticket.
- `commande.endpoint` (vide) : rien n'est envoyé par le site. Le client annonce sa commande par
  téléphone ; la page ne dit jamais qu'elle est partie ou reçue.
- Saint-Avold n'a pas d'adresse : la page écrit « secteur desservi » et « lieu de retrait à confirmer ».

Le panier et le secteur sont gardés dans le navigateur (`localStorage`, clé `ocadre-order`) ; la
dernière commande préparée reste affichée si la page est rechargée (`sessionStorage`,
`ocadre-last-order`, trois heures au plus). La note « données » se souvient d'avoir été fermée
(`ocadre-cookies-ok`).

Ajouté en v6, sans changer les `id`, les clés ni le format de `menu.json` : un message sous chaque champ
fautif (avec un texte propre au numéro de téléphone), l'annonce des retraits et des quantités pour les
lecteurs d'écran, le focus posé sur le titre de la carte au retour depuis les coordonnées.

## Formulaires à brancher

Les formulaires d'`avis.html` et de `contact.html` portent `action="#"` : `main.js` n'envoie rien et le
dit au visiteur, avec les deux numéros. Renseigner l'adresse d'un script serveur dans `action` pour que
`main.js` envoie les champs en `POST`.

## Services tiers

Polices : Google Fonts (Geist, Geist Mono). Plans de `contact.html` : Google Maps. Aucun cookie
publicitaire ni mesure d'audience.

## Aperçu local

```
python3 -m http.server 8831 --bind 127.0.0.1
```

puis ouvrir <http://127.0.0.1:8831/>.

## Limites connues

- **Vérifié avec Chromium seulement.** Safari, Firefox et un vrai téléphone restent à tester, ainsi que
  les lecteurs d'écran. Le rendu en couleurs forcées et à l'impression est écrit, pas revu à l'œil.
- Les images de synthèse sont des illustrations, pas des photos des plats. En zoom, la mozzarella fondue
  et les lamelles de champignon de la pizza restent simplifiées ; détail dans `docs/RENDUS.md`.
- Les photos du restaurant sont celles du site d'origine, petites : elles ne sont jamais agrandies.
- **Bouton « retour » du navigateur pendant la commande** : les étapes ne sont pas inscrites dans
  l'historique. « Retour » quitte donc la page au lieu de revenir à l'étape précédente (le panier, lui,
  est conservé). Comportement hérité de la v5, laissé tel quel.
- Les coordonnées saisies à l'étape 3 ne sont pas conservées si la page est rechargée avant la fin.
- Au premier passage sur téléphone, la note « données » recouvre le bas du premier écran jusqu'à ce
  qu'on la ferme.
- Sans JavaScript, la commande et les formulaires renvoient vers la carte et les deux numéros.
- Les scripts Blender copiés dans `docs/blender/` n'ont pas été relancés depuis cet emplacement.

## Pour les propriétaires

À fournir ou à confirmer :

1. **La vraie carte et les vrais prix**, puis `tarifs_valides: true`.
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
