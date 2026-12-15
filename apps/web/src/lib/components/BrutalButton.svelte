<script lang="ts">
  export let variant: 'primary' | 'secondary' | 'danger' | 'ghost' = 'primary';
  export let size: 'sm' | 'md' = 'md';
  export let type: 'button' | 'submit' | 'reset' = 'button';
  export let disabled = false;
  export let fullWidth = false;
</script>

<button
  {type}
  {disabled}
  class="brutal-btn {variant} {size}"
  class:full={fullWidth}
  on:click
>
  <slot />
</button>

<style>
  .brutal-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    border: var(--border);
    box-shadow: var(--shadow-sm);
    cursor: pointer;
    transition: transform 0.08s ease, box-shadow 0.08s ease, background-color 0.12s ease;
    color: var(--ink);
    white-space: nowrap;
  }

  .brutal-btn.md {
    padding: 10px 16px;
    font-size: 0.875rem;
  }

  .brutal-btn.sm {
    padding: 6px 10px;
    font-size: 0.75rem;
  }

  .brutal-btn.full {
    width: 100%;
  }

  .brutal-btn.primary {
    background: var(--accent);
  }

  .brutal-btn.primary:hover:not(:disabled) {
    background: var(--accent-hover);
  }

  .brutal-btn.secondary {
    background: var(--bg-surface);
  }

  .brutal-btn.secondary:hover:not(:disabled) {
    background: var(--bg-muted);
  }

  .brutal-btn.danger {
    background: var(--danger);
    color: #ffffff;
  }

  .brutal-btn.ghost {
    background: transparent;
    box-shadow: none;
    border-color: transparent;
  }

  .brutal-btn.ghost:hover:not(:disabled) {
    background: var(--bg-muted);
    border-color: var(--ink);
  }

  .brutal-btn:active:not(:disabled) {
    transform: translate(2px, 2px);
    box-shadow: 0 0 0 var(--ink);
  }

  .brutal-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
</style>
