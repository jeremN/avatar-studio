<script lang="ts">
  import { Botijo } from 'botijo/svelte'
  import type { BotijoOptions, Gesture } from 'botijo'
  import type { StudioFinish } from '../materials'
  import { uniqueId } from '../avatar/markup'
  import { hasStudioFilter, studioFilter } from './styled'
  type Props = BotijoOptions & { studioFinish: StudioFinish; class?: string }
  let { studioFinish, class: className, ...options }: Props = $props()
  let bot: Botijo | undefined = $state()
  const id = uniqueId('studiofx')
  export function play(gesture: Gesture) { bot?.play(gesture) }
  export function lookAt(target: Parameters<Botijo['lookAt']>[0]) { bot?.lookAt(target) }
</script>

{#if hasStudioFilter(studioFinish)}
  <svg width="0" height="0" aria-hidden="true" class="material-defs"><defs>{@html studioFilter(studioFinish,id)}</defs></svg>
{/if}
<Botijo {...options} bind:this={bot} class={className} filter={hasStudioFilter(studioFinish) ? `url(#${id})` : undefined}/>
<style>
  .material-defs {position:absolute;width:0;height:0;overflow:hidden;pointer-events:none}
</style>
