# Éditeur de teinte : propositions et accords

Spécification du nouvel éditeur des lignes de teinte (`TintRow`). Elle remplace l'empilement
actuel par une seule rangée de pastilles « intelligentes ». Statut : **à valider**, avant
l'implémentation.

## Constat

Une teinte ouverte empile aujourd'hui quatre étages :

1. la commande des sources (« Encre du cadran / Couleur libre ») ;
2. les teintes proposées, une palette fixe, la même pour toutes les pièces ;
3. « Personnaliser » : les couleurs récentes, puis le spectre, la teinte, le nom et le HEX ;
4. pour certaines zones, des boutons « reprendre la couleur du cadran ».

C'est trop haut pour un panneau posé à côté de la montre. Surtout, les propositions ignorent
la montre : pour la petite seconde d'un cadran bleu marine, rien ne propose le bleu marine.

## Principe

**Une seule rangée de pastilles, puis « Personnaliser ».**

- La rangée propose d'abord ce qui va avec **cette** montre, puis complète avec la palette.
- « Personnaliser » ne garde que le réglage fin : spectre, curseur de teinte, nom (≈ RAL) et
  HEX.
- La commande segmentée des sources disparaît : une source devient une pastille de la rangée.

### Suivre ou copier

Deux gestes différents, à ne pas confondre :

- **Suivre** une autre pièce (source) : la teinte change avec elle. « Comme le cadran » : si
  le cadran passe au vert, la zone aussi.
- **Copier** une teinte : la zone prend la couleur une fois, puis la garde.

Dans la rangée, une pastille qui **suit** porte un petit maillon (icône de lien) et son
libellé dit « Comme le cadran ». Les autres pastilles copient. Au repos, la ligne affiche
« Comme le cadran » pour une source, le nom de la teinte sinon (comme aujourd'hui).

Les sources sans couleur fixe (« Automatique », qui choisit l'encre lisible) restent des
pastilles à maillon : leur pastille montre la teinte qu'elles donnent en ce moment.

## La rangée

Au plus **dix pastilles**, sur une ou deux rangées, dans cet ordre, sans doublon (deux teintes
trop proches, ΔE < 4, n'en font qu'une) :

| Ordre | Groupe | Origine | Exemple : petite seconde, cadran bleu marine |
| --- | --- | --- | --- |
| 1 | Sources | `TintSetting.sources` (suivre) | Comme les aiguilles |
| 2 | Parentes | Teintes des pièces parentes (copier) | Bleu marine du cadran, ivoire des index |
| 3 | Accords | Calculés depuis la parente principale | Bleu marine éclairci, blanc d'impression |
| 4 | Récentes | Les trois dernières teintes libres, hors doublons | Rouge carmin |
| 5 | Palette | Teintes du catalogue (`dial-color`, `seconds-color`) | Jusqu'à dix pastilles |

Une pastille porte toujours un nom (infobulle et `aria-label`) : « Bleu marine · cadran »,
« Ton sur ton clair », « Récente ».

## Grille des parentes

Une courte liste ordonnée par zone, rangée avec les capacités de la pièce
(`src/core/config/capabilities.ts`, champ `relatives` du `TintSetting`). La **première**
parente est la principale : les accords partent d'elle.

| Pièce · zone | Parentes, dans l'ordre |
| --- | --- |
| Cadran · couleur | Boîtier, bracelet |
| Anneau · couleur | Cadran, index |
| Sous-cadrans, réserve · couleur | Cadran, anneau |
| Minuterie, graduations du réhaut · encre | Encre du cadran, index |
| Minuterie, graduations · accent | Trotteuse, aiguilles |
| Réhaut · couleur | Cadran, boîtier |
| Aiguilles · laque | Index, cadran |
| Trotteuse | Aiguilles, index, cadran |
| Index · laque ou encre | Aiguilles, cadran |
| Chiffres · encre | Index, aiguilles |
| Insert de lunette | Cadran, boîtier |
| Bracelet · couleur | Cadran, boîtier |
| Surpiqûres | Bracelet, cadran |

Les métaux (boîtier, aiguilles et index en métal) entrent dans la rangée par leur teinte du
nuancier : une laque peut ainsi reprendre l'or des index.

## Accords

Trois règles, calculées depuis la parente principale, en espace perceptuel (OKLCH) :

- **Ton sur ton clair** et **ton sur ton sombre** : même teinte, luminosité ± 12 %. C'est la
  règle de l'anneau aujourd'hui (`ringToneColor`), généralisée.
- **Contraste** : l'encre lisible sur la parente, blanc ou noir d'impression (la règle de
  l'encre automatique).
- **Accent** : la teinte d'accent du catalogue la plus harmonieuse avec la parente (rouge,
  orange, jaune…), écartée si elle se confond avec elle.

Ces règles suffisent pour commencer. Une table d'accords écrite à la main pour chaque couleur
du catalogue reste possible plus tard, si les accords calculés ne convainquent pas.

## Récentes

Les couleurs récentes quittent « Personnaliser » et entrent dans la rangée (trois au plus).
Elles restent communes à toutes les pièces : c'est ce qui permet de reporter une teinte d'une
pièce à l'autre.

## Mise en œuvre

1. **Cœur** : `tintSuggestions(part, setting, config, recent)` dans
   `src/core/config/capabilities.ts`, une fonction pure qui renvoie la rangée ordonnée
   (`{ kind: 'source' | 'copy', value, color, label }`). Testée sans interface.
2. **Interface** : `TintRow` dessine la rangée et « Personnaliser » ; la `SegmentedControl` des
   sources et les boutons `matches` disparaissent de `ColorField`. `ColorPicker` perd la
   palette fixe et les récentes.
3. **Panneaux** : rien à changer, ils passent tous par `TintRow`. Seuls les sous-composants
   qui donnent leurs sources à la main (bracelet, chiffres, réglages heure par heure,
   sous-cadrans) déclarent leurs parentes.
4. **Prototype d'abord** : la rangée et le maillon se jugent sur pièce, dans
   `documentation/prototypes/`, avant de toucher l'application.

## Questions ouvertes

- Le maillon se lit-il assez sur une pastille de 26 px ? Sinon, séparer les sources par un
  fin trait vertical.
- Dix pastilles, ou huit pour tenir sur une rangée en mobile ?
- Faut-il garder la palette du catalogue quand les propositions remplissent déjà la rangée ?
