<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  export let open = false;
  export let title = '';

  const dispatch = createEventDispatcher<{ close: void }>();

  function handleKeydown(e: KeyboardEvent) {
    if (open && e.key === 'Escape') {
      dispatch('close');
    }
  }
</script>

<svelte:window on:keydown={handleKeydown} />

{#if open}
  <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
  <div class="backdrop" on:click|self={() => dispatch('close')}>
    <div class="modal" role="dialog" aria-modal="true" aria-label={title}>
      <div class="modal-head">
        <h2>{title}</h2>
        <button
          type="button"
          class="close-btn"
          aria-label="Close modal"
          on:click={() => dispatch('close')}
        >
          ✕
        </button>
      </div>
      <div class="modal-body">
        <slot />
      </div>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
    background: rgba(17, 17, 17, 0.55);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }

  .modal {
    width: 100%;
    max-width: 480px;
    max-height: 90dvh;
    overflow-y: auto;
    background: var(--bg-surface);
    border: var(--border);
    box-shadow: 6px 6px 0 var(--ink);
  }

  .modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 18px;
    background: var(--accent);
    border-bottom: var(--border);
  }

  .modal-head h2 {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }

  .close-btn {
    background: var(--bg-surface);
    color: var(--ink);
    border: 2px solid var(--ink);
    width: 30px;
    height: 30px;
    font-weight: 800;
    cursor: pointer;
    display: grid;
    place-items: center;
  }

  .close-btn:hover {
    background: var(--ink);
    color: #ffffff;
  }

  .modal-body {
    padding: 18px;
  }
</style>
