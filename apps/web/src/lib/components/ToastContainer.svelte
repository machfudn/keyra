<script lang="ts">
  import { toasts } from '$lib/stores/toast';
</script>

<div class="toast-stack" aria-live="polite">
  {#each $toasts as toast (toast.id)}
    <div class="toast {toast.type}" role="status">
      <span class="toast-msg">{toast.message}</span>
      <button
        type="button"
        class="toast-close"
        aria-label="Dismiss"
        on:click={() => toasts.dismiss(toast.id)}
      >
        ✕
      </button>
    </div>
  {/each}
</div>

<style>
  .toast-stack {
    position: fixed;
    bottom: max(20px, env(safe-area-inset-bottom));
    right: 20px;
    z-index: 100;
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-width: min(360px, calc(100vw - 40px));
  }

  .toast {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 14px;
    background: var(--bg-surface);
    color: var(--ink);
    border: var(--border);
    box-shadow: var(--shadow);
    font-weight: 700;
    font-size: 0.875rem;
  }

  .toast.success {
    background: var(--accent);
  }

  .toast.error {
    background: var(--danger);
    color: #ffffff;
  }

  .toast-close {
    background: transparent;
    border: none;
    color: inherit;
    font-weight: 800;
    cursor: pointer;
    padding: 0 4px;
  }
</style>
