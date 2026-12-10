# Épure — Plan d'action

> Version 3, 10 décembre 2026. Remplace la version 2 du 22 novembre, dont les phases 0 à 4 sont réalisées (elle reste lisible dans l'historique git).
> État constaté sur `main` après la PR #72 (30 novembre 2026). Spécification : [`configurateur.md`](configurateur.md).

---

## 0. Décisions

| # | Décision | État |
|---|---|---|
| D1 | Le produit est en 3D partout : cellules, montre centrale, vue agrandie | Appliquée |
| D2 | Le rendu SVG ne sert plus d'aperçu | Appliquée. `render2d/` reste utilisé, mais seulement pour produire les impressions (cadran, lunette, date, compteurs) posées en texture |
| D3 | On ne charge que ce qui est visible, plus les voisins de la ligne active | Appliquée (cellules montées + une de marge, cache d'instantanés) |
| D4 | Un écran de chargement au lancement est acceptable | Appliquée : un cadran qui se dessine au rythme du chargement |
| D5 | La taille désigne le diamètre du boîtier, hors couronne | Appliquée |
| D6 | Direction élégante, moderne, flottante ; animations douces et rapides | Appliquée, jetons dans [`design-system.md`](design-system.md) |
| D7 | Chaque pièce se règle par un panneau construit à partir de ses capacités (matière, teinte, texture, brillance) | Appliquée par la refonte des PR #70 à #72 ([`capacites-pieces.md`](capacites-pieces.md)) |
| D8 | Les liens de configuration ne restent pas compatibles quand le modèle change | Assumée lors de la refonte ([`liens-configuration.md`](liens-configuration.md)) |
| D9 | Mesure d'audience PostHog (UE), sans cookie tant que le visiteur n'a pas consenti | Appliquée ([`mesure-audience.md`](mesure-audience.md)) |

---

## 1. Ce qui existe sur `main`

**Socle** : Svelte 5, TypeScript strict, Vite, Three.js, catalogue validé par zod. `core/` reste indépendant du framework et de Three.js. Environ 1 050 tests unitaires et 29 parcours Playwright. Site en français et en anglais.

**Navigation** : grille en croix de 38 lignes, montre 3D en direct au centre, instantanés autour, mis en cache en mémoire et dans IndexedDB. Clavier, molette, souris et tactile avec verrouillage d'axe. Lignes conditionnelles (`visibleWhen`). Vue agrandie avec orbite, vues 1 à 5, pause, aperçu de nuit (`N`). Fiche d'identité dans l'en-tête. Panneau de réglages par ligne, ouvert avec Espace.

**Pièces** :

- Boîtier : 6 formes, 14 tailles, dimensions indépendantes, 4 profils de carrure, 8 matières, finition et traitement séparés (PVD, patine). Cornes de 8 styles, raccord détaché, affleurant ou fondu. Attaches sans cornes.
- Couronne : 5 formes, 3 positions.
- Lunette : 8 types, fixe graduée (dont tachymètre) ou tournante manipulable en 3D, cannelures et crans adaptés aux formes non rondes, finition et traitement propres.
- Cristal : 4 profils. Réhaut : 5 formes et 5 échelles.
- Cadran : 6 formes, 3 tailles d'ouverture, matière, 26 textures (dont guillochés), brillance en 3 niveaux, 11 teintes nommées avec référence RAL, couleur libre. Anneau et piste des minutes réglables. Marque et seconde ligne saisissables, avec leur police.
- Repères : 10 types d'index, réglages heure par heure, index doubles, repères vides. Chiffres arabes et romains, 15 polices, matière encre, métal ou luminescent.
- Aiguilles : 13 jeux, 12 trotteuses, dessin, longueur et largeur indépendants, matière métal ou laque. Pigments luminescents.
- Complications : date (guichet, disque, loupe), petite seconde, réserve de marche, chronographe (compteurs, poussoirs).
- Bracelet : cuir (dont daim), caoutchouc, tissu, métal (trois et cinq maillons, milanaise), boucles et fermoir déployant, attaches réalistes.

**Partage et rendu** : l'adresse suit la configuration (format court `#v1.…`). Partage par lien, capture PNG, prompt pour IA. Rendu studio par lancer de rayons dans le navigateur (`/studio.html`).

**Mesure** : Vercel Analytics et PostHog (bandeau de consentement, événements de choix et de partage, `?interne` pour exclure un navigateur).

---

## 2. Ce qui reste à faire

Par ordre de priorité proposé. À arbitrer par Florian.

### 2.1 Fiabilité (avant toute nouvelle fonction)

- **Parcours e2e en échec connu**, déjà présents avant la refonte : panneau du réhaut (`graduations.spec.ts`, `rehaut.spec.ts`, délai sur ordinateur), glissement de la palette sur mobile, retour du focus sur le bouton de la fiche d'identité (`identity.spec.ts`).
- **Parcours trop longs** : `colors.spec.ts`, `lume.spec.ts` et `config-url.spec.ts` ont dû passer à 60–120 s. Les raccourcir plutôt que d'allonger encore les délais.
- **Repli sans WebGL** et perte de contexte : rien n'est prévu aujourd'hui.

### 2.2 Spécification, jalon 1

- **Moteur de règles** : seul `visibleWhen` existe. Restent `requires`, `excludes`, `implies`, `default`, `range`, `layout` et la correction automatique.
- **Ligne Style** : les 13 préréglages du §6 de la spec.
- **Annuler / rétablir** (`Z`) et **variante aléatoire** (`R`).
- **Éditeur de teinte** : spécification rédigée ([`editeur-teinte.md`](editeur-teinte.md)), à valider puis à construire.

### 2.3 Pièces, suite des évolutions

Repris de [`evolutions.md`](evolutions.md), sans ce qui est déjà livré :

- Couronne à cabochon, dimensions et position fine, pont de protection à levier.
- Largeur et hauteur des boîtiers non ronds, brancards, cornes torsadées.
- Cadran sandwich, décrochement périphérique, pas et amplitude des motifs (tapisserie comprise).
- Lunette : vis, matière propre, chanfreins et brossage par surface.
- Sous-cadrans et guichet : tailles, positions et aiguilles propres.
- Chronographe : marche, arrêt et remise à zéro.
- Bracelet intégré et pièces de bout.
- Complications de la phase 6 : GMT, phase de lune, mode réaliste par mouvement (vérifier les fréquences « à vérifier » du §7.2 avant de le publier).

### 2.4 Vue 3D

Environnements jour, intérieur et nuit ; rotation automatique ; heure figée à 10 h 10 ; panoramique ; qualité adaptative.

### 2.5 Mobile

Test sur appareils réels (gestes, portrait, coût des instantanés). PWA hors ligne, en s'appuyant sur le cache d'instantanés existant. `DeviceOrientation` pour l'iridescence.

### 2.6 Hors code

- Figma : renommer et recadrer les composants, puis script d'export (anciennes tâches 0.5 et 0.6). À confirmer : les pièces sont désormais toutes paramétriques, ce chantier a peut-être perdu son objet.
- Test de compréhension de la navigation sans libellés avec 3 à 5 personnes (critère de sortie de la phase 1, jamais mené).
- Lire les premières données PostHog pour savoir quelles lignes sont réellement explorées, et s'en servir pour ordonner 2.3.

---

## 3. Points ouverts de la version 2

| Point | État |
|---|---|
| 46 mm = 182 ou 184 px | Sans objet : les tailles sont calculées en mm, plus tirées du Figma |
| Largeur de lunette par type | Réglée : largeur, hauteur et forme de lunette indépendantes |
| Distance « ≥ 4 » du §2.6 | Sans objet |
| Anisotropie radiale du soleillé | Réglée en 3D |
| Maquette de la direction artistique | Remplacée par [`design-system.md`](design-system.md) |

---

## 4. Prochaines actions

1. Réparer ou supprimer les parcours e2e en échec connu (2.1), pour retrouver une suite verte.
2. Valider l'éditeur de teinte, qui termine la refonte des réglages.
3. Choisir entre moteur de règles + Style (jalon 1 de la spec) et suite des pièces (2.3), au vu des premières mesures d'audience.
4. Tester sur téléphone réel.

Hygiène du dépôt : les 42 branches `codex/*`, `claude/*` et `refonte-reglages-surfaces` restées sur GitHub sont toutes fusionnées dans `main` ; elles peuvent être supprimées sans perte.
