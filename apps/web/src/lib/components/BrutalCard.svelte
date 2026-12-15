<script lang="ts">
  export let padding = '20px';
  export let accent = false;
</script>

<div class="brutal-card" class:accent style="padding: {padding};">
  <slot />
</div>

<style>
  .brutal-card {
    background: var(--bg-surface);
    border: var(--border);
    box-shadow: var(--shadow);
  }

  .brutal-card.accent {
    background: var(--accent);
  }
</style>
