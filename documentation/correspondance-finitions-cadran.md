# Finitions du cadran : correspondance vers matière, texture et brillance

Ce document prépare la séparation de la « Finition du cadran » en trois réglages, **Matière**, **Texture** et **Brillance**, proposée dans l’[analyse des réglages](rapport-analyse-parametres.md). Il dit où va chacun des 28 identifiants actuels et à quel niveau de brillance chaque texture reproduit le rendu d’aujourd’hui.

> **Mis en œuvre le 28 novembre 2026.** Modèle dans `src/core/config/dial-finishes.ts`, rendu de la brillance dans `src/render3d/materials.ts` (`applyGloss`), panneau dans `src/core/config/capabilities.ts`. Le lien porte `v` (matière), `w` (texture) et `bk` (brillance). Écart retenu pour la décision 3 : la nacre et l'huile ont leur propre ligne de grille, « Matière du cadran », juste avant « Texture du cadran », plutôt qu'une place en fin de rang des textures, parce qu'une ligne de grille ne règle qu'un seul champ.

## Principe : trois vrais champs, sans compatibilité des anciens liens

**Décision du 28 novembre 2026 : la compatibilité des anciens liens n’est pas une contrainte pendant la refonte.** Le modèle peut donc dire directement ce qu’il veut dire, au lieu de déduire texture et brillance d’un identifiant unique :

```ts
// DialConfig, remplace `finish` ; mêmes champs dans la surface de l’anneau,
// des sous-cadrans et de la réserve
material: 'metal' | 'mother-of-pearl' | 'oil';   // reprend le champ dormant dial.material
texture: DialTexture;                             // 'plain' | 'sunburst' | 'grained' | motifs…
gloss: 'matte' | 'satin' | 'gloss';
```

- `dial.finish` disparaît, ainsi que les lectures d’anciennes valeurs : `fume` et `legacyFume`, `enamel`, `grainRoughness`.
- Le format des liens change de version. Un ancien lien ouvre la montre par défaut avec le message déjà prévu pour les versions non prises en charge.
- La table ci-dessous sert à **convertir le catalogue, les valeurs par défaut et les pilotes**, et à calibrer le rendu : la « brillance de référence » est le niveau qui reproduit exactement l’aspect actuel de chaque texture.

## Les trois axes

| Axe | Valeurs | Ce qui le porte dans le code |
| --- | --- | --- |
| **Matière** | Métal coloré (défaut), Nacre, Huile | `dial.material`. Nacre et huile gardent leur teinte propre (`INTRINSIC_DIAL_COLORS` dans [dial.ts](../src/core/config/dial.ts)), et la couleur saisie reste mémorisée. |
| **Texture** | Uni, Soleillé, Grainé, motifs et guillochés (liste ci-dessous) | `dial.texture`. Taille et profondeur restent dans `grainSize` et `grainDepth`. |
| **Brillance** | Mat, Satiné, Brillant | `dial.gloss`. Ignoré pour la nacre et l’huile. |

Les niveaux sont définis par la **rugosité moyenne** de la surface, valeur que le rendu utilise déjà : Brillant en dessous de 0,2 ou sous vernis, Satiné de 0,2 à 0,6, Mat au-delà de 0,6.

Le fumé et la couleur du bord restent des réglages de couleur. Ils ne changent pas.

## Table de correspondance

Les valeurs de rendu viennent de [materials.ts](../src/render3d/materials.ts) (`dialMaterial`) et de [dial-patterns.ts](../src/render3d/dial-patterns.ts) (`DIAL_PATTERN_SETTINGS`). « Métal » est la métallisation, de 0 (peinture) à 1 (métal nu).

### Surfaces sans motif

| Id actuel | Nom actuel | Matière | Texture | Brillance de référence | Rendu actuel | Remarque |
| --- | --- | --- | --- | --- | --- | --- |
| `matte` (1) | Mat | Métal coloré | Uni | Mat | métal 0, rugosité 0,85 | Finition par défaut du cadran. |
| `lacquer` (8) | Laqué | Métal coloré | Uni | Brillant | métal 0, rugosité 0,30 sous vernis (0,03) | Le vernis est ce qui rend l’uni brillant (décision 1, validée). |
| `enamel` (5) | — | Métal coloré | Uni | Mat | identique à `matte` | Absent du catalogue, sans rendu propre. Supprimé. |
| `sunburst` (2) | Soleillé | Métal coloré | Soleillé | Satiné | métal 0,75, rugosité 0,30, reflets rayonnants | |
| `fume` (9) | — | Métal coloré | Soleillé | Satiné | métal 0,65, rugosité 0,32, dégradé | Ancienne valeur, déjà convertie en soleillé avec fumé ([dial.ts](../src/core/config/dial.ts)). Supprimée avec sa conversion. |
| `grained` (3) | Grainé | Métal coloré | Grainé | Satiné | métal 0,45 à 0,62, rugosité 0,55 à 0,78 avec grains polis à 0,12 | Limite entre satiné et mat. Le code le décrit comme « fond satiné ». À confirmer à l’œil. |
| `iridescent-pearl` (6) | Nacré | Nacre | — | — | métal 0,35 à 0,5, rugosité 0,32, irisation | Texture et brillance propres à la matière, non proposées. |
| `iridescent-oil` (7) | Huile | Huile | — | — | métal 1, rugosité 0,26, irisation | Idem. |

### Motifs (carte de relief et de rugosité)

| Id actuel | Nom actuel | Texture, groupe | Métal | Rugosité (min, max · moyenne) | Brillance de référence |
| --- | --- | --- | --- | --- | --- |
| `guilloche` (4) | Guilloché | Guillochés | 0,72 | 0,23–0,42 · 0,33 | Satiné |
| `guilloche-woven-3` (21) | Tissé 3 brins | Guillochés | 0,72 | 0,25–0,44 · 0,35 | Satiné |
| `guilloche-chevron` (22) | Pointe de Hongrie | Guillochés | 0,74 | 0,24–0,43 · 0,34 | Satiné |
| `guilloche-spiral-diamonds` (23) | Diamants en spirale | Guillochés | 0,80 | 0,19–0,38 · 0,29 | Satiné |
| `guilloche-honeycomb` (24) | Nid d’abeilles | Guillochés | 0,70 | 0,28–0,50 · 0,39 | Satiné |
| `guilloche-rice` (25) | Grain de riz | Guillochés | 0,72 | 0,27–0,47 · 0,37 | Satiné |
| `guilloche-fans` (26) | Éventails | Guillochés | 0,74 | 0,24–0,46 · 0,35 | Satiné |
| `concentric` (12) | Cerclé | Brossés | 0,78 | 0,26–0,42 · 0,34 | Satiné |
| `vertical-brushed` (13) | Brossé vertical | Brossés | 0,76 | 0,30–0,48 · 0,39 | Satiné |
| `circular-brushed` (16) | Brossé circulaire | Brossés | 0,72 | 0,34–0,56 · 0,45 | Satiné |
| `perlage` (27) | Perlage | Motifs | 0,82 | 0,28–0,60 · 0,44 | Satiné |
| `clous-de-paris` (10) | Clous de Paris | Motifs | 0,70 | 0,25–0,45 · 0,35 | Satiné |
| `tapisserie` (17) | Tapisserie | Motifs | 0,64 | 0,28–0,50 · 0,39 | Satiné |
| `waves` (18) | Vagues | Motifs | 0,66 | 0,27–0,49 · 0,38 | Satiné |
| `scales` (19) | Écailles | Motifs | 0,64 | 0,30–0,52 · 0,41 | Satiné |
| `hammered` (14) | Martelé | Motifs | 0,72 | 0,24–0,48 · 0,36 | Satiné, avec un léger vernis (0,25) conservé |
| `topographic` (20) | Topographique | Motifs | 0,30 | 0,55–0,78 · 0,67 | Mat |
| `linen` (11) | Lin | Effets matière | 0,18 | 0,60–0,84 · 0,72 | Mat |
| `leather` (15) | Effet cuir | Effets matière | 0 | 0,72–0,94 · 0,83 | Mat, avec le lustre du cuir conservé |
| `azure` (28) | Azuré | Sous-cadrans seulement | 0,60 | 0,28–0,46 · 0,37 | Satiné |

Le groupement proposé pour la liste des textures est **Uni**, **Brossés** (Soleillé, Cerclé, Brossé vertical, Brossé circulaire), **Guillochés** (7 dessins), **Motifs** (Grainé, Perlage, Clous de Paris, Tapisserie, Vagues, Écailles, Martelé, Topographique) et **Effets matière** (Lin, Effet cuir). L’azuré reste réservé à l’anneau, aux sous-cadrans et à la réserve, comme aujourd’hui.

## Régler la brillance

**Au niveau de référence**, la texture garde exactement ses paramètres de rendu actuels, réglés et validés lors des études précédentes. Le coefficient vaut 1.

**Aux autres niveaux**, une cible de rugosité moyenne s’applique : Mat 0,72, Satiné 0,36, Brillant 0,14. Le mécanisme suit la surface :

| Surface | Mise en œuvre |
| --- | --- |
| Motifs et grainé | Coefficient = cible ÷ moyenne de référence, appliqué à `material.roughness`, qui multiplie déjà la carte de rugosité ([materials.ts:488](../src/render3d/materials.ts:488), à la place de `grainRoughness`). Le relief et l’écart de reflets entre creux et sommets sont conservés. Avec ces cibles, aucune carte ne dépasse 1 (au pire 0,98 pour un perlage mat). |
| Soleillé | Rugosité directe : 0,72, 0,30 (référence) ou 0,14. Les reflets rayonnants sont gardés. |
| Uni | Mat = rendu actuel `matte` (0,85). Brillant = rendu actuel `lacquer`, sous vernis. **Satiné = nouveau rendu** à calibrer, proposé à métal 0, rugosité 0,40, sans vernis. |
| Nacre, huile | Non proposé. |

## Changer de texture ou de matière

- **Changer de texture garde la couleur et le niveau de brillance.** C’est le critère du rapport : un bleu uni satiné devient un bleu guilloché satiné. Les vignettes de la grille montrent chaque texture **au niveau courant**, pour que l’aperçu corresponde à ce qu’on obtient.
- **Valeurs par défaut.** Le cadran par défaut reste uni mat, avec le même aspect qu’aujourd’hui. Les pilotes et les styles du catalogue prennent la texture et la brillance de référence de leur finition actuelle (tableaux ci-dessus).
- **Revenir de la nacre ou de l’huile** vers Métal coloré redonne la couleur, la texture et la brillance laissées, puisque ces champs restent en place pendant qu’une matière à teinte propre est choisie.

## Ce qui disparaît

| Élément | Remplacé par |
| --- | --- |
| `dial.finish` et ses 28 identifiants | `dial.material`, `dial.texture`, `dial.gloss` |
| Curseur « Rugosité » (`grainRoughness`) | Brillance à trois niveaux |
| Lecture de `fume` et `legacyFume` | Texture Soleillé avec fumé réglé (le fumé est déjà un réglage indépendant) |
| `enamel`, sans rendu propre | Rien. L’émail pourra revenir comme matière avec un vrai rendu. |
| Finition `'original'` de l’anneau, des sous-cadrans et de la réserve | Un lien « Comme le cadran » qui reprend matière, texture et brillance |

## Anneau, sous-cadrans et réserve

Ces surfaces partagent déjà la bibliothèque du cadran ([details.ts](../src/core/config/details.ts), [subdials.ts](../src/core/config/subdials.ts)). Elles reçoivent les mêmes trois champs, plus l’azuré comme texture propre. Leur réglage `'original'` devient un vrai lien vers le cadran, qui reprend aussi la brillance.

## Tests

1. **Rendu de référence.** [dial-finish-snapshot.test.ts](../src/render3d/dial-finish-snapshot.test.ts) enregistre le rendu actuel des 28 identifiants dans six cas (clair, foncé, aperçu non raffiné, grain réglé, fumé, fumé avec bord choisi), ainsi que l’empreinte des cartes de relief des 20 motifs. Lors de la refonte, il est réécrit sur les nouveaux champs : chaque texture **à son niveau de référence** doit donner exactement l’instantané actuel de sa finition. Seuls l’uni satiné et les niveaux hors référence sont nouveaux.
2. **Conversion du catalogue.** Chaque style et chaque pilote garde le même aspect après conversion.
3. **Changement de texture.** Uni satiné → guilloché garde `satin`. Nacre → Métal coloré retrouve couleur, texture et brillance.
4. **Contrôle visuel.** Une planche dans `review.html` compare les trois niveaux pour Uni, Soleillé, Grainé, Guilloché, Lin et Martelé, sur un cadran clair et un cadran foncé.

## Décisions à prendre

1. **Le vernis — validé le 28 novembre 2026.** Sur l’uni, **Brillant est le laqué**, il n’existe pas d’uni brillant sans vernis. La ligne affiche « Brillant · laqué ». La brillance reste ainsi à trois crans partout, sans quatrième niveau ambigu. Un réglage de vernis séparé ne serait utile que pour un futur guilloché sous laque translucide (flinqué).
2. **L’uni satiné.** C’est le seul rendu nouveau de cette table. Valeurs à caler à l’œil sur la planche de contrôle.
3. **La teinte perçue.** Le HEX est conservé d’une texture à l’autre, mais l’uni est rendu à métal 0 et la plupart des motifs entre 0,6 et 0,8. Un bleu paraîtra donc plus métallique en guilloché qu’en uni. C’est fidèle à un cadran réel, mais à signaler si le critère « même teinte » est pris au pied de la lettre.
4. **`dial.material`** — réglé par l’abandon de la compatibilité : le champ dormant porte désormais la matière (métal coloré, nacre, huile). Ses anciennes valeurs (émail, pierre, météorite, bois, paille), jamais rendues, sont retirées.
5. **L’aperçu 2D de la grille.** Il montre la texture. La brillance n’apparaît que dans les vignettes 3D et la vue 3D.
