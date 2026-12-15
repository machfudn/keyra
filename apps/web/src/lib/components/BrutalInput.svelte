<script lang="ts">
  export let id = '';
  export let label = '';
  export let type: 'text' | 'email' | 'password' | 'search' = 'text';
  export let value = '';
  export let placeholder = '';
  export let required = false;
  export let autocomplete = '';
  export let mono = false;
  export let inputEl: HTMLInputElement | null = null;

  let showPassword = false;
  $: effectiveType = type === 'password' && showPassword ? 'text' : type;
</script>

<div class="field">
  {#if label}
    <label for={id} class="label">{label}</label>
  {/if}
  <div class="input-wrap">
    <input
      {id}
      bind:this={inputEl}
      type={effectiveType}
      {placeholder}
      {required}
      {autocomplete}
      class="input"
      class:mono
      class:has-toggle={type === 'password'}
      value={value}
      on:input={(e) => (value = e.currentTarget.value)}
      on:keydown
    />
    {#if type === 'password'}
      <button
        type="button"
        class="toggle-btn"
        aria-label={showPassword ? 'Hide password' : 'Show password'}
        on:click={() => (showPassword = !showPassword)}
      >
        {showPassword ? 'HIDE' : 'SHOW'}
      </button>
    {/if}
  </div>
</div>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 100%;
  }

  .label {
    font-size: 0.78rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ink);
  }

  .input-wrap {
    position: relative;
    display: flex;
    align-items: center;
  }

  .input {
    width: 100%;
    padding: 11px 12px;
    font-size: 0.95rem;
    background: var(--bg-surface);
    color: var(--ink);
    border: var(--border);
    outline: none;
    transition: box-shadow 0.1s ease, background-color 0.1s ease;
  }

  .input.has-toggle {
    padding-right: 68px;
  }

  .input.mono {
    font-family: var(--font-mono);
  }

  .input:focus {
    background: #fffdf0;
    box-shadow: var(--shadow-sm);
  }

  .input::placeholder {
    color: #888888;
  }

  .toggle-btn {
    position: absolute;
    right: 6px;
    padding: 5px 8px;
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    background: var(--bg-muted);
    color: var(--ink);
    border: 2px solid var(--ink);
    cursor: pointer;
  }

  .toggle-btn:hover {
    background: var(--accent);
  }
</style>
