<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import type { OtpPayload } from '@keyra/shared';
  import BrutalButton from './BrutalButton.svelte';

  export let id: string;
  export let data: OtpPayload;
  export let code = '------';
  export let remaining = 30;

  const dispatch = createEventDispatcher<{
    copy: string;
    edit: string;
    delete: string;
    incrementHotp: string;
  }>();

  let copied = false;

  $: period = data.type === 'totp' ? data.period : 30;
  $: progress = data.type === 'totp' ? Math.max(0, Math.min(100, (remaining / period) * 100)) : 100;
  $: urgent = data.type === 'totp' && remaining <= 5;
  $: formattedCode = code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;

  function handleCopy() {
    dispatch('copy', code);
    copied = true;
    setTimeout(() => (copied = false), 1400);
  }
</script>

<article class="otp-card">
  <div class="card-top">
    <div class="meta">
      <div class="issuer-row">
        <span class="issuer">{data.issuer || 'Tanpa Nama'}</span>
        <span class="type-pill">{data.type.toUpperCase()}</span>
      </div>
      {#if data.accountName}
        <div class="account">{data.accountName}</div>
      {/if}
    </div>

    <div class="actions">
      <BrutalButton size="sm" variant="secondary" on:click={() => dispatch('edit', id)}>
        Edit
      </BrutalButton>
      <BrutalButton size="sm" variant="danger" on:click={() => dispatch('delete', id)}>
        Hapus
      </BrutalButton>
    </div>
  </div>

  <button type="button" class="code-box" class:copied on:click={handleCopy} title="Klik untuk salin kode">
    <span class="code mono">{formattedCode}</span>
    <span class="copy-tag">{copied ? 'TERSALIN!' : 'SALIN'}</span>
  </button>

  {#if data.type === 'totp'}
    <div class="timer-row">
      <div class="bar-track">
        <div class="bar-fill" class:urgent style="width: {progress}%;"></div>
      </div>
      <span class="timer-text mono" class:urgent>{remaining}s</span>
    </div>
  {:else}
    <div class="hotp-row">
      <span class="mono counter-text">Counter: {data.counter}</span>
      <BrutalButton size="sm" variant="secondary" on:click={() => dispatch('incrementHotp', id)}>
        + Next Code
      </BrutalButton>
    </div>
  {/if}
</article>

<style>
  .otp-card {
    background: var(--bg-surface);
    border: var(--border);
    box-shadow: var(--shadow);
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .card-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
  }

  .meta {
    min-width: 0;
  }

  .issuer-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .issuer {
    font-size: 1.05rem;
    font-weight: 800;
    word-break: break-word;
  }

  .type-pill {
    font-family: var(--font-mono);
    font-size: 0.65rem;
    font-weight: 800;
    padding: 2px 6px;
    background: var(--bg-muted);
    border: 1.5px solid var(--ink);
  }

  .account {
    margin-top: 2px;
    font-size: 0.82rem;
    color: var(--ink-muted);
    word-break: break-all;
  }

  .actions {
    display: flex;
    gap: 6px;
    flex-shrink: 0;
  }

  .code-box {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px;
    background: var(--bg-paper);
    border: var(--border);
    cursor: pointer;
    color: var(--ink);
    transition: background-color 0.12s ease, transform 0.08s ease;
  }

  .code-box:hover {
    background: #fff9c4;
  }

  .code-box.copied {
    background: var(--accent);
  }

  .code-box:active {
    transform: translate(1px, 1px);
  }

  .code {
    font-size: 1.75rem;
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .copy-tag {
    font-size: 0.72rem;
    font-weight: 800;
    padding: 4px 8px;
    background: var(--bg-surface);
    border: 2px solid var(--ink);
  }

  .timer-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .bar-track {
    flex: 1;
    height: 8px;
    background: var(--bg-muted);
    border: 1.5px solid var(--ink);
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    background: var(--ink);
    transition: width 0.35s linear, background-color 0.2s ease;
  }

  .bar-fill.urgent {
    background: var(--danger);
  }

  .timer-text {
    font-size: 0.8rem;
    font-weight: 800;
    min-width: 30px;
    text-align: right;
  }

  .timer-text.urgent {
    color: var(--danger);
  }

  .hotp-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .counter-text {
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--ink-muted);
  }
</style>
