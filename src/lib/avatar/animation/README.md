# Avatar Studio — exports pixel
Module intégré sous src/lib/avatar/animation.
Base lue sur main : Avatar.svelte 1b13f26, pixel.ts 3a5a43e, exporting.ts 350222c (SHA de blobs).
Utilise les imports relatifs existants et @bible-strong/avatar-core ^1.2.1. Pas de nouvelle dépendance runtime.

## Exemple Svelte 5
Dans le composant parent qui possède character et pixel, ajouter au script :

```ts
import { exportAnimation, saveAnimation } from '$lib/avatar/animation'
let result = $state.raw<Awaited<ReturnType<typeof exportAnimation>>>()
let busy = $state(false)
let error = $state('')
async function generate() {
  result = undefined
  busy = true
  error = ''
  try {
    result = await exportAnimation(character, {
      pixel: pixel ?? undefined, state: 'idle', fps: 12, frames: 13,
      mode: 'pingpong', scale: 3, columns: 6
    })
  } catch (e) { error = String(e) }
  finally { busy = false }
}
```

Dans le balisage (un clic par fichier pour les restrictions navigateur) :

```svelte
<button type="button" disabled={busy} onclick={generate}>Générer</button>
{#if error}<p role="alert">{error}</p>{/if}
{#if result}
  {@const files = result}
  <button type="button" onclick={() => saveAnimation(files,'gif')}>GIF</button>
  <button type="button" onclick={() => saveAnimation(files,'png')}>PNG</button>
  <button type="button" onclick={() => saveAnimation(files,'json')}>JSON</button>
{/if}
```

Régénérer après modification. Passer state, face, compact (taille numérique <48 dans Avatar.svelte), seed et gesture si nécessaire.
Le moteur neuf ne copie ni le pointeur ni l'instant affiché. Warmup 600 ms arrondi au pas, geste ensuite. Reproductibilité sous réserve du moteur et du rasteriseur du navigateur.
Pixel uniquement : Canvas 2D, Path2D, CompressionStream requis. Ne pas appeler pendant le SSR.
La simulation et le GIF sont synchrones : préférer de petites séquences sur mobile. LZW littéral à effacements réguliers : fichiers plus gros qu'avec un encodeur à dictionnaire.

## Contrat atlas v1
JSON maison, distinct de .avatar.json. image désigne le PNG voisin. frames en ordre de lecture, coordonnées en pixels depuis le haut gauche, w/h marge comprise, source index à partir de zéro, durationMs fait foi. Jouer en boucle sans inverser à nouveau. Filtrage nearest, sans mipmaps. Pas de recadrage par pose.
13 poses à 12 fps en pingpong donnent 24 cases (0…12…1), 2 s. Les poses identiques naturellement sont conservées. Pour gestes asymétriques et rotations choisir forward : le raccord dépend alors du clip. Pas de fondu ni interpolation. fps entier 1–50, pixel.fps=0 devient 12 si fps non fourni. Arrondi des dates cumulées au centième de seconde. Échelle entière 1–12, 1–300 poses, plafond 12 Mpx hors cases inutilisées. Les deux formats partagent la limite de 255 RGB opaques + transparent, refus explicite au-delà. RGB hex court ou long.

## Vérification
Dans le dépôt après copie : npm run check puis npm test -- src/lib/avatar/animation/codec.test.ts

Dans le studio : générer deux fois le même idle, comparer les sorties et vérifier le raccord sur trois cycles.
