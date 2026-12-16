<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import BrutalButton from './BrutalButton.svelte';
  import BrutalCard from './BrutalCard.svelte';
  import BrutalInput from './BrutalInput.svelte';

  export let mode: 'login' | 'register' = 'login';
  export let email = '';
  export let password = '';
  export let masterPassword = '';
  export let useCustomMasterPassword = false;
  export let loading = false;
  export let errorMsg = '';

  const dispatch = createEventDispatcher<{ submit: void }>();
</script>

<div class="auth-wrap">
  <div class="brand-banner">
    <div class="brand-badge" aria-hidden="true">
    <img src="/favicon.svg" alt="Keyra" class="brand-logo" />
  </div>
    <div>
      <h1>KEYRA</h1>
      <p>Zero-Knowledge 2FA Authenticator</p>
    </div>
  </div>

  <BrutalCard padding="24px">
    <div class="tabs" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'login'}
        class="tab"
        class:active={mode === 'login'}
        on:click={() => (mode = 'login')}
      >
        Masuk
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'register'}
        class="tab"
        class:active={mode === 'register'}
        on:click={() => (mode = 'register')}
      >
        Daftar
      </button>
    </div>

    {#if errorMsg}
      <div class="error-box" role="alert">{errorMsg}</div>
    {/if}

    <form class="form" on:submit|preventDefault={() => dispatch('submit')}>
      <BrutalInput
        id="auth-email"
        label="Email"
        type="email"
        bind:value={email}
        placeholder="kamu@domain.com"
        autocomplete="email"
        required
      />

      <BrutalInput
        id="auth-password"
        label="Password Akun"
        type="password"
        bind:value={password}
        placeholder="Minimal 8 karakter"
        autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
        required
      />

      <label class="advanced-toggle">
        <input type="checkbox" bind:checked={useCustomMasterPassword} />
        <span>Gunakan Master Password terpisah (Opsional)</span>
      </label>

      {#if useCustomMasterPassword}
        <BrutalInput
          id="auth-master"
          label="Master Password (Enkripsi Lokal)"
          type="password"
          bind:value={masterPassword}
          placeholder="Tidak pernah dikirim ke server"
          autocomplete="off"
          required
        />
      {/if}

      <div class="encryption-badge">
        <span class="badge-dot" aria-hidden="true"></span>
        <span>
          <strong>Enkripsi Lokal Aktif:</strong> Vault OTP dienkripsi langsung di perangkat Anda
          {useCustomMasterPassword ? ' menggunakan Master Password.' : ' menggunakan Password Akun.'}
        </span>
      </div>

      <BrutalButton type="submit" fullWidth disabled={loading}>
        {loading
          ? 'Memproses...'
          : mode === 'login'
            ? 'Buka Vault'
            : 'Buat Akun & Vault'}
      </BrutalButton>
    </form>
  </BrutalCard>
</div>

<style>
  .auth-wrap {
    width: 100%;
    max-width: 440px;
    margin: 40px auto;
    padding: 0 16px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .brand-banner {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .brand-badge {
    background: var(--accent);
    border: var(--border);
    box-shadow: var(--shadow-sm);
    padding: 10px 12px;
    font-family: var(--font-mono);
    font-weight: 800;
    font-size: 1rem;
  }

  .brand-banner h1 {
    margin: 0;
    font-size: 1.75rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1;
  }

  .brand-banner p {
    margin: 4px 0 0;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--ink-muted);
  }

  .tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-bottom: 18px;
  }

  .tab {
    padding: 10px;
    font-weight: 800;
    text-transform: uppercase;
    font-size: 0.85rem;
    letter-spacing: 0.04em;
    background: var(--bg-muted);
    color: var(--ink);
    border: var(--border);
    cursor: pointer;
  }

  .tab.active {
    background: var(--accent);
    box-shadow: var(--shadow-sm);
  }

  .error-box {
    margin-bottom: 14px;
    padding: 10px 12px;
    background: var(--danger-bg);
    color: var(--danger);
    border: 2px solid var(--danger);
    font-weight: 700;
    font-size: 0.85rem;
  }

  .form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .advanced-toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--ink);
    cursor: pointer;
    user-select: none;
  }

  .advanced-toggle input[type='checkbox'] {
    width: 16px;
    height: 16px;
    accent-color: var(--ink);
    cursor: pointer;
  }

  .encryption-badge {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 10px 12px;
    background: var(--bg);
    border: 2px solid var(--border);
    font-size: 0.78rem;
    color: var(--ink-muted);
    line-height: 1.4;
  }

  .badge-dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    margin-top: 4px;
    background: #16a34a;
    border: 1.5px solid var(--border);
  }

  .brand-logo {
    width: 28px;
    height: 28px;
    display: block;
  }
</style>
