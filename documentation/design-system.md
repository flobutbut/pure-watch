# Design system

L'interface d'Épure repose sur une petite base commune : des jetons, un bouton, un panneau.
Tout nouvel élément d'interface part de là plutôt que de redéfinir ses propres valeurs.

## Jetons (`src/app.css`)

| Famille   | Jetons                                                                                  | Usage                                                              |
| --------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Arrondis  | `--radius-xs` 4 px · `--radius-s` 10 px · `--radius-m` 14 px · `--radius-l` 22 px · `--radius-pill` | touches, boutons, groupes et cartes, panneaux, pilules             |
| Texte     | `--text-3xs` 8 px · `--text-2xs` 9 px · `--text-xs` 10 px · `--text-s` 11 px · `--text-m` 12 px · `--text-title` 19 px | aides, sur-titres, légendes, libellés, texte courant, titres       |
| Contrôles | `--control-height` 40 px                                                                | hauteur minimale d'une cible tactile                               |
| Teintes   | `--ink`, `--ink-soft`, `--ink-faint`, `--veil` | encre pleine, textes secondaires, repères inactifs, voile ; fixés par l'ambiance (cadran) puis par les panneaux |

Les teintes dérivées (contours, fonds légers) se calculent dans chaque composant avec
`color-mix()` à partir de `currentColor` ou de `--ink` : une variable déclarée sur `:root`
figerait l'encre de la page et ignorerait celle des panneaux.

### Lisibilité sur toutes les couleurs de cadran

La couleur du cadran fixe le fond et le ton (clair ou sombre) de toute l'interface
(`src/ui/ambience.ts`). Quelle que soit la couleur choisie :

- l'encre pleine et `--ink-soft` lisent à **4,5:1** au moins sur le fond, `--ink-faint` à
  **3:1** ;
- le ton suit la clarté du cadran, sauf quand l'encre retenue lirait mal : un orange ou
  un magenta vifs passent alors en ton clair ; les rares teintes que ni l'une ni l'autre
  encre ne lit assez s'éloignent légèrement de l'encre ;
- les panneaux gardent deux tons fixes ; leur `--ink-soft` (66 % d'encre) lit à 4,8:1 au
  moins.

Un texte secondaire prend `color: var(--ink-soft)`, jamais une opacité : l'opacité ne
connaît pas le fond. `src/ui/ambience.test.ts` balaie le nuancier RAL et l'espace des
couleurs pour tenir ces seuils.

Les tailles de glyphes (×, ↺, chiffres d'aide) et les cercles (`50%`) restent hors échelle.

## Couches CSS

`app.css` déclare `@layer base, kit;` :

- `base` : le vocabulaire commun des panneaux (police et couleur héritées, anneau de focus) ;
- `kit` : les composants du design system (`Button`, `SettingRow`, `SettingGroup`…) ;
- hors couche : les règles propres à chaque composant, qui l'emportent toujours. Un parent
  ajuste la mise en page d'un bouton avec `:global(.button)` (largeur, colonne, alignement)
  sans jamais en redéfinir l'apparence.

## Composants (`src/ui/kit`, `src/ui/sheet`)

### `Button`

| Variante  | Apparence                         | Exemples                                                    |
| --------- | --------------------------------- | ----------------------------------------------------------- |
| `control` | contour sur fond léger (défaut)   | finitions, matières, luminescence, écriture des chiffres, capture |
| `primary` | plein, à l'encre                  | Copier le lien, Copier le prompt                            |
| `quiet`   | sans contour, fond au survol      | onglets de la fiche, réglage de la lunette, Plus d'options  |

- `size="compact"` : 36 px de haut, pour les barres d'onglets et la commande de lunette.
- État choisi : `chosen`, ou à défaut `aria-pressed` / `aria-selected` — un seul rendu
  (contour et anneau à l'encre, fond à 12 %) dans toute l'interface.
- Désactivé : opacité 0,45. Occupé (`aria-busy`) : curseur d'attente.

### `RestoreButton`

« ↺ Rétablir », au pied des panneaux de réglage (couleurs, dimensions).

### `SegmentedControl`

Deux à quatre **modes exclusifs** aux libellés courts, côte à côte dans un même rail
(contour et fond légers, `--radius-m`). Le segment choisi reprend le rendu « choisi » de
`Button` ; les segments se partagent la largeur à parts égales.

- Sémantique `radiogroup` / `radio` + `aria-checked` : une seule tabulation pour le groupe,
  ←/→ (ou ↑/↓), Début et Fin changent le choix sans faire défiler la grille derrière.
- `label` donne le nom accessible ; un libellé visible se pose au-dessus avec
  `.section-label`.
- Exemples : Automatique / Couleur libre, Arabes / Romains, Sans insert / Luminescent,
  Hériter / Personnaliser, jonction des cornes, repères accentués du réhaut.

### `RangeField`

Curseur partagé par les panneaux Boîtier, Lunette, Aiguilles, Bracelet et les réglages
fins des détails et index (via `DetailRange`). Une même ligne associe libellé, valeur
avec unité, curseur natif et aide facultative. `display` permet un affichage en mm,
en pourcentage ou une valeur calculée ; `ariaLabel` distingue les commandes de
même nom, et l’aide est reliée au curseur par `aria-describedby`.

Le panneau Boîtier utilise quatre vues : Taille (dimensions), Forme (silhouette),
Profil (dessus, dessous, pointes) et Détails (arêtes, protections, perçages). Ses
dessins d’attaches sont regroupés dans Forme, sans ligne Cornes séparée. Ses
onglets occupent le snippet `toolbar` de `Sheet` et restent visibles pendant le
défilement. Le profil affiche les courbes et le plan de référence du dessous ;
le mode « Aligné sur le boîtier » impose ce plan à la géométrie.

Les dimensions physiques du boîtier gardent `MagneticRange`, avec leurs crans de
valeur standard et leur saisie numérique. Les formes et traitements de surface
utilisent `ChoiceGroup` ; les onglets restent des `SegmentedControl`.

### `Checkbox`

Une **option isolée** que l'on coche ou non, à côté d'un texte qui la nomme : « Ne plus afficher
ce message ». La case native reste dans le flux (clavier, lecteurs d'écran, libellé cliquable) ;
la case dessinée prend les tons de l'encre : contour à 40 % de `currentColor`, fond plein
`--ink` et coche `--veil` une fois cochée, `--radius-xs`, 18 px, cible à `--control-height`.
Anneau de focus à l'encre, désactivée à 0,45 comme `Button`.

```svelte
<Checkbox bind:checked={hideWarning}>Ne plus afficher ce message</Checkbox>
```

Deux à quatre modes exclusifs restent une `SegmentedControl`, et un choix parmi plusieurs
options, un `ChoiceGroup`.

### `SettingRow` et `SettingGroup`

La **ligne de réglage** : la forme de tout réglage d'une pièce dans un panneau.

- **Au repos**, une ligne : libellé à gauche, puis pastille facultative (`swatch`, `metal`),
  valeur active et chevron à droite. La valeur se lit telle quelle : « Encre du cadran »,
  « Les quatre quarts · Rouge », « Satiné ».
- **Ouverte**, l'éditeur du réglage s'affiche juste en dessous (`children`), groupé et nommé
  par le libellé. Le bouton porte `aria-expanded` et `aria-controls`.
- **Sans éditeur**, la ligne est fixe : elle montre une valeur imposée (teinte d'une matière,
  texture unique) sans rien proposer.
- **Dépliée** (`fold={false}`), la ligne montre son libellé, puis son éditeur en permanence,
  sans chevron. La valeur à côté du libellé est omise quand l'éditeur la montre déjà.
- **Liée** (`linked`), la ligne commande la suivante (une matière et sa teinte) : pas de
  séparateur entre les deux, elles se lisent comme un seul bloc.
- Dans un `SettingGroup`, **une seule ligne repliable est ouverte à la fois** : ouvrir une
  ligne referme la précédente, pour qu'un éditeur ne repousse pas les autres réglages loin
  sous la montre.

#### Séparateurs

**Un seul trait entre deux réglages, toujours sous la ligne.** Chaque ligne (`SettingRow`,
`TextureRow`, `TextRow`, `RangeRow`) trace son trait en bas ; un `SettingGroup` trace le trait
du haut de sa liste. Une section de dessin qui suit des lignes (graduations du réhaut,
dimensions, impressions des sous-cadrans, réglages heure par heure) **ne trace pas de trait
au-dessus d'elle** : le bas de la ligne précédente la sépare déjà, son titre suffit. Une ligne
liée (`linked`) n'a pas de trait : elle forme un bloc avec la suivante.

Un réglage sans objet disparaît au lieu d'être grisé : sur le profil fin du réhaut, qui ne
porte pas de graduations, la section Graduations ne garde que la phrase qui dit pourquoi.

#### Replier ou déplier

**Un réglage ne se replie que s'il le faut.** Replier coûte un geste et sépare le réglage de
ce qu'il commande ; on ne le fait que quand l'éditeur prendrait trop de place.

| Réglage | Forme |
| --- | --- |
| Choix court : jusqu'à quatre options, brèves (Métal / Laque, Mat / Satiné / Brillant) | Déplié, `SegmentedControl` |
| Nuancier : jusqu'à huit pastilles (teinte du métal, teinte de la boucle) | Déplié, rangée de pastilles, nom de la teinte choisie à côté du libellé |
| Curseur seul (fumé) | Déplié |
| Texture (carrousel d'aperçus) | Dépliée : le libellé et les flèches sur la même ligne |
| Texte saisi, avec sa police | Déplié : libellé et flèches, champ, puis les cartes des polices |
| Choix long, teinte (`TintRow`) | Replié |

La règle vit dans les composants, pas dans les panneaux : `ChoiceRow` se déplie d'elle-même
selon ses options (`unfoldedChoice`) ; `RangeRow`, `TextureRow` et `TextRow` sont toujours
dépliées. Une matière courte reste juste au-dessus de la teinte qui en dépend, sans
séparateur (`linked`, posé par `PartSettings`) : Métal / Laque, puis le nuancier métal ou la
couleur de la laque.

Un libellé **n'apparaît qu'une fois** : un carrousel dans une ligne prend le libellé de la
ligne pour titre (`heading`), sur la même ligne que ses flèches.

```svelte
<SettingGroup>
  <SettingRow label="Brillance" value="Satiné">
    <SegmentedControl label="Brillance" value={gloss} options={glossOptions} onchange={setGloss} />
  </SettingRow>
  <SettingRow label="Texture" value="Uni" />
</SettingGroup>
```

### `ChoiceRow` et `RangeRow`

Deux `SettingRow` toutes faites, pour les réglages qui ne sont pas des teintes :

- **`ChoiceRow`** : un choix court se déplie en `SegmentedControl` ; un nuancier (`swatch`
  sur les options, reflet métallique avec `metal`) se déplie en rangée de pastilles rondes ;
  un choix plus long se replie, avec la valeur choisie au repos et un `ChoiceGroup` (ou des
  boutons à pastille) ouvert. `summary` remplace la valeur lue quand elle dit plus que
  l'option (« Brillant · laqué » sur un uni). Exemples : matière, brillance, surface
  « Aspect d'origine / Personnalisée », teinte du métal.
- **`RangeRow`** : un curseur seul, toujours déplié (libellé, valeur, curseur). Exemple : le
  fumé.

### `TextRow`

Une ligne de texte saisi, toujours dépliée : le libellé, puis un champ limité à `maxLength`
caractères, avec le compte (« Aucun texte » en indication s'il est vide). Entrée valide le
panneau, comme le champ HEX. Avec `font`, la ligne porte aussi la police du texte : le
libellé et les flèches sur la même ligne, le champ, puis les cartes des polices (« Aa » dans
chaque police, `MarkerPreview`). Exemples : marque et seconde ligne du cadran, avec les
mêmes polices que les chiffres ; inscription de la réserve de marche, sans police.

### `ChoiceGroup`

Au-delà de quatre options, ou quand une option porte un aperçu (pastille de finition,
pigment), les choix restent des boutons `Button` avec `aria-pressed`, regroupés sous un
libellé et renvoyés à la ligne. Exemples : forme et finition de la lunette, dessin des index,
heures des index (quatre colonnes). Aucun menu déroulant.

### Ligne de teinte : `TintRow` (`src/ui/colors`)

**Toute teinte d'un panneau de pièce est une `TintRow`** : une `SettingRow` dont l'éditeur est
`ColorField`.

- **Au repos** : libellé de la zone (« Encre », « Accent »), pastille de la teinte rendue, et sa
  source (« Encre du cadran ») ou, en teinte libre, son nom (« Rouge carmin »).
- **Ouverte**, dans cet ordre :
  1. pour une zone qui ne s'applique qu'à certains repères (`placement`), le choix de ces
     repères ; « Aucun » masque la teinte ;
  2. les sources, chacune une seule fois, puis « Couleur libre » (`SegmentedControl`) ;
  3. en couleur libre : les teintes proposées, sans titre, la dernière pastille (un
     arc-en-ciel) étant **« Personnaliser »**, qui déplie au même endroit les couleurs
     récentes, le spectre, la teinte, le nom avec sa référence RAL et le champ HEX.
     « Personnaliser » reste ouvert d'une fois sur l'autre, et s'ouvre de lui-même quand la
     teinte n'est pas une teinte proposée.
- Passer d'une source à « Couleur libre » part de la teinte rendue : la montre ne change pas
  d'un coup.

Dans un panneau de pièce, `TintRow` n'est pas appelée à la main : `PartSettings` la crée à
partir des capacités de la pièce (ci-dessous).

### Ligne de texture : `TextureRow` (`src/ui/colors`)

La texture d'une surface de cadran, toujours dépliée : le libellé et les flèches sur la même
ligne, puis le carrousel des textures, chacune en aperçu rond (`FinishPreview`) dans la matière, la teinte et la brillance
courantes, puis la taille et la profondeur du motif choisi, s'il en a. Les noms viennent du
catalogue (`dialTextureName`, `src/ui/colors/texture-names.ts`).

### Éditeur de teinte : `ColorField` et `ColorPicker` (`src/ui/colors`)

`ColorField` est **l'éditeur** d'une `TintRow`, et seulement cela : aucun panneau ne pose un
`ColorField` ni un `ColorPicker` directement. La ligne porte le libellé ; l'éditeur montre,
dans cet ordre :

1. une `SegmentedControl` des sources : d'abord les couleurs qui en suivent une autre
   (« Automatique », « Encre du cadran », « Comme les aiguilles », « Matière du boîtier »),
   en dernier « Couleur libre » (`CUSTOM`) ;
2. en couleur libre seulement :
   - les couleurs d'autres éléments de la montre à reprendre d'un geste (`matches`), en
     boutons `compact` précédés de leur pastille ;
   - le `ColorPicker` : teintes proposées, puis la pastille arc-en-ciel « Personnaliser »
     (couleurs récentes, spectre, curseur de teinte, nom et référence RAL, champ HEX).

Une source liée **masque** le sélecteur au lieu de le griser. Sans sources, l'éditeur se
réduit au sélecteur (couleur toujours libre). Le sélecteur natif du système n'est pas
utilisé.

### Réglage de matière : `MaterialField` (`src/ui/colors`)

Une **matière** décrit la substance d'un petit élément imprimé ou appliqué — d'abord les
chiffres. Elle ne se confond pas avec la **texture** d'une grande surface (soleillé,
guilloché, azuré…), qui se choisit dans une `TextureRow`.

Le catalogue vit dans `src/core/config/material.ts` (trois axes, schéma du lien, résolution)
et le rendu dans `MaterialLibrary.printed` : un seul endroit pour ajouter une matière.
Le réglage suit toujours cet ordre :

1. un libellé (`.section-label`) ;
2. s'il existe, le mode qui suit un autre élément (« Comme les index ») ou
   « Personnalisée », en `SegmentedControl` ; suivre **masque** le reste ;
3. la **matière** : Encre / Métal / Lumineux, en `SegmentedControl` ;
4. l'**effet** de cette matière, en boutons avec pastille : Mat ou Vernis en relief pour
   l'encre, Poli ou Brossé pour le métal (le luminescent n'en a pas) ;
5. la **teinte** : le `ColorField` du panneau pour l'encre (passé en `ink`), les teintes de
   métal (Acier, Or, Acier bleui, Noir) ou les pigments luminescents, avec l'aperçu
   nocturne.

`MaterialSwatch` dessine la pastille : reflet pour le vernis et le poli, stries pour le
brossé, moitiés jour et nuit avec un halo pour le luminescent. Changer de matière repart
de ses valeurs par défaut, en gardant la teinte de métal et le pigment déjà choisis.

```svelte
<MaterialField
  label={t().material.numerals}
  value={details.numerals ?? {}}
  resolved={numeralMaterial(watch)}
  follow={t().material.followIndices}
  ink={elementColor}
  {night}
  {onnight}
  onchange={(numerals) => (details = { ...details, numerals })}
/>
```

### Nuancier métal : `METAL_SHADES` (`src/core/config/metals.ts`)

**Toute teinte de métal vient du nuancier** : acier, or jaune, or rose, acier bleui, noir.
L'acier et les ors sont ceux du boîtier ; une pièce ne redéfinit pas sa propre teinte d'acier
ou d'or. La finition (poli, satiné) distingue les surfaces par la rugosité, pas par la teinte.
Aiguilles, index appliqués, chiffres en métal et bracelet métal s'y réfèrent, avec les mêmes
noms (`settings.metals`). Le boîtier sépare sa **finition** (mixte, brossé, poli, sablé : la
rugosité) de son **traitement** (noir PVD, patine : la teinte).

### Panneau de pièce : `PartSettings` et capacités

Un panneau de pièce ne se code plus pièce par pièce. Chaque pièce **déclare ses capacités**
dans `src/core/config/capabilities.ts` (sans interface, testé à part), et `PartSettings`
(`src/ui/colors`) en déduit ses lignes. Spécification de référence :
[capacités des pièces](capacites-pieces.md).

**Ordre canonique des sections** (`SECTION_ORDER`), le même dans tous les panneaux :

| Section | Contenu | Exemple |
| --- | --- | --- |
| `link` | Le lien qui remplace d'autres réglages | « Comme le boîtier » |
| `material` | La matière, qui décide des réglages suivants | Métal, laque, encre |
| `tint` | La teinte propre de la pièce | Teinte du fond |
| `texture` | Le motif ou le grain, avec taille et profondeur | Guilloché |
| `gloss` | La brillance, ou la finition pour un métal | Satiné, brossé |
| `pigment` | La paire jour et nuit du luminescent | C3 |
| `marking` | Une ligne par zone imprimée | Encre, accent |
| `design` | Le dessin et les dimensions propres à la pièce | Graduations, position |

- Le **choix de la ligne de grille** (carrousel), ou les réglages qui décident de la forme de
  la pièce (anneau, complication), ouvre le panneau, dans le snippet `lead`.
- Les **lignes** suivent, rangées par section, dans **un seul** `SettingGroup` : ouvrir une
  ligne referme celle qui l'était, d'une section à l'autre. Les sections n'ont pas de titre :
  l'ordre suffit, et la plupart ne comptent qu'une ligne.
- Le **dessin** propre à la pièce ferme le panneau, dans le snippet `design`.

**Types de réglage** (`Setting`), et la ligne qui affiche chacun :

| Type | Ligne | Exemples |
| --- | --- | --- |
| `tint` | `TintRow`, ou `SettingRow` fixe si la matière impose sa teinte (`fixed`) | Couleur du fond, encre, accent, bord du fumé |
| `choice` | `ChoiceRow` (dépliée si courte), libellés tirés de `settings[vocabulary]`, pastilles si `swatches` | Matière, brillance, surface d'une zone, teinte du métal |
| `range` | `RangeRow` (dépliée) | Fumé |
| `texture` | `TextureRow` (dépliée), avec ses curseurs de motif | Texture du cadran |
| `text` | `TextRow` (dépliée), avec sa police (`font`) | Marque, seconde ligne du cadran |

`PartSettings` reçoit et rend une configuration entière (`onchange(config)`). Le panneau qui
l'héberge garde l'aperçu, « Rétablir » et l'enregistrement à la fermeture.

**Ajouter une pièce** :

1. l'ajouter à `CAPABLE_PARTS`, et décrire ses réglages dans `partCapabilities` : type,
   section, valeur, options ou sources, teinte rendue, repères éventuels ;
2. écrire ses changements dans `setTint`, `setPlacement`, `setChoice` et `setRange` ;
3. ajouter les libellés dans `settings` (`src/core/i18n/messages.ts`, en français et en
   anglais) ;
4. dans le panneau, remplacer ses branches propres par `PartSettings`, avec son carrousel en
   `lead` et son dessin en `design` ;
5. tester ses capacités dans `capabilities.test.ts`, et son rendu par un instantané s'il
   change.

Pièces migrées : la **piste des minutes** (`chapterRing`), puis le **cadran** (`dial`) et ses
zones, **anneau** (`ring`), **sous-cadrans** (`subdials`) et **réserve** (`powerReserve`), puis
les **aiguilles** (`hands` : matière, teinte du métal ou couleur de laque ; pigment et dessin
en fin de panneau) et la **trotteuse** (`seconds` : « Comme les aiguilles » ou couleur libre,
avec copie de la couleur du cadran), puis les **index** (`indices` : métal appliqué, laque
appliquée ou impression ; teinte du nuancier, couleur de laque ou encre ; un imprimé
luminescent prend la teinte de son pigment). Le cadran porte aussi sa **marque** et sa
**seconde ligne** (section `marking`). Les réglages heure par heure et le panneau des repères
horaires proposent les mêmes aspects d'index en un seul choix (`INDEX_ASPECTS`). Enfin, le
**réhaut** (`rehaut` : comme le cadran, matière du boîtier ou couleur libre, puis l'encre et
l'accent de ses graduations ; profil en tête, graduations en fin), l'**insert de lunette**
(`bezel`) et le **disque de date** (`date` : blanc, noir ou comme le cadran, en pastilles).
Les réglages propres à une pièce qui ne passent pas par `PartSettings` (bracelet, matière des
chiffres, repères horaires, réglages heure par heure, impressions et aiguilles des
sous-cadrans, finition et traitement de la lunette) composent directement les mêmes lignes
(`TintRow`, `ChoiceRow`, `TextRow`) : toute teinte d'un panneau est une `TintRow`. Le panneau
(`ColorPanel`) fournit un seul groupe de lignes (`provideSettingGroup`) : une seule ligne est
ouverte à la fois dans tout le panneau, quels que soient les composants qui la posent. Une
zone commence par sa surface, « Aspect d'origine » (elle suit le cadran) ou « Personnalisée »
(matière, texture et brillance propres). Les sources de teinte (`TINT_SOURCES`) et les
libellés de `settings` sont partagés : une même source porte le même nom partout.

### `Sheet`

Le seul panneau de l'interface : en-tête (sur-titre facultatif, titre, croix), barre
d'outils, corps défilant, pied.

| Placement | Position                                    | Utilisé par                          |
| --------- | ------------------------------------------- | ------------------------------------ |
| `side`    | centré à droite                             | couleurs, dimensions                 |
| `stage`   | sous les outils de la vue 3D                | fiche d'identité, partage            |
| `center`  | au milieu, voile flouté                     | À propos                             |

Sous 760 px de large, `side` et `stage` deviennent une feuille en bas d'écran.

`modal` : le panneau prend le clavier et rend le focus à la fermeture. Avec
`inertPage={false}`, la montre reste manipulable à côté (couleurs, dimensions).

### Fermeture (`src/ui/sheet/dismiss.ts`)

Tout panneau se ferme par **Échap**, par **Espace** ou par la **croix**. Espace ne ferme
pas depuis un élément où elle a déjà un sens (champ, bouton, lien, onglet, curseur).
La touche ferme l'overlay qui a le focus : un panneau à côté de la montre se ferme seul,
puis la vue 3D. Fermé de l'intérieur, un panneau rend le focus à ce qui l'avait avant.

## Hors du kit, à dessein

Les commandes posées sur la scène gardent leur dessin propre : outils ronds de la vue 3D,
boutons de couleur des lignes de la grille, bouton Partager de l'en-tête, pastilles de
teinte et spectre du panneau couleur. Ils utilisent néanmoins les jetons d'arrondi et de
texte.
