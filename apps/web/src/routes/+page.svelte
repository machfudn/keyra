<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import {
    deriveMasterKey,
    encryptPayload,
    decryptPayload,
    generateTOTP,
    generateHOTP,
    parseOtpAuthUri,
    exportEncryptedJson,
    importEncryptedJson,
    type OtpPayload,
  } from '@keyra/shared';
  import { api, type AuthSession } from '$lib/api';
  import '$lib/styles/brutal.css';
  import { toasts } from '$lib/stores/toast';
  import { masterKeyStore } from '$lib/stores/vault';
  import AuthForm from '$lib/components/AuthForm.svelte';
  import OtpCard from '$lib/components/OtpCard.svelte';
  import BrutalButton from '$lib/components/BrutalButton.svelte';
  import BrutalInput from '$lib/components/BrutalInput.svelte';
  import BrutalModal from '$lib/components/BrutalModal.svelte';
  import ExportModal from '$lib/components/ExportModal.svelte';
  import ToastContainer from '$lib/components/ToastContainer.svelte';

  interface VaultItem {
    id: string;
    version: number;
    data: OtpPayload;
    code: string;
    remaining: number;
  }

  let mode: 'login' | 'register' = 'login';
  let email = '';
  let password = '';
  let masterPassword = '';
  let useCustomMasterPassword = false;
  let authLoading = false;
  let authError = '';

  const SESSION_STORAGE_KEY = 'keyra_session';
  const KEY_VERIFIER_STORAGE_KEY = 'keyra_key_verifier';
  const KEY_VERIFIER_PLAINTEXT = 'keyra-check';

  let session: AuthSession | null = null;
  $: masterKey = $masterKeyStore;
  let items: VaultItem[] = [];
  let syncing = false;

  // Unlock state
  let unlockPassword = '';
  let unlockLoading = false;
  let unlockError = '';

  async function saveKeyVerifier(key: CryptoKey) {
    if (typeof localStorage === 'undefined') return;
    const verifier = await encryptPayload(KEY_VERIFIER_PLAINTEXT, key);
    localStorage.setItem(KEY_VERIFIER_STORAGE_KEY, JSON.stringify(verifier));
  }

  async function verifyMasterKey(key: CryptoKey): Promise<boolean> {
    if (typeof localStorage === 'undefined') return true;
    const raw = localStorage.getItem(KEY_VERIFIER_STORAGE_KEY);
    if (!raw) return true;
    try {
      const parsed = JSON.parse(raw) as { encryptedPayload: string; iv: string };
      const plain = await decryptPayload<string>(parsed.encryptedPayload, parsed.iv, key);
      return plain === KEY_VERIFIER_PLAINTEXT;
    } catch {
      return false;
    }
  }

  function persistSession(next: AuthSession | null) {
    if (typeof localStorage === 'undefined') return;
    if (next) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }

  // Search
  let searchQuery = '';
  let searchInputEl: HTMLInputElement | null = null;

  // Add / Edit Modal
  let modalOpen = false;
  let editingId: string | null = null;
  let editingVersion = 1;
  let editingBasePayload: OtpPayload | null = null;
  let issuer = '';
  let accountName = '';
  let secret = '';
  let uriInput = '';
  let savingOtp = false;

  // Backup Modal
  let backupOpen = false;
  let exportQrOpen = false;
  let importText = '';

  let timer: ReturnType<typeof setInterval> | null = null;

  $: filteredItems = items.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.data.issuer || '').toLowerCase().includes(q) ||
      (item.data.accountName || '').toLowerCase().includes(q)
    );
  });

  async function refreshCodes() {
    for (const item of items) {
      if (item.data.type === 'hotp') {
        item.code = await generateHOTP(
          item.data.secret,
          item.data.counter,
          item.data.digits,
          item.data.algorithm
        );
        item.remaining = 0;
      } else {
        const res = await generateTOTP(
          item.data.secret,
          item.data.period,
          item.data.digits,
          item.data.algorithm
        );
        item.code = res.code;
        item.remaining = res.remainingSeconds;
      }
    }
    items = [...items];
  }

  async function withAutoRefresh<T>(fn: (token: string) => Promise<T>): Promise<T> {
    if (!session) throw new Error('Not authenticated');
    try {
      return await fn(session.accessToken);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '';
      if (msg.includes('401') || msg.toLowerCase().includes('expired')) {
        const rotated = await api.refresh(session.refreshToken);
        session = {
          ...session,
          accessToken: rotated.accessToken,
          refreshToken: rotated.refreshToken,
        };
        persistSession(session);
        return await fn(session.accessToken);
      }
      throw e;
    }
  }

  async function handleAuth() {
    authError = '';
    authLoading = true;
    try {
      const res =
        mode === 'register'
          ? await api.register(email.trim(), password)
          : await api.login(email.trim(), password);

      session = {
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        email: res.user.email,
        kdfSalt: res.user.kdfSalt,
      };
      persistSession(session);

      const encryptionKeyInput =
        useCustomMasterPassword && masterPassword.trim() ? masterPassword : password;
      const derived = await deriveMasterKey(encryptionKeyInput, session.kdfSalt);
      await saveKeyVerifier(derived);
      masterKeyStore.set(derived);
      await syncVault();
      toasts.show(mode === 'register' ? 'Akun dibuat & vault terbuka!' : 'Vault terbuka!', 'success');
    } catch (e: unknown) {
      authError = e instanceof Error ? e.message : 'Autentikasi gagal';
    } finally {
      authLoading = false;
    }
  }

  async function syncVault() {
    if (!session || !masterKey) return;
    syncing = true;
    try {
      const { entries } = await withAutoRefresh((t) => api.listOtp(t));
      const decoded: VaultItem[] = [];
      for (const r of entries) {
        if (r.deletedAt) continue;
        try {
          const data = await decryptPayload<OtpPayload>(
            r.encryptedPayload,
            r.iv,
            masterKey
          );
          decoded.push({ id: r.id, version: r.version, data, code: '------', remaining: 30 });
        } catch {
          // Skip records that fail to decrypt with current master key
        }
      }
      items = decoded;
      await refreshCodes();
    } catch (e: unknown) {
      toasts.show(e instanceof Error ? e.message : 'Gagal sinkronisasi', 'error');
    } finally {
      syncing = false;
    }
  }

  function openAddModal() {
    editingId = null;
    editingVersion = 1;
    editingBasePayload = null;
    issuer = '';
    accountName = '';
    secret = '';
    uriInput = '';
    modalOpen = true;
  }

  function openEditModal(id: string) {
    const found = items.find((i) => i.id === id);
    if (!found) return;
    editingId = found.id;
    editingVersion = found.version;
    editingBasePayload = found.data;
    issuer = found.data.issuer;
    accountName = found.data.accountName;
    secret = found.data.secret;
    uriInput = '';
    modalOpen = true;
  }

  function handleUriPaste() {
    const raw = uriInput.trim();
    if (!raw.startsWith('otpauth://')) return;
    try {
      const parsed = parseOtpAuthUri(raw);
      issuer = parsed.issuer || issuer;
      accountName = parsed.accountName || accountName;
      secret = parsed.secret || secret;
      uriInput = '';
      toasts.show('URI otpauth:// berhasil dibaca!', 'success');
    } catch (e: unknown) {
      toasts.show(e instanceof Error ? e.message : 'URI tidak valid', 'error');
    }
  }

  async function saveOtp() {
    if (!session || !masterKey) return;
    if (!issuer.trim() || !secret.trim()) {
      toasts.show('Issuer dan Secret wajib diisi', 'error');
      return;
    }

    savingOtp = true;
    try {
      const payload: OtpPayload = editingBasePayload
        ? {
            ...editingBasePayload,
            issuer: issuer.trim(),
            accountName: accountName.trim(),
            secret: secret.trim().replace(/\s+/g, '').toUpperCase(),
          }
        : {
            type: 'totp',
            issuer: issuer.trim(),
            accountName: accountName.trim(),
            secret: secret.trim().replace(/\s+/g, '').toUpperCase(),
            digits: 6,
            period: 30,
            algorithm: 'SHA1',
          };

      const blob = await encryptPayload(payload, masterKey);
      if (editingId) {
        await withAutoRefresh((t) =>
          api.updateOtp(t, editingId!, blob.encryptedPayload, blob.iv, editingVersion)
        );
        toasts.show('OTP berhasil diperbarui!', 'success');
      } else {
        await withAutoRefresh((t) =>
          api.createOtp(t, crypto.randomUUID(), blob.encryptedPayload, blob.iv)
        );
        toasts.show('OTP baru ditambahkan!', 'success');
      }
      modalOpen = false;
      await syncVault();
    } catch (e: unknown) {
      toasts.show(e instanceof Error ? e.message : 'Gagal menyimpan OTP', 'error');
    } finally {
      savingOtp = false;
    }
  }

  async function deleteOtp(id: string) {
    if (!session) return;
    try {
      await withAutoRefresh((t) => api.deleteOtp(t, id));
      items = items.filter((i) => i.id !== id);
      toasts.show('OTP dihapus', 'info');
    } catch (e: unknown) {
      toasts.show(e instanceof Error ? e.message : 'Gagal menghapus OTP', 'error');
    }
  }

  async function incrementHotp(id: string) {
    const item = items.find((i) => i.id === id);
    if (!item || !session || !masterKey || item.data.type !== 'hotp') return;
    try {
      const updated: OtpPayload = { ...item.data, counter: item.data.counter + 1 };
      const blob = await encryptPayload(updated, masterKey);
      await withAutoRefresh((t) =>
        api.updateOtp(t, item.id, blob.encryptedPayload, blob.iv, item.version)
      );
      await syncVault();
    } catch (e: unknown) {
      toasts.show(e instanceof Error ? e.message : 'Gagal update counter', 'error');
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toasts.show(`Kode ${code} disalin!`, 'success');
    } catch {
      toasts.show('Gagal menyalin ke clipboard', 'error');
    }
  }

  async function handleExport() {
    if (!masterKey) return;
    const json = await exportEncryptedJson(
      items.map((i) => i.data),
      masterKey
    );
    await navigator.clipboard.writeText(json);
    toasts.show('Backup terenkripsi disalin ke clipboard!', 'success');
  }

  async function handleImport() {
    if (!masterKey || !session || !importText.trim()) return;
    try {
      const payloads = await importEncryptedJson(importText.trim(), masterKey);
      for (const p of payloads) {
        const blob = await encryptPayload(p, masterKey);
        await withAutoRefresh((t) =>
          api.createOtp(t, crypto.randomUUID(), blob.encryptedPayload, blob.iv)
        );
      }
      importText = '';
      backupOpen = false;
      toasts.show(`${payloads.length} OTP berhasil diimpor!`, 'success');
      await syncVault();
    } catch (e: unknown) {
      toasts.show(e instanceof Error ? e.message : 'Gagal mengimpor backup', 'error');
    }
  }

  async function handleUnlock() {
    if (!session) return;
    unlockError = '';
    unlockLoading = true;
    try {
      const candidateKey = await deriveMasterKey(unlockPassword, session.kdfSalt);
      const valid = await verifyMasterKey(candidateKey);
      if (!valid) {
        throw new Error('Master password salah');
      }
      masterKeyStore.set(candidateKey);
      await syncVault();
      unlockPassword = '';
      toasts.show('Vault terbuka!', 'success');
    } catch (e: unknown) {
      masterKeyStore.set(null);
      unlockError = e instanceof Error ? e.message : 'Master password salah atau gagal membuka vault';
    } finally {
      unlockLoading = false;
    }
  }

  function lockVault() {
    masterKeyStore.set(null);
    items = [];
    password = '';
    masterPassword = '';
    unlockPassword = '';
    unlockError = '';
    searchQuery = '';
    modalOpen = false;
    backupOpen = false;
    exportQrOpen = false;
    toasts.show('Vault dikunci', 'info');
  }

  async function logout() {
    const refreshToken = session?.refreshToken;
    if (refreshToken) {
      try {
        await api.logout(refreshToken);
      } catch {
        // Best-effort revoke on server
      }
    }
    session = null;
    persistSession(null);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(KEY_VERIFIER_STORAGE_KEY);
    }
    masterKeyStore.set(null);
    items = [];
    password = '';
    masterPassword = '';
    unlockPassword = '';
    unlockError = '';
    searchQuery = '';
    modalOpen = false;
    backupOpen = false;
    exportQrOpen = false;
    toasts.show('Berhasil keluar', 'info');
  }

  function handleGlobalKeydown(e: KeyboardEvent) {
    if (!session || modalOpen || backupOpen) return;
    if (e.key === '/' && document.activeElement !== searchInputEl) {
      e.preventDefault();
      searchInputEl?.focus();
    }
  }

  onMount(() => {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as AuthSession;
          if (parsed?.accessToken && parsed?.refreshToken && parsed?.email && parsed?.kdfSalt) {
            session = parsed;
          }
        } catch {
          localStorage.removeItem(SESSION_STORAGE_KEY);
        }
      }
    }
    if (session && $masterKeyStore) {
      syncVault();
    }
    timer = setInterval(refreshCodes, 1000);
  });

  onDestroy(() => {
    if (timer) clearInterval(timer);
  });
</script>

<svelte:window on:keydown={handleGlobalKeydown} />

{#if !session}
  <main class="page-center">
    <AuthForm
      bind:mode
      bind:email
      bind:password
      bind:masterPassword
      bind:useCustomMasterPassword
      loading={authLoading}
      errorMsg={authError}
      on:submit={handleAuth}
    />
  </main>
{:else if !masterKey}
  <main class="page-center">
    <div style="width:100%;max-width:400px;background:#fff;border:3px solid #0A0A0A;box-shadow:6px 6px 0 #0A0A0A;padding:24px;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
        <img src="/favicon.svg" alt="Keyra" class="brand-icon" />
        <span class="badge">KEYRA</span>
      </div>
      <h2 style="margin:0 0 4px 0;font-size:20px;font-weight:900;">Vault Terkunci</h2>
      <p style="margin:0 0 16px 0;font-size:13px;color:#555;">{session.email}</p>
      <form on:submit|preventDefault={handleUnlock}>
        <BrutalInput
          id="unlock-password"
          label="Master Password"
          type="password"
          bind:value={unlockPassword}
          placeholder="Masukkan master password"
          required
        />
        {#if unlockError}
          <p style="color:#d00000;font-size:12px;font-weight:700;margin:8px 0 0 0;">{unlockError}</p>
        {/if}
        <div style="display:flex;gap:8px;margin-top:16px;">
          <BrutalButton type="submit" disabled={unlockLoading}>
            {unlockLoading ? 'Membuka...' : 'Buka Kunci'}
          </BrutalButton>
          <BrutalButton type="button" variant="danger" on:click={logout} disabled={unlockLoading}>
            Keluar
          </BrutalButton>
        </div>
      </form>
    </div>
  </main>
{:else}
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">
        <img src="/favicon.svg" alt="Keyra" class="brand-icon" />
        <span class="badge">KEYRA</span>
        <span class="user-email">{session.email}</span>
      </div>
      <div class="top-actions">
        <BrutalButton size="sm" variant="secondary" on:click={syncVault} disabled={syncing}>
          {syncing ? 'Sync...' : 'Sync'}
        </BrutalButton>
        <BrutalButton size="sm" variant="secondary" on:click={() => (backupOpen = true)}>
          Backup
        </BrutalButton>
        <BrutalButton size="sm" variant="secondary" on:click={() => (exportQrOpen = true)}>
          Export QR
        </BrutalButton>
        <a
          href="/about"
          style="display:inline-flex;align-items:center;padding:6px 10px;font-size:12px;font-weight:800;text-decoration:none;color:#0A0A0A;border:2px solid #0A0A0A;background:#FFFFFF;box-shadow:2px 2px 0 #0A0A0A;"
        >
          Tentang
        </a>
        <BrutalButton size="sm" variant="secondary" on:click={lockVault}>
          Kunci
        </BrutalButton>
        <BrutalButton size="sm" variant="danger" on:click={logout}>
          Keluar
        </BrutalButton>
      </div>
    </div>
  </header>

  <main class="container">
    <div class="toolbar">
      <div class="search-box">
        <BrutalInput
          id="search-otp"
          type="search"
          bind:inputEl={searchInputEl}
          bind:value={searchQuery}
          placeholder="Cari issuer atau akun... (tekan /)"
        />
      </div>
      <BrutalButton on:click={openAddModal}>+ Tambah OTP</BrutalButton>
    </div>

    {#if filteredItems.length === 0}
      <div class="empty-state">
        {#if items.length === 0}
          <h3>Vault Masih Kosong</h3>
          <p>Tambahkan akun 2FA pertama Anda dengan tombol <strong>+ Tambah OTP</strong>.</p>
        {:else}
          <h3>Tidak Ditemukan</h3>
          <p>Tidak ada OTP yang cocok dengan pencarian "{searchQuery}".</p>
        {/if}
      </div>
    {:else}
      <section class="grid">
        {#each filteredItems as item (item.id)}
          <OtpCard
            id={item.id}
            data={item.data}
            code={item.code}
            remaining={item.remaining}
            on:copy={(e) => copyCode(e.detail)}
            on:edit={(e) => openEditModal(e.detail)}
            on:delete={(e) => deleteOtp(e.detail)}
            on:incrementHotp={(e) => incrementHotp(e.detail)}
          />
        {/each}
      </section>
    {/if}
  </main>

  <BrutalModal
    open={modalOpen}
    title={editingId ? 'Edit OTP' : 'Tambah OTP Baru'}
    on:close={() => (modalOpen = false)}
  >
    <form class="modal-form" on:submit|preventDefault={saveOtp}>
      {#if !editingId}
        <div class="uri-helper">
          <BrutalInput
            id="otp-uri"
            label="Paste otpauth:// URI (Opsional)"
            bind:value={uriInput}
            placeholder="otpauth://totp/GitHub:user@mail.com?secret=..."
          />
          <BrutalButton size="sm" variant="secondary" on:click={handleUriPaste}>
            Parse URI
          </BrutalButton>
        </div>
      {/if}

      <BrutalInput
        id="otp-issuer"
        label="Title / Issuer"
        bind:value={issuer}
        placeholder="Contoh: GitHub, Google, AWS"
        required
      />

      <BrutalInput
        id="otp-account"
        label="Akun / Email"
        bind:value={accountName}
        placeholder="Contoh: user@domain.com"
      />

      <BrutalInput
        id="otp-secret"
        label="Secret Key (Base32)"
        bind:value={secret}
        placeholder="JBSWY3DPEHPK3PXP"
        mono
        required
      />

      <div class="modal-actions">
        <BrutalButton variant="secondary" on:click={() => (modalOpen = false)}>
          Batal
        </BrutalButton>
        <BrutalButton type="submit" disabled={savingOtp}>
          {savingOtp ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Tambah OTP'}
        </BrutalButton>
      </div>
    </form>
  </BrutalModal>

  <ExportModal bind:open={exportQrOpen} accounts={items.map((i) => i.data)} />

  <BrutalModal open={backupOpen} title="Backup & Restore Terenkripsi" on:close={() => (backupOpen = false)}>
    <div class="modal-form">
      <p class="backup-desc">
        Ekspor atau impor seluruh vault dalam format JSON terenkripsi (menggunakan Master Password Anda).
      </p>
      <BrutalButton variant="secondary" fullWidth on:click={handleExport}>
        Salin Backup Terenkripsi ke Clipboard
      </BrutalButton>

      <div class="divider">ATAU IMPOR</div>

      <textarea
        class="backup-textarea mono"
        rows="5"
        bind:value={importText}
        placeholder="Tempel JSON backup terenkripsi di sini..."
      ></textarea>

      <BrutalButton fullWidth on:click={handleImport} disabled={!importText.trim()}>
        Impor Backup
      </BrutalButton>
    </div>
  </BrutalModal>
{/if}

<ToastContainer />

<style>
  .page-center {
    min-height: 100dvh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px 0;
  }

  .topbar {
    position: sticky;
    top: 0;
    z-index: 40;
    background: var(--bg-surface);
    border-bottom: var(--border);
  }

  .topbar-inner {
    max-width: 1040px;
    margin: 0 auto;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .badge {
    background: var(--accent);
    border: var(--border);
    box-shadow: var(--shadow-sm);
    padding: 4px 10px;
    font-weight: 800;
    font-size: 0.95rem;
    letter-spacing: 0.04em;
  }

  .user-email {
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--ink-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .top-actions {
    display: flex;
    gap: 8px;
  }

  .container {
    max-width: 1040px;
    margin: 0 auto;
    padding: 20px 16px 48px;
  }

  .toolbar {
    display: flex;
    gap: 12px;
    align-items: flex-end;
    margin-bottom: 20px;
    flex-wrap: wrap;
  }

  .search-box {
    flex: 1;
    min-width: 220px;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
    gap: 16px;
  }

  .empty-state {
    background: var(--bg-surface);
    border: var(--border);
    box-shadow: var(--shadow);
    padding: 36px 20px;
    text-align: center;
  }

  .empty-state h3 {
    margin: 0 0 8px;
    font-size: 1.15rem;
    font-weight: 800;
    text-transform: uppercase;
  }

  .empty-state p {
    margin: 0;
    color: var(--ink-muted);
    font-size: 0.9rem;
  }

  .modal-form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .uri-helper {
    display: flex;
    gap: 8px;
    align-items: flex-end;
    padding-bottom: 10px;
    border-bottom: 2px dashed var(--ink);
  }

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 6px;
  }

  .backup-desc {
    margin: 0;
    font-size: 0.85rem;
    color: var(--ink-muted);
    line-height: 1.4;
  }

  .divider {
    text-align: center;
    font-size: 0.72rem;
    font-weight: 800;
    color: var(--ink-muted);
    letter-spacing: 0.08em;
  }

  .backup-textarea {
    width: 100%;
    padding: 10px;
    border: var(--border);
    background: var(--bg-paper);
    color: var(--ink);
    font-size: 0.8rem;
    resize: vertical;
  }
  .brand-icon {
    width: 28px;
    height: 28px;
    border: 2px solid #0A0A0A;
    box-shadow: 2px 2px 0 #0A0A0A;
    flex-shrink: 0;
  }
</style>
