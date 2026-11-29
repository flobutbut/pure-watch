# Capacités des pièces : matière, teinte, texture, brillance, marquages et liens

Cette table est la spécification de référence pour appliquer le modèle de l’[analyse des réglages](rapport-analyse-parametres.md) à toutes les pièces configurables. Elle dit, pour chaque pièce, **quels réglages elle propose, d’où elle peut hériter et ce qui change par rapport à aujourd’hui**. Le cadran est détaillé à part dans la [correspondance des finitions](correspondance-finitions-cadran.md).

**Décision du 28 novembre 2026 : la compatibilité des anciens liens de configuration n’est pas une contrainte pendant la refonte.** Le modèle de configuration et le format des liens peuvent changer librement. Dans ce document, « lien » désigne une relation entre pièces (« Comme le boîtier »), et « lien de configuration » l’adresse partageable.

Un panneau générique lira cette description au lieu de coder chaque pièce dans [ColorPanel.svelte](../src/ui/colors/ColorPanel.svelte), qui traite aujourd’hui 16 pièces une à une en 807 lignes.

## Vocabulaire commun

| Réglage | Valeurs possibles | Règle |
| --- | --- | --- |
| **Matière** | Selon la famille : métal, laque, encre, luminescent, nacre, huile, céramique, carbone, cuir, caoutchouc, tissu | Se choisit en premier, car elle détermine les autres réglages proposés. Absente quand la pièce n’a qu’une matière possible. |
| **Teinte** | Libre (HEX), nuancier (métaux, pigments), intrinsèque (fixée par la matière), automatique (calculée sur le fond) | Une seule ligne : pastille, valeur et source. L’éditeur s’ouvre à la demande, avec le HEX dans « Personnaliser ». |
| **Texture** | Uni, motifs, grains, structures (cuir grainé, maille…) | Taille et profondeur apparaissent avec les textures qui les utilisent. |
| **Brillance** | Mat, Satiné, Brillant | Pour les surfaces colorables. L’encre n’a que deux niveaux : **Mat** et **Vernie** (Brillant). Sur l’uni, Brillant = laqué (décision du 28 novembre 2026). |
| **Finition** | Poli, brossé, sablé, mixte | **Réservé aux métaux.** Le métal fusionne texture et brillance dans un seul geste d’atelier. Ce mot ne s’emploie plus pour une teinte ou une matière. |
| **Traitement** | Noir PVD, patine | Modifie la teinte et la surface d’un métal. Se présente à côté de la finition, pas dedans. |
| **Pigment** | C3, BGW9, C1, Old Radium… | Paire jour et nuit, propre à la matière luminescente. |
| **Marquages** | Texte, encre, accent, graduations | Une ligne par zone imprimée, chacune avec son libellé précis. |

### Les liens

| Lien | Effet | Où il s’affiche |
| --- | --- | --- |
| **Suivre la teinte** | Reprend une teinte en direct. La pièce garde sa texture et sa brillance. | Comme valeur de la ligne Teinte : « Comme le cadran ». |
| **Suivre la matière** | Reprend matière, teinte et finition d’une autre pièce, selon une règle de compatibilité. | En tête du panneau, à la place des lignes qu’il remplace : « Comme le boîtier ». |
| **Automatique** | Calcule la teinte à partir du fond (encres). | Comme valeur de la ligne Teinte. |
| **Copier** | Action, pas un état : fixe la teinte du moment comme teinte libre. | Bouton dans l’éditeur de teinte. |

Un lien actif **remplace** les lignes qu’il pilote par un résumé, comme le design system le fait déjà pour les modes liés. Il ne les grise pas.

## Famille A : grandes surfaces colorables

Partagent la bibliothèque de surfaces du cadran (`finish` + `surface` dans [details.ts](../src/core/config/details.ts)).

| Pièce | Matière | Teinte | Texture | Brillance | Liens | Ce qui change |
| --- | --- | --- | --- | --- | --- | --- |
| **Cadran** | Métal coloré, nacre, huile | Libre, intrinsèque pour nacre et huile | 25 textures regroupées | 3 niveaux | — (source des autres) | La ligne de grille « Finition » devient « Texture ». La brillance remplace le curseur de rugosité. Le fumé reste un réglage de teinte. |
| **Anneau** | Comme le cadran | Libre ou ton sur ton | Comme le cadran, + azuré | 3 niveaux | Suivre la teinte (ton sur ton), suivre la surface (« d’origine ») | Libellés seulement : le comportement existe déjà. |
| **Sous-cadrans et compteurs** | Comme le cadran | Libre, d’origine ou panda (noir, clair) | Comme le cadran, + azuré | 3 niveaux | Suivre la surface du cadran | Les fonds panda deviennent des teintes du nuancier. |
| **Réserve de marche** | Comme le cadran | Fond libre, zone basse libre | Comme le cadran, + azuré | 3 niveaux | Suivre la surface du cadran | Une ligne par zone (fond, zone basse), un seul éditeur ouvert. |
| **Réhaut** | Surface colorable ou métal du boîtier | Libre ou comme le cadran | Uni | Mat (fixe) | Suivre la teinte du cadran, suivre la matière du boîtier | « Assorti au cadran / Matière du boîtier / Couleur libre » devient un lien en tête du panneau, plus une teinte. |
| **Insert de lunette** | Laqué (aluminium et céramique prévus dans le modèle, non proposés) | Libre | Uni | Brillant (fixe) | — | Rien dans cette étape. |
| **Disque de date** | Imprimé | Blanc, noir ou comme le cadran | Uni | — | Suivre la teinte du cadran | « Blanc / Noir / Assorti » devient une ligne Teinte avec deux pastilles et un lien. |

## Famille B : éléments imprimés ou appliqués

Modèle déjà en place pour les chiffres : [material.ts](../src/core/config/material.ts) et [MaterialField.svelte](../src/ui/colors/MaterialField.svelte) (matière, effet, teinte, suivre les index).

| Pièce | Matière | Teinte | Brillance ou finition | Marquages | Liens | Ce qui change |
| --- | --- | --- | --- | --- | --- | --- |
| **Chiffres** | Encre, métal, luminescent | Libre (encre), nuancier métal, pigment | Mat ou vernie, poli ou brossé | Système (arabe, romain), taille, distance (la police reste dans la grille) | Suivre les index, encre automatique | Déjà au modèle. Sert de référence. |
| **Index** | Métal appliqué, laque appliquée, encre, luminescent | Nuancier métal, libre (laque, encre), pigment | Poli ou brossé, mat ou vernie | — | Suivre les aiguilles (nouveau, facultatif) | **Refonte.** La liste actuelle (`INDEX_FINISHES`) mélange appliqué ou imprimé, teinte de métal et laque. Elle passe à `MaterialField`. Les réglages par heure ([IndexOverrides](../src/ui/colors/IndexOverrides.svelte)) reprennent la même ligne. |
| **Piste des minutes** | Encre | Automatique ou libre, accent | Mat | Graduations, accent aux quarts ou au zéro | Encre automatique | Libellés : « Encre » et « Accent » sur deux lignes. |
| **Graduations du réhaut** | Encre | Automatique ou libre, accent | Mat | Échelle, longueur, épaisseur, taille des chiffres | Encre automatique | Idem. |
| **Impressions des sous-cadrans et de la réserve** | Encre | Automatique ou libre | Mat | Inscription de 24 caractères (réserve, échelle en heures) | Encre automatique | Libellés seulement. |
| **Texte du cadran** (marque, seconde ligne) | Encre | Encre du cadran | Mat | Texte, position | Suit l’encre du cadran | **Nouveau** : le rendu et le lien de configuration le prennent en charge, mais aucune saisie n’existe. |

## Famille C : aiguilles

| Pièce | Matière | Teinte | Finition ou brillance | Pigment | Liens | Ce qui change |
| --- | --- | --- | --- | --- | --- | --- |
| **Heures et minutes** | Métal ou laque | Nuancier métal (acier, or, bleui, noir) ou libre (laque) | Poli (métal), brillant (laque) | Oui | Suivre la matière du boîtier (nouveau, facultatif) | **Refonte.** `HAND_FINISHES` (Acier, Or, Acier bleui, Noir, Laqué) devient Matière, puis Teinte. Le dessin reste dans la grille. |
| **Trotteuse** | Métal ou laque | Idem | Idem | — | Suivre la matière des aiguilles (« Comme les aiguilles »), suivre la teinte du cadran (nouveau) | Le raccourci « Couleur du cadran », qui copie aujourd’hui, devient un vrai lien ou une copie, au choix. |
| **Aiguilles des sous-cadrans** | Métal ou laque | Idem | Idem | — | Suivre la matière des aiguilles | Même ligne que la trotteuse. |
| **Aiguille de réserve** | Laque mate | Libre | Mat (fixe) | — | Suivre les aiguilles | Même ligne que la trotteuse. |

## Famille D : métaux du boîtier

| Pièce | Matière | Teinte | Finition | Traitement | Liens | Ce qui change |
| --- | --- | --- | --- | --- | --- | --- |
| **Boîtier** | Acier, titane, bronze, or jaune, or rose, laiton, céramique, carbone | Intrinsèque | Mixte, brossé, poli, sablé (aucune pour céramique et carbone) | Noir PVD, patine | — (source) | `case.finish` se sépare en deux champs, `finish` (mixte, brossé, poli, sablé) et `treatment` (aucun, noir PVD, patine), avec deux lignes de grille. On peut ainsi combiner un traitement et une finition, par exemple un PVD brossé. |
| **Cornes, couronne, poussoirs, fond** | Celle du boîtier | Intrinsèque | Celle du boîtier | Celui du boîtier | Suivent toujours le boîtier | Rien. Résumé « Comme le boîtier » si utile. |
| **Lunette (corps)** | Celle du boîtier | Intrinsèque | Propre ou celle du boîtier | Noir PVD | Suivre la finition du boîtier | `BEZEL_FINISHES` mélange « Suivre le boîtier » et noir PVD : le noir PVD passe en traitement, « Suivre le boîtier » devient un lien. |
| **Réhaut métal** | Celle du boîtier | Intrinsèque | Satiné (fixe) | Noir PVD | Suit le boîtier | Couvert par la ligne de lien du réhaut (famille A). |
| **Boucle** | Celle du boîtier ou métal choisi | Nuancier métal | — | — | Suivre le boîtier | « Teinte de la boucle » au lieu de « Finition ». |
| **Bracelet métal** | Métal | Nuancier métal (acier, or jaune, or rose, noir) | — | — | Suivre le boîtier (nouveau, facultatif) | « Finition du métal » devient « Teinte ». |

## Famille E : bracelets souples

| Pièce | Matière | Teinte | Texture | Liens | Ce qui change |
| --- | --- | --- | --- | --- | --- |
| **Bracelet** | Cuir, caoutchouc, tissu (et métal, famille D) | Libre | Selon la matière : grainé, lisse, rallye, nervuré, tissé, rayé | — | Dans le code, `strap.type` porte la matière et `strap.material` la structure. Les renommer (`material`, `texture`) puisque le format des liens peut changer. |
| **Surpiqûres** | Fil | Libre | — | Suivre la teinte du bracelet (nouveau, facultatif) | Une ligne Teinte, affichée seulement avec le cuir. |

Le cristal reste hors du périmètre. Le traitement antireflet n’est pas une couleur choisie.

## Un nuancier métal unique

Les mêmes noms de métal recouvrent aujourd’hui plusieurs teintes de référence :

| Métal | Boîtier, réhaut ([materials.ts](../src/render3d/materials.ts)) | Aiguilles, index, chiffres ([material.ts](../src/core/config/material.ts)) | Bracelet ([StrapSettings](../src/ui/colors/StrapSettings.svelte)) |
| --- | --- | --- | --- |
| Acier | `#C9CED6` | `#E8EBF0` | `#C9CED6` |
| Or jaune | `#E6C068` | `#D3AA54` | `#D3AA54` |
| Or rose | `#E8B09B` | — | `#D7A08A` |
| Noir | `#1A1C20` (PVD, réhaut) | `#292E35` | `#252A30` |

Il faut un seul nuancier (`METAL_SHADES`) partagé par toutes les familles, pour que « Suivre la matière du boîtier » ait un sens. **Décidé le 28 novembre 2026 : on unifie.** Les aiguilles, index et bracelets en acier ou en or changent légèrement d’aspect. Les teintes de référence se calent sur celles du boîtier, déjà validées dans les études de rendu, puis se vérifient sur la planche des aiguilles.

## Partage entre grille et panneau

- **La grille** porte les choix qui changent l’allure de la montre et méritent une vignette : forme, dessin, matière, texture. Les deux rangées de pastilles existantes (couleur du cadran, couleur de la trotteuse) restent dans la grille. Ce sont les teintes proposées, et la ligne Teinte du panneau ouvre l’éditeur complet de la même valeur.
- **Le panneau** porte les réglages fins : teinte libre, brillance, finition propre, pigment, marquages et liens, toujours dans cet ordre : lien, matière, teinte, texture, brillance ou finition, pigment, marquages, puis dessin et dimensions.

Lignes de grille touchées :

| Ligne | Aujourd’hui | Demain |
| --- | --- | --- |
| `dial-finish` | 25 finitions dans un seul rang | « Texture du cadran », regroupée (Uni, Brossés, Guillochés, Motifs, Effets matière). La nacre et l’huile en fin de rang (décision 3). |
| `case-finish` | 6 valeurs | Deux lignes : « Finition du boîtier » (4 valeurs) et « Traitement » (aucun, noir PVD, patine). |
| `dial-color`, `seconds-color` | Pastilles | Inchangées. |
| Autres | — | Inchangées. Les changements portent sur les panneaux. |

## Le panneau générique

Chaque pièce déclare ses capacités. Le panneau en déduit ses lignes :

```ts
interface PartCapabilities {
  /** Liens proposés, dans l’ordre d’affichage. */
  links?: ({ kind: 'material'; from: PartId } | { kind: 'tint'; from: PartId } | { kind: 'auto' })[];
  materials?: readonly MaterialId[];           // absent : matière unique
  tint?: 'free' | 'shades' | 'intrinsic';      // selon la matière
  textures?: readonly TextureId[];
  gloss?: readonly ('matte' | 'satin' | 'gloss')[];
  finish?: readonly ('mixed' | 'brushed' | 'polished' | 'sandblasted')[];
  treatments?: readonly ('pvd-black' | 'patina')[];
  pigment?: boolean;
  markings?: readonly MarkingId[];             // encre, accent, texte…
}
```

La fonction de capacités reçoit la configuration courante : une matière peut retirer une texture, ou une échelle de réserve ajouter l’inscription. Les règles de compatibilité qui vivent aujourd’hui dans les branches de `ColorPanel` y sont déplacées et testées sans interface.

## Ordre de migration

Chaque étape commence par un **instantané du rendu actuel** des pièces touchées, sur le modèle de [dial-finish-snapshot.test.ts](../src/render3d/dial-finish-snapshot.test.ts). L’instantané sert à repérer les changements **involontaires**. Un changement voulu (nuancier, nouveau niveau de brillance) met l’instantané à jour après contrôle visuel. Les anciens liens de configuration ne sont plus une contrainte.

1. **Socle.** La ligne de teinte compacte dans le design system, le type `PartCapabilities` et le panneau générique, branché d’abord sur une seule pièce simple (la piste des minutes).
2. **Famille A**, avec la brillance du cadran. C’est la seule étape qui change une ligne de grille. **Faite le 28 novembre 2026** : cadran, anneau, sous-cadrans et réserve passent par `PartSettings` ; la grille a deux lignes, « Matière du cadran » et « Texture du cadran ». Le réhaut, l’insert de lunette et le disque de date restent à migrer.
3. **Famille C**, les aiguilles. Instantané préalable de `handMaterial` et `handSteel`. **Faite le 28 novembre 2026** : `hands.finish` devient `hands.material` (métal, laque) et `hands.metal` (nuancier) ; aiguilles et trotteuse passent par `PartSettings` ; nuancier métal unique dans `src/core/config/metals.ts`, déjà appliqué aux aiguilles, aux index appliqués et aux chiffres en métal (seules les teintes d’acier et d’or changent, voir `hand-metal-snapshot.test.ts`). Les aiguilles des sous-cadrans et de la réserve gardent leur réglage propre.
4. **Famille B**, les index, puis le texte du cadran. Instantané préalable du matériau des index et des réglages par heure. **Faite le 28 novembre 2026** : `indices.finish` devient `indices.material` (métal appliqué, laque appliquée, impression) et `indices.metal` (nuancier), y compris heure par heure ; les chiffres en métal prennent tout le nuancier (or rose compris) ; panneau des index par `PartSettings` ; saisie de la marque et de la seconde ligne du cadran (`TextRow`). Le rendu des index est inchangé (instantané).
5. **Familles D et E**, surtout des libellés et le nuancier métal. Instantané préalable de `caseMetal`, de la boucle et du bracelet métal. **Faite le 28 novembre 2026** : `case.finish` (mixte, brossé, poli, sablé) et `case.treatment` (aucun, noir PVD, patine), deux lignes de grille ; rendu des six anciennes finitions inchangé (`case-metal-snapshot.test.ts`), PVD désormais combinable avec toute finition ; lunette et boucle traduites dans ce modèle ; bracelet métal sur le nuancier, libellés « Teinte du métal » et « Teinte de la boucle ». Le choix de finition de la lunette garde son interface actuelle ; `strap.type` et `strap.material` ne sont pas renommés dans le code.

**Après l’étape 5, le 28 novembre 2026** : le réhaut, l’insert de lunette et le disque de date passent aussi par `PartSettings`. Le réhaut garde son profil en tête et ses graduations (longueur, épaisseur, taille des inscriptions) en fin de panneau ; son encre et son accent sont des lignes de teinte, comme ceux de la piste des minutes.

## Décisions à prendre

1. **Le nuancier métal unique — décidé le 28 novembre 2026 : on unifie**, sans conserver l’ancien aspect des liens existants.
2. **« Finition » réservée aux métaux.** Les textes de l’interface qui l’emploient pour autre chose (cadran, aiguilles, bracelet métal, boucle) sont renommés.
3. **Nacre et huile.** Elles sont des matières dans le modèle. Faut-il une ligne de grille à trois valeurs, ou les garder en fin de rang des textures ? Je recommande la fin de rang : une ligne pour trois choix coûte plus qu’elle n’apporte.
4. **Les liens nouveaux marqués « facultatif »** (aiguilles comme le boîtier, trotteuse comme le cadran, index comme les aiguilles, surpiqûres comme le bracelet) ne sont pas nécessaires au modèle. À garder pour une deuxième passe si le socle suffit.
5. **L’insert de lunette.** Le modèle prévoit déjà aluminium, céramique, saphir et acier gravé, mais rien ne les rend. Hors périmètre tant qu’il n’existe pas de rendu distinct.
