# Logo modernisé — piste 1

La piste fidèle validée par l’utilisateur remplace le logo dans les sept en-têtes du site et le composant natif `WhitelistHero` (accueil et carte). Le O rouge incliné à double ruban, l’apostrophe, le mot « cadre » arrondi et la signature « pizzas & pâtes » sont conservés.

Le logo horizontal est une image PNG RGBA de 945 × 416 pixels, avec un vrai canal alpha. Après les essais de génération non retenus, l’utilisateur a autorisé le détourage direct du fichier validé. Le fond brun a été retiré, y compris les espaces entre les rubans du O et les contreformes des lettres. Les pixels intérieurs sont conservés ; les contours anticrénelés ont été décontaminés pour éviter un halo brun. Le fichier reste une image matricielle, pas un logo vectoriel.

- Site : `web/assets/img/logo-transparent.png`, largeur 168 px sur grand écran et 136 px sur mobile, soit environ 15 % de plus. Le logo peut rétrécir sur les plus petits écrans pour garder les boutons accessibles. Les hauteurs d’en-tête sont réservées à 74/60 px, hors marges, pour éviter de couvrir le début du contenu.
- Contraste : `logo-transparent-encre.png` conserve le symbole rouge avec des lettres foncées sur les sections crème. Le script détecte le fond sous l’en-tête ; l’ouverture du menu rétablit les lettres crème. Sur le cadre rouge du pied de page, un filtre blanc conserve la lisibilité. Aucune plaque n’est utilisée en affichage normal.
- Icônes web : `favicon-moderne-32.png` et `apple-touch-icon-moderne.png` (180 px). Nouvelles URL pour éviter l’ancienne icône en cache.
- Application : `ios/Assets.xcassets/WhitelistLogo.imageset/logo.png`, même PNG transparent, affiché à 156/180 points, proportions et couleurs conservées ; libellé VoiceOver enrichi. Espacement compatible avec une largeur d’écran de 320 points.
- Icône iOS : `ios/Assets.xcassets/AppIcon.appiconset/AppIcon.png`, 1024 × 1024 pixels, RVB sans canal alpha. Le symbole O et son apostrophe sont isolés pour le petit format, sur fond brun. iOS applique lui-même son masque.

## Vérification

Le logo et les icônes sont référencés sur les sept pages. Contrôle visuel du site sur ordinateur et mobile ; à 320 px, ni débordement horizontal ni chevauchement entre le logo et les actions. Le changement de variante a été vérifié sur la section crème de la page compte et à l’ouverture du menu. Syntaxe de `main.js` vérifiée avec Node. Les onze catalogues d’images iOS ont été lus sans ressource manquante. Le PNG natif correspond exactement au fichier du site et du kit de marque : 316 731 pixels entièrement transparents, 66 490 opaques et 9 899 intermédiaires ; coins transparents.

Cette modification porte sur les ressources de marque et leur disposition. Les validations de sécurité antérieures sont documentées dans `AUDIT-SECURITE.md`. Compilation iOS et rendu natif à valider sur Mac/Xcode ; l’aperçu HTML fourni séparément est une maquette, pas une capture d’un simulateur.

## Provenance

Logo horizontal : proposition 1 approuvée, créée avec l’outil intégré `imagegen`. Son prompt est fourni dans `modernisation-logo/NOTES-DESIGN.md` à côté du projet. Le détourage final est une opération directe et déterministe autorisée par l’utilisateur, sans nouvelle génération du dessin. Master transparent 1890 × 832 dans `modernisation-logo/assets/logo-transparent-master.png`. Icône : adaptation créée avec l’outil intégré ; aucun appel au CLI. L’icône iOS conserve son fond opaque, requis par ce format de plateforme.

### Prompt de l’icône

```text
Use case: logo-brand. Asset type: square iOS app icon and website favicon based on the approved attached O’Cadre logo. This is an adaptation of the approved mark for very small icon sizes. Keep EXACTLY the red tilted double-ribbon O with its distinctive inner hooked end and small separate red apostrophe from the approved image. Use only that symbol, no letters, no descriptor, no other graphics. Center the O and apostrophe as one balanced unit on a perfectly flat solid dark brown #241a18 square background. Red #e0211a. NO rounded square silhouette or frame (iOS supplies the mask), NO gradient, texture, shadow, lighting, 3D, gloss, noise or mockup. Mark occupies about 76 percent of the square with ample safe space on all sides. Crisp flat solid fills with smooth edges, professional brand icon. Opaque full-bleed square, 1024x1024.
```
