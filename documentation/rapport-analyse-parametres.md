# Analyse des réglages du configurateur Épure

Le réglage couleur devrait tenir sur **une ligne avec une pastille, la valeur active et une action pour la modifier**. Le sélecteur complet resterait accessible à la demande. Cette ligne pourrait servir au cadran, aux aiguilles laquées et aux encres, avec les sources et les options que chaque pièce accepte. La matière, la texture et la brillance auraient leurs propres réglages lorsque l’utilisateur peut effectivement les choisir.

## Pourquoi le réglage couleur prend autant de place

`ColorField` est déjà commun à plusieurs panneaux. Dès qu’une couleur est libre, il peut cumuler le choix du mode, les teintes à reprendre sur la montre, les couleurs proposées, les récentes, le nom de la teinte et sa référence RAL approximative, le spectre, le curseur de teinte et l’accès au HEX. Sur le cadran, les 11 teintes proposées et les 8 emplacements de couleurs récentes peuvent représenter jusqu’à 19 pastilles avant le spectre. Sur la réserve ou le réhaut, plusieurs zones colorées se succèdent dans le même panneau. La densité vient autant du nombre de contrôles par couleur que de leur répétition. [Design system](design-system.md), [champ couleur](../src/ui/colors/ColorField.svelte), [sélecteur](../src/ui/colors/ColorPicker.svelte), [palettes](../src/App.svelte).

| Constat | Effet sur la configuration |
| --- | --- |
| Plusieurs chemins ouvrent sur la même tâche, choisir une teinte. | Des listes de pastilles, des boutons de reprise et des réglages fins occupent l’écran même quand la couleur actuelle convient. |
| Le mot « Finition » couvre des choix de nature différente. | Sur le cadran, Mat, Laqué et Guilloché figurent dans la même liste. Sur les aiguilles, Acier, Or et Laqué mêlent matière et teinte. Sur le bracelet métal, « Finition du métal » désigne quatre teintes. |
| Les relations entre pièces ont des comportements différents. | « Assortie aux aiguilles » garde la trotteuse liée à leur matière. Le raccourci « Couleur du cadran » fixe la teinte du moment. Ces deux usages gagneraient à être identifiables au même endroit. |
| Le libellé « Couleur » peut viser plusieurs zones de la même pièce. | Le fond, l’encre et l’accent du réhaut ont des rôles distincts. La réserve ajoute le fond, l’encre, la zone basse et l’aiguille. Un libellé précis aide à prévoir ce qui va changer. |

Les règles de compatibilité existent déjà dans les panneaux et dans le rendu. Le point à unifier est la manière de présenter ces capacités et de nommer les choix. [Inventaire par pièce](inventaire-couleurs-textures.md), [réglages des pièces](../src/ui/colors/ColorPanel.svelte), [réglages du bracelet](../src/ui/colors/StrapSettings.svelte).

## Un modèle commun pour les pièces

Chaque panneau présente les réglages modifiables dans un ordre stable. Une pièce qui hérite de son aspect peut afficher la source dans un résumé lorsque cela aide à comprendre le résultat. Par exemple, « Finition du boîtier » suffit à expliquer l’aspect de la couronne.

| Réglage | Ce qu’il pilote | Exemples de compatibilité |
| --- | --- | --- |
| Forme et dimensions | Le dessin et la géométrie. | Profil de lunette, forme d’aiguille, largeur du bracelet. Les cannelures d’une couronne suivent son dessin. |
| Matière | Le matériau qui détermine les choix compatibles. | Acier, bronze, céramique ou carbone pour le boîtier. Métal ou laque pour une aiguille. Nacre ou huile pour une surface irisée. |
| Couleur | La teinte propre d’une zone et sa source. | HEX sur un cadran colorable ou une aiguille laquée. Teinte prédéfinie ou intrinsèque selon la matière. |
| Texture | Le motif ou le grain, avec ses réglages éventuels. | Uni, grainé, guilloché, azuré. Taille et profondeur apparaissent pour les motifs qui les utilisent. |
| Brillance ou finition | La façon dont la surface réfléchit la lumière, ou le traitement proposé pour cette matière. | Mat, satiné ou brillant pour les surfaces colorables. Poli, brossé, sablé, mixte, PVD ou patine pour les boîtiers compatibles. |
| Marquages | Le contenu, sa disposition et son aspect. | Texte du cadran, graduations du réhaut, inscription de réserve, encre et accent. Les chiffres peuvent être imprimés, appliqués en métal ou luminescents. |

Le cadran illustre la séparation entre texture et brillance. Aujourd’hui, le guilloché combine une carte de rugosité locale et un réglage de rugosité, alors que l’uni propose Mat ou Laqué comme finitions. Un choix **Mat / Satiné / Brillant** commun permettrait de garder une teinte et un niveau de brillance en passant de l’uni au guilloché. Le rendu adapterait chaque niveau à la matière et conserverait les variations de reflets du motif. La laque reste un traitement avec vernis. La nacre et l’huile gardent leur profil irisé. [Réglages de surface](../src/ui/colors/DetailSettings.svelte), [motifs du cadran](../src/render3d/dial-patterns.ts), [matières 3D](../src/render3d/materials.ts).

## Le champ couleur proposé

1. **Au repos**, afficher le libellé, la pastille et la valeur active. Par exemple, « Couleur du fond · Bleu nuit », « Couleur de l’aiguille · Comme les aiguilles » ou « Encre · Automatique ». La source est écrite dès qu’elle explique la couleur. Les valeurs automatiques restent modifiables sur les zones qui acceptent une surcharge.
2. **À l’ouverture**, afficher les choix utiles à cette zone dans un seul éditeur. Pour le cadran, quelques teintes proposées. Pour une encre, Automatique et les teintes disponibles. Pour la trotteuse, les sources compatibles et les teintes d’accent. Présenter chaque source une seule fois, avec une action secondaire pour la copier si les deux comportements sont proposés.
3. **Avec « Personnaliser »**, ouvrir l’éditeur de précision au même endroit. Il rassemble spectre, curseur de teinte, HEX, couleurs récentes et référence RAL lorsqu’elle est disponible. Une couleur libre peut toujours être créée ou saisie précisément depuis ce chemin.

Ce choix ajoute une ouverture avant de choisir une pastille. En échange, le panneau présente la couleur effective de chaque zone dès le premier écran. L’ouverture d’un champ referme l’éditeur précédent. Dans un panneau à plusieurs couleurs, cela évite qu’un champ ouvert repousse les autres réglages loin sous la montre.

Une matière à teinte imposée se choisit dans **Matière**. Une série de teintes métalliques compatibles se présente sous forme de pastilles prédéfinies si l’utilisateur peut en choisir une. Le pigment luminescent reste un réglage lié à la pièce qui le porte, avec sa paire jour et nuit. Cela donne à chaque couleur libre le même point d’entrée et évite de multiplier les sélecteurs dans les panneaux de matière.

### Comportement des couleurs liées

| Action | Effet proposé | Exemple |
| --- | --- | --- |
| Suivre une couleur | Réutilise dynamiquement la teinte de référence. La pièce conserve son propre traitement de surface. | Une trotteuse laquée suit la couleur du cadran. |
| Suivre une matière | Reprend une matière compatible selon une règle explicite. La finition peut rester propre à la pièce si elle est réglable. | Des aiguilles reprennent la teinte d’un acier de boîtier tout en gardant leur propre poli. |
| Copier une couleur | Fixe la teinte actuelle comme valeur locale éditable. | Copier le bleu du cadran, puis éclaircir la trotteuse. |
| Automatique | Calcule la teinte à partir de la surface de support. | Choisir une encre claire ou foncée selon le fond de la zone imprimée. |

Pour accorder cadran, aiguilles et boîtier, les relations locales couvrent les usages immédiats. Le cadran fournit une teinte à reprendre, le boîtier fournit une référence métallique quand elle est compatible et la trotteuse peut servir de source pour les accents. Une palette globale ajouterait un nouveau panneau et la gestion des emplacements de couleur. Je privilégierais les liens locaux pour la première version. Pour les métaux, une référence commune doit être choisie explicitement. Aujourd’hui, les échantillons « Acier » du boîtier et des aiguilles ont des teintes de base différentes. [Résolution des couleurs](../src/core/config/colors.ts), [teinte des matières 3D](../src/render3d/materials.ts).

## Application aux panneaux principaux

| Panneau | Aperçu proposé | Réglages accessibles depuis cet aperçu |
| --- | --- | --- |
| Cadran | **Couleur du fond**, **Texture**, **Brillance**, puis **Marquages**. | Fumé et couleur du bord avec le fond. Taille et profondeur avec la texture. Texte, encre et piste des minutes dans les marquages selon leur portée. |
| Aiguilles et trotteuse | **Matière**, puis **Couleur** lorsqu’elle se choisit, avec **Pigment** si disponible. | Le mode « Comme les aiguilles » de la trotteuse apparaît à côté de la valeur active. La couleur libre ouvre le même éditeur que pour le cadran. |
| Réhaut et réserve | **Couleur du fond**, puis une entrée **Marquages**. | Une ligne par zone utile, « Encre », « Accent » ou « Zone basse ». Un seul éditeur est ouvert à la fois. Sur la réserve, l’inscription apparaît pour l’échelle compatible et l’aiguille garde son propre réglage. |
| Boîtier et pièces assorties | **Matière** et **Finition** sur le boîtier. Source d’apparence sur les pièces qui en héritent si elle est utile à la lecture. | Options spécifiques sur les pièces qui peuvent s’écarter de la source, par exemple la finition de lunette ou la teinte de boucle. |
| Bracelet et chiffres | D’abord le choix qui détermine les possibilités, matière du bracelet ou aspect des chiffres. | Couleur libre sur un bracelet souple ou des chiffres en encre. Pastilles de métal ou de pigment selon la matière. Surpiqûres et boucle portent leurs propres libellés. |

## Périmètre et critères de validation

Je commencerais par le **cadran**, la **trotteuse** et la **réserve de marche**. Ces trois cas couvrent une couleur libre avec texture, une couleur liée ou copiée et plusieurs couleurs sur une même pièce. Le réhaut, l’anneau, les compteurs, les repères et le bracelet peuvent ensuite reprendre les mêmes lignes de réglage et le même éditeur selon leurs capacités. Le boîtier et le cristal éprouvent les cas à choix de matière ou à couleur imposée.

- **Panneau compact.** À l’ouverture, chaque zone présente une seule ligne de couleur. Sur mobile et au clavier, une teinte courante se choisit en ouvrant sa ligne puis en sélectionnant une pastille. Le HEX reste accessible via « Personnaliser ».
- **Relations lisibles.** Colorer le cadran après avoir lié puis copié sa teinte dans deux configurations de trotteuse produit les deux résultats attendus. Le libellé permet de prédire lequel se produira.
- **Compatibilité de surface.** Passer d’un bleu uni satiné à un bleu guilloché satiné conserve la teinte choisie et le niveau de brillance. L’aperçu montre toujours le relief du motif. En sélectionnant une finition à teinte intrinsèque puis en revenant à une surface colorable, l’utilisateur retrouve sa couleur saisie.
- **Marquages lisibles.** Ouvrir un seul éditeur d’encre ou d’accent permet d’identifier immédiatement la zone affectée. La réserve propose son champ de texte sur l’échelle compatible.
- **Continuité des configurations.** Vérifier que les liens existants restituent leurs rendus de référence, en particulier Mat et Laqué, le fumé, les variantes panda, les finitions métalliques et les couleurs assorties. Comparer aussi l’aperçu dans la grille et la vue 3D assemblée.
