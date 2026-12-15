<script lang="ts">
  import QRCode from 'qrcode';
  import { encodeOtpAuthMigration, type OtpPayload } from '@keyra/shared';
  import BrutalModal from './BrutalModal.svelte';
  import BrutalButton from './BrutalButton.svelte';
  import { toasts } from '$lib/stores/toast';

  export let open = false;
  export let accounts: { id: string; payload: OtpPayload }[] = [];

  let selectedIds: Set<string> = new Set();
  let qrDataUrls: string[] = [];
  let migrationUris: string[] = [];
  let activeIndex = 0;

  $: if (open && accounts.length > 0 && selectedIds.size === 0 && qrDataUrls.length === 0) {
    selectedIds = new Set(accounts.map((a) => a.id));
  }

  function reset() {
    qrDataUrls = [];
    migrationUris = [];
    activeIndex = 0;
    selectedIds = new Set();
    open = false;
  }

  function toggleAccount(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    selectedIds = next;
  }

  async function generateExport() {
    const chosen = accounts.filter((a) => selectedIds.has(a.id)).map((a) => a.payload);
    if (chosen.length === 0) {
      toasts.show('Pilih minimal satu akun untuk di-export.', 'error');
      return;
    }

    try {
      const uris = encodeOtpAuthMigration(chosen, 10);
      const urls = await Promise.all(
        uris.map((uri) =>
          QRCode.toDataURL(uri, {
            width: 280,
            margin: 2,
            color: { dark: '#0A0A0A', light: '#FFFFFF' },
          })
        )
      );
      migrationUris = uris;
      qrDataUrls = urls;
      activeIndex = 0;
      toasts.show(`Berhasil membuat ${urls.length} QR code export untuk ${chosen.length} akun.`, 'success');
    } catch (err) {
      toasts.show(err instanceof Error ? err.message : 'Gagal membuat QR code export.', 'error');
    }
  }

  async function copyCurrentUri() {
    const uri = migrationUris[activeIndex];
    if (!uri) return;
    try {
      await navigator.clipboard.writeText(uri);
      toasts.show('Migration URI disalin ke clipboard.', 'success');
    } catch {
      toasts.show('Gagal menyalin migration URI.', 'error');
    }
  }
</script>

<BrutalModal bind:open title="Export Accounts (QR)" on:close={reset}>
  {#if qrDataUrls.length === 0}
    <p class="hint">
      Select accounts to export as a Google Authenticator compatible QR code
      (<code>otpauth-migration://</code>).
    </p>

    <div class="account-list">
      {#each accounts as acc (acc.id)}
        <label class="account-row">
          <input
            type="checkbox"
            checked={selectedIds.has(acc.id)}
            on:change={() => toggleAccount(acc.id)}
          />
          <span class="acc-name">
            <strong>{acc.payload.issuer || 'Unknown'}</strong>
            <small>{acc.payload.accountName}</small>
          </span>
        </label>
      {/each}
    </div>

    <div class="actions">
      <BrutalButton variant="secondary" on:click={reset}>Cancel</BrutalButton>
      <BrutalButton on:click={generateExport}>Generate QR</BrutalButton>
    </div>
  {:else}
    <div class="qr-stage">
      <img src={qrDataUrls[activeIndex]} alt="Export QR Code" class="qr-img" />
      {#if qrDataUrls.length > 1}
        <div class="batch-nav">
          <BrutalButton
            variant="secondary"
            size="sm"
            disabled={activeIndex === 0}
            on:click={() => (activeIndex -= 1)}
          >
            Prev
          </BrutalButton>
          <span>QR {activeIndex + 1} / {qrDataUrls.length}</span>
          <BrutalButton
            variant="secondary"
            size="sm"
            disabled={activeIndex === qrDataUrls.length - 1}
            on:click={() => (activeIndex += 1)}
          >
            Next
          </BrutalButton>
        </div>
      {/if}
      <div class="actions">
        <BrutalButton variant="secondary" on:click={copyCurrentUri}>Copy URI</BrutalButton>
        <BrutalButton on:click={reset}>Done</BrutalButton>
      </div>
    </div>
  {/if}
</BrutalModal>

<style>
  .hint {
    font-size: 0.9rem;
    margin-bottom: 12px;
  }
  .account-list {
    max-height: 240px;
    overflow-y: auto;
    border: 2px solid #0a0a0a;
    padding: 8px;
    margin-bottom: 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .account-row {
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
  }
  .acc-name {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
  }
  .qr-stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }
  .qr-img {
    border: 3px solid #0a0a0a;
    background: #ffffff;
  }
  .batch-nav {
    display: flex;
    align-items: center;
    gap: 12px;
    font-weight: 700;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    width: 100%;
  }
</style>
