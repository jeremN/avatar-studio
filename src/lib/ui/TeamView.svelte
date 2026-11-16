<script lang="ts">
  import Avatar from '#lib/avatar/Avatar.svelte'
  import { team } from '#lib/team.svelte.js'
  import { render } from '#lib/render.svelte.js'

  type Props = {
    onopen: (id: string) => void
    ongenerate: () => void
    onshare: () => void
    onexport: () => void
  }
  let { onopen, ongenerate, onshare, onexport }: Props = $props()

  // Each member plays something of its own, so the team looks alive rather than in sync.
  const moods = ['idle', 'happy', 'curious', 'playful', 'listening', 'proud', 'excited', 'shy']
  let hovered = $state<string | null>(null)
</script>

<div class="team">
  <header>
    <div>
      <h2>Équipe</h2>
      <p>{team.members.length} personnage{team.members.length > 1 ? 's' : ''} · gardés dans ce navigateur</p>
    </div>
    <div class="actions">
      <button onclick={ongenerate}>🎲 Générer une équipe</button>
      <button onclick={onshare} disabled={!team.members.length}>Copier le lien d'équipe</button>
      <button onclick={onexport} disabled={!team.members.length}>Exporter (.json)</button>
    </div>
  </header>

  {#if team.members.length}
    <ul class="grid">
      {#each team.members as member, index (member.id)}
        <li
          class="card"
          style:--tint={member.character.colors.body}
          onpointerenter={() => (hovered = member.id)}
          onpointerleave={() => (hovered = null)}
        >
          <button class="open" onclick={() => onopen(member.id)} aria-label={`Ouvrir ${member.character.name ?? 'le personnage'}`}>
            <Avatar
              character={member.character}
              state={hovered === member.id ? 'excited' : moods[index % moods.length]}
              size={150}
              label={member.character.name}
              pixel={render.pixel}
              look={render.look}
            />
          </button>
          <div class="meta">
            <strong>{member.character.name || 'Sans nom'}</strong>
            <button class="remove" onclick={() => team.remove(member.id)} aria-label="Retirer de l'équipe" title="Retirer">✕</button>
          </div>
        </li>
      {/each}
    </ul>
  {:else}
    <div class="empty">
      <p>Pas encore d'équipe. Ajoutez des personnages depuis l'atelier, ou laissez le hasard faire.</p>
      <button onclick={ongenerate}>🎲 Générer une équipe</button>
    </div>
  {/if}
</div>

<style>
  .team {
    padding: 1.5rem;
    overflow: auto;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    justify-content: space-between;
    align-items: end;
    margin-bottom: 1.5rem;
  }
  h2 {
    margin: 0;
    font-size: 1.5rem;
    letter-spacing: -0.02em;
  }
  p {
    margin: 0.2rem 0 0;
    color: var(--muted);
    font-size: 0.88rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  button {
    font: inherit;
    font-size: 0.85rem;
    padding: 0.5rem 0.85rem;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface);
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .grid {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    gap: 1rem;
  }
  .card {
    border-radius: 20px;
    background: color-mix(in oklab, var(--tint) 14%, var(--surface));
    border: 1px solid color-mix(in oklab, var(--tint) 25%, var(--line));
    overflow: hidden;
  }
  .open {
    display: grid;
    place-items: center;
    width: 100%;
    padding: 1.5rem 0 0.75rem;
    border: none;
    background: none;
    border-radius: 0;
  }
  .meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 0.6rem 0.6rem 1rem;
  }
  .remove {
    padding: 0.2rem 0.5rem;
    background: transparent;
    border-color: transparent;
    color: var(--muted);
  }
  .remove:hover {
    border-color: var(--line);
  }
  .empty {
    display: grid;
    justify-items: start;
    gap: 1rem;
    padding: 2rem;
    border: 1px dashed var(--line);
    border-radius: 20px;
  }
</style>
