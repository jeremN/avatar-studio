<script lang="ts">
  type Props = {
    label: string
    value: number
    min: number
    max: number
    step?: number
    onchange?: (value: number) => void
  }
  let { label, value = $bindable(), min, max, step = 1, onchange }: Props = $props()

  const decimals = $derived(step < 1 ? String(step).split('.')[1]?.length ?? 2 : 0)
  // Values are kept at the slider's precision, which is also what a link keeps.
  const set = (raw: number) => {
    const next = Number(Math.min(max, Math.max(min, raw)).toFixed(decimals)) || 0
    value = next
    onchange?.(next)
  }
</script>

<label class="slider">
  <span class="label">{label}</span>
  <input
    type="range"
    {min}
    {max}
    {step}
    value={value}
    oninput={event => set(Number(event.currentTarget.value))}
  />
  <input
    class="number"
    type="number"
    {min}
    {max}
    {step}
    value={value}
    onchange={event => set(Number(event.currentTarget.value))}
    aria-label={label}
  />
</label>

<style>
  .slider {
    display: grid;
    grid-template-columns: 6.5rem minmax(0, 1fr) 4rem;
    align-items: center;
    gap: 0.6rem;
    font-size: 0.82rem;
  }
  .label {
    color: var(--muted);
  }
  input[type='range'] {
    width: 100%;
    accent-color: var(--ink);
  }
  .number {
    width: 100%;
    font: inherit;
    font-variant-numeric: tabular-nums;
    padding: 0.2rem 0.35rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--field);
    color: var(--ink);
  }
</style>
