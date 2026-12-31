# Avatar Studio

Studio pour créer des personnages animés procéduraux, en SvelteKit / Svelte 5.

Le moteur (géométrie pseudo‑3D, catalogue d'états, clips, visages, gestes) vient de
[`@bible-strong/avatar-core`](https://www.npmjs.com/package/@bible-strong/avatar-core), sous licence MIT.
Le Studio lui-même est écrit ici : aucun code du Studio Bible Strong (AGPL) n'est repris.

## Ce qu'on peut faire

- **Modèles** : treize personnages originaux à essayer à côté de l’aperçu, dont quatre robots peluche et trois objets vivants (Luciole, Bobine et Pistil), avec aperçu lisse, pixel art, peint ou Peluche 3D. Le duvet procédural suit les volumes arrondis et les éclairages pendant la rotation, sans recouvrir les pièces rigides. L’export PNG/SVG conserve ce rendu ; les GIF et atlas existants restent en Pixel art.
  Les modèles restent modifiables, partageables et exportables comme les autres personnages.
- **Au hasard**, dans Modèles : un personnage tiré au hasard d’un clic, avec retour au personnage précédent. Le tirage dépend d'une graine, donc le lien
  `#s=<graine>` suffit à le retrouver.
- **Liens courts** : un personnage modifié est compacté en binaire (entiers variables + base64url) dans
  `#c=…` (quelques dizaines à quelques centaines de caractères, au lieu du JSON complet).
- **Copier PNG / SVG** dans le presse‑papiers (fond transparent, blanc ou teinté), télécharger un PNG
  1024 px.
- **Équipe** : des personnages gardés dans le navigateur, affichés côte à côte, partageables en un seul
  lien `#t=…`, exportables en JSON. « Générer une équipe » tire une famille cohérente (même forme,
  palettes voisines).
- Éditeur : forme du corps, couleurs et palettes, parties (oreilles, antenne, pieds, rayons… ou forme
  libre, avec duplication en miroir), yeux, nez, bouche, contour, perspective.
- Sous l’avatar, **Style** et **Animation** restent visibles. **Réglages de l’aperçu** regroupe les visages, gestes, suivi du pointeur et options pixel.
- **Partager / exporter** regroupe la copie de lien ou d’image, les téléchargements et l’import de personnage. En Pixel art, c’est aussi là que se trouvent les GIF, planches PNG et atlas JSON.
- **Pixel art** : un mode de rendu qui garde le même moteur et les mêmes animations. Chaque image est
  dessinée sur une petite grille (24 à 64 px), chaque pixel prend la couleur majoritaire de 4×4
  échantillons parmi celles du personnage (aucune couleur de bord inventée), avec un contour d'1 px
  optionnel, un ombrage façon pixel art (reflet chaud en haut à gauche, ombre froide en bas,
  yeux laissés à plat) et une cadence de sprite (8, 12 ou 24 i/s). Les copies PNG/SVG gardent des pixels nets.
- **Peint à la main** : un rendu aquarelle / impressionniste (dans l'esprit de Skyward Sword) : volume
  doux par forme (reflet chaud, ombre froide), bords qui tremblent comme au pinceau, pigment plus
  sombre le long des bords, grain de pinceau et de papier, halo léger. Tout en filtres SVG, donc
  identique à l'écran, dans le SVG copié et dans le PNG. Limité à 30 i/s.
- Import / export `.avatar.json`, compatible avec les renderers `@bible-strong/avatar-web`,
  `avatar-react` et `avatar-react-native`.

La bibliothèque intégrée à l’atelier s’inspire du [sélecteur d’Open Bot Avatar](https://dominikscholz.github.io/open-bot-avatar/). Aucun moteur, modèle ou asset de ce projet n’est copié.

## Développement

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # Vitest : générateur, codec des liens, rendu SVG
pnpm check      # svelte-check
pnpm build      # site statique dans build/
```

## Déployer sur GitHub Pages

1. Dans **Settings → Pages**, sous **Build and deployment**, choisir **GitHub Actions**.
2. Une fois le workflow sur la branche par défaut, ouvrir **Actions → Deploy Avatar Studio to GitHub Pages → Run workflow** sur cette branche.
3. Le job de déploiement affiche l’URL. Sans domaine personnalisé, ce sera `https://jeremn.github.io/avatar-studio/`.

Le déploiement est manuel. Le workflow adapte les chemins d’accès à l’URL Pages, sans changer l’URL de développement
locale. Seul le dossier statique `build/` est envoyé à Pages. Le dépôt peut rester privé avec un abonnement GitHub
compatible (GitHub Pro pour un compte personnel), mais **le site et ses fichiers compilés sont publics**.
Voir la [documentation GitHub Pages](https://docs.github.com/fr/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Organisation

| Fichier                         | Rôle                                                                  |
| ------------------------------- | --------------------------------------------------------------------- |
| `src/lib/avatar/markup.ts`      | Une scène du moteur → SVG (utilisé par l'affichage et les exports)    |
| `src/lib/avatar/Avatar.svelte`  | Avatar animé : boucle du moteur, état, visage, gestes, regard         |
| `src/lib/avatar/pixel.ts`      | Rendu pixel art : grille, couleurs, contour, export PNG/SVG nets      |
| `src/lib/render.svelte.ts`      | Choix de la matière, indépendant du personnage          |
| `src/lib/random.ts`             | Tirage d'un personnage / d'une équipe à partir d'une graine           |
| `src/lib/codec.ts`              | Liens courts : encodage binaire d'un personnage et lecture de l'URL   |
| `src/lib/exporting.ts`          | Presse‑papiers (PNG, SVG) et fichiers                                 |
| `src/lib/team.svelte.ts`        | L'équipe, gardée dans `localStorage`                                  |
| `src/lib/ui/*`                  | Inspecteur, champs de forme, vue Équipe                               |

### Formes libres (Botijo)

L'onglet « Formes libres » complète l'atelier d'origine avec le moteur SVG
[Botijo](https://github.com/zamarrowski/botijo), version exacte 0.4.0, copyright Sergio Zamarro,
licence MIT ([texte de la licence](static/licenses/botijo-MIT.txt)). Son code est chargé à la demande.
L'atelier historique, son format et ses exports pixel restent indépendants. Le retour à l'atelier
conserve le personnage natif courant, sans convertir le corps entre moteurs.

- 18 silhouettes, 6 types d'yeux, 16 palettes, couleurs personnalisées et dégradé bicolore.
- 11 matières communes aux deux ateliers : lisse, mat, Gel 3D, verre, nacre, peluche 3D, duvet, crochet, peint et contour, ainsi que Pixel art. Les neuf matières Botijo natives sont conservées ; les filtres Peint et Pixel art sont des adaptateurs SVG du Studio (y compris les SVG animés).
- 25 états, 9 gestes, badges, vitesse, regard, réaction au toucher, aperçu aux tailles de chat.
- Sculpture interactive en volumes fusionnés, contour JSON ou rayons ; formes personnalisées
  conservées dans le JSON du projet et dans le lien complet.
- Simulation de volume et, sur clic explicite, microphone (analyse locale du volume, sans
  enregistrement ni transmission ; tracks arrêtés à la sortie du panneau).
- Sept démonstrations locales (agent, connexion fictive, transfert, réunion, tâches, avis, guide).
- SVG fixe et animé autonome (respect du mouvement réduit), PNG transparent, JSON du projet
  et JSON de la pose ; import, partage du modèle, snippets Svelte/React/Vue/Solid/Preact/JS.
- Le serveur SVG peut être intégré à un projet avec serveur via `botijo/server`.
  GitHub Pages reste entièrement statique : le lien du studio ouvre le modèle, ce n'est pas
  une route serveur SVG. Les exports SVG n'ont pas besoin du serveur.

Les deux moteurs conservent leurs données et leur géométrie propres. Un modèle n'est plus verrouillé à sa matière
d'origine : les vignettes du modèle, l'aperçu et les exports dessinent la matière choisie. Les familles de matières
sont communes ; les implémentations adaptées aux deux moteurs ne sont pas des shaders identiques. Chaque atelier
conserve sa matière locale. Les SVG et PNG suivent le rendu actif ; les JSON Botijo portent la matière (y compris
Peint et Pixel art). Les snippets des deux filtres additionnels incluent les définitions SVG nécessaires.

Un lien partagé Formes libres reste un aperçu éditable, distinct du brouillon local, jusqu'à l'adoption explicite.
Les liens natifs nouveaux portent la matière et, pour Pixel art, les réglages de résolution, contour, ombrage et
cadence. Les liens historiques sans ces paramètres restent lisibles. Le JSON natif reste le format géométrique
de l'avatar-core.

### Interface

Le Studio reprend quelques principes du [playground Botijo](https://zamarrowski.github.io/botijo/) : grande
prévisualisation à gauche, couleur d'ambiance liée au personnage, onglets en pilules, éditeur clair à droite
avec vignettes réelles, état et matière séparés. Sur mobile, une petite prévisualisation reste dans l'en-tête
de l'éditeur pendant le défilement. Les exportations, l'équipe, les gestes, la sculpture et les réglages
avancés restent accessibles. La police Gabarito est hébergée localement sous [OFL 1.1](static/licenses/Gabarito-OFL.txt).


### Gel 3D

La collection **Formes gel** contient six personnages originaux (Rubis, Azur, Pépino, Solstice, Cristal et Zest).
Le bouton « Mélanger les formes » combine formes, palettes, expressions et accessoires compatibles ; le rendu
utilise des dégradés SVG de lumière transmise, de reflets et d’ombre douce sur les volumes déjà animés.
Le style est disponible pour tous les personnages, sans nouveau moteur ni dépendance. Les accessoires
contrastent avec le gel grâce à des reflets plus sobres ; les passes lumineuses réutilisent les mêmes tracés
SVG et l’aperçu Gel est plafonné à 30 images/s sans ralentir la pose de l’avatar. PNG transparent et
SVG conservent le rendu Gel. Les GIF et planches animées restent disponibles en mode Pixel art, comme
avant ; le lien de personnage encode aussi la matière choisie.

La collection **Équipage pirate** rassemble six créations originales inspirées des mangas d’aventure :
Mistral, Jade, Mangue, Ramille, Safran et Nocturne. Visages, coiffures, bijoux et accessoires restent des volumes
éditables dans l’inspecteur. Aucun asset externe ou personnage sous licence n’est intégré.

### Galets de verre

Le matériau **Verre opalin** est un rendu SVG indépendant du Gel 3D : lumière diffusée à travers
la matière, caustique colorée, reflet nacré et liseré lumineux suivant les contours animés.
Six modèles « Galets » sont proposés : Nacre, Ambre, Équinoxe, Ardoise, Améthyste et
Éclipse. Ardoise et Améthyste portent des montures constituées de volumes modifiables dans
l'inspecteur. « Au hasard » respecte le mode Verre opalin et combine six formes, huit palettes
et plusieurs expressions. Les PNG transparents et SVG conservent le matériau ; GIF et planches
restent en Pixel art. Comme pour les autres rendus, le choix du matériau est local au navigateur
et le lien contient la géométrie, les couleurs et la matière. Aucun visuel externe n'est intégré.
