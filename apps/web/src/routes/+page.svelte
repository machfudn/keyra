<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import {
    deriveMasterKey,
    encryptPayload,
    decryptPayload,
    generateTOTP,
    generateHOTP,
    parseOtpAuthUri,
    parseGoogleMigrationUri,
    toOtpAuthUri,
    exportEncryptedJson,
    importEncryptedJson,
    type OtpPayload,
  } from '@keyra/shared';
  import { api, type AuthSession } from '$lib/api';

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
  let session: AuthSession | null = null;
  let masterKey: CryptoKey | null = null;
  let items: VaultItem[] = [];
  let statusMsg = '';
  let errorMsg = '';

  // Add / Edit form
  let showAdd = false;
  let editingId: string | null = null;
  let editingVersion = 1;
  let issuer = '';
  let accountName = '';
  let secret = '';
  let showScanner = false;
  let importText = '';

  let timer: ReturnType<typeof setInterval> | null = null;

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
        session = { ...session, accessToken: rotated.accessToken, refreshToken: rotated.refreshToken };
        return await fn(session.accessToken);
      }
      throw e;
    }
  }

  async function incrementHotp(item: VaultItem) {
    if (!session || !masterKey) return;
    const updated: OtpPayload = { ...item.data, counter: item.data.counter + 1 };
    const blob = await encryptPayload(updated, masterKey);
    await withAutoRefresh((t) =>
      api.updateOtp(t, item.id, blob.encryptedPayload, blob.iv, item.version)
    );
    await syncVault();
  }

  onMount(() => {
    timer = setInterval(refreshCodes, 1000);
  });

  onDestroy(() => {
    if (timer) clearInterval(timer);
  });

  async function handleAuth() {
    errorMsg = '';
    statusMsg = '';
    try {
      const res =
        mode === 'register'
          ? await api.register(email, password)
          : await api.login(email, password);
      session = {
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        email: res.user.email,
        kdfSalt: res.user.kdfSalt,
      };
      masterKey = await deriveMasterKey(masterPassword || password, session.kdfSalt);
      await syncVault();
    } catch (e: unknown) {
      errorMsg = e instanceof Error ? e.message : 'Auth failed';
    }
  }

  interface OutboxOp {
    op: 'create' | 'update' | 'delete';
    id: string;
    encryptedPayload?: string;
    iv?: string;
    version?: number;
  }

  function getOutbox(): OutboxOp[] {
    try {
      return JSON.parse(localStorage.getItem('keyra_outbox') || '[]');
    } catch {
      return [];
    }
  }

  function setOutbox(ops: OutboxOp[]) {
    localStorage.setItem('keyra_outbox', JSON.stringify(ops));
  }

  async function flushOutbox() {
    if (!session) return;
    const ops = getOutbox();
    if (ops.length === 0) return;
    const remaining: OutboxOp[] = [];
    for (const item of ops) {
      try {
        if (item.op === 'create' && item.encryptedPayload && item.iv) {
          await withAutoRefresh((t) => api.createOtp(t, item.encryptedPayload!, item.iv!, item.id));
        } else if (item.op === 'update' && item.encryptedPayload && item.iv && item.version) {
          await withAutoRefresh((t) => api.updateOtp(t, item.id, item.encryptedPayload!, item.iv!, item.version!));
        } else if (item.op === 'delete') {
          await withAutoRefresh((t) => api.deleteOtp(t, item.id));
        }
      } catch {
        remaining.push(item);
      }
    }
    setOutbox(remaining);
  }

  async function syncVault() {
    if (!session || !masterKey) return;
    await flushOutbox();
    const { entries } = await withAutoRefresh((t) => api.listOtp(t));
    const decoded: VaultItem[] = [];
    for (const rec of entries) {
      const data = await decryptPayload<OtpPayload>(
        { encryptedPayload: rec.encryptedPayload, iv: rec.iv },
        masterKey
      );
      const totp = await generateTOTP(data.secret, data.period, data.digits, data.algorithm);
      decoded.push({
        id: rec.id,
        version: rec.version,
        data,
        code: totp.code,
        remaining: totp.remainingSeconds,
      });
    }
    items = decoded;
    const pending = getOutbox().length;
    statusMsg = pending > 0 ? `Synced (${pending} pending offline)` : `Synced ${items.length} accounts`;
  }

  async function addEntry(payload: OtpPayload) {
    if (!session || !masterKey) return;
    const id = crypto.randomUUID();
    const blob = await encryptPayload(payload, masterKey);
    try {
      await withAutoRefresh((t) => api.createOtp(t, blob.encryptedPayload, blob.iv, id));
      await syncVault();
    } catch {
      setOutbox([...getOutbox(), { op: 'create', id, encryptedPayload: blob.encryptedPayload, iv: blob.iv }]);
      const totp = await generateTOTP(payload.secret, payload.period, payload.digits, payload.algorithm);
      items = [...items, { id, version: 1, data: payload, code: totp.code, remaining: totp.remainingSeconds }];
      statusMsg = 'Disimpan offline (antrean sync)';
    }
  }

  async function handleManualAdd() {
    if (!session || !masterKey) return;
    const payload: OtpPayload = {
      issuer: issuer || 'Custom',
      accountName: accountName || 'Account',
      secret: secret.toUpperCase().replace(/\s+/g, ''),
      type: 'totp',
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      counter: 0,
    };
    if (editingId) {
      const blob = await encryptPayload(payload, masterKey);
      await api.updateOtp(session.accessToken, editingId, blob.encryptedPayload, blob.iv, editingVersion);
      editingId = null;
      await syncVault();
    } else {
      await addEntry(payload);
    }
    issuer = '';
    accountName = '';
    secret = '';
    showAdd = false;
  }

  function startEdit(item: VaultItem) {
    editingId = item.id;
    editingVersion = item.version;
    issuer = item.data.issuer;
    accountName = item.data.accountName;
    secret = item.data.secret;
    showAdd = true;
  }

  async function handleDelete(id: string) {
    if (!session) return;
    try {
      await withAutoRefresh((t) => api.deleteOtp(t, id));
      await syncVault();
    } catch {
      setOutbox([...getOutbox(), { op: 'delete', id }]);
      items = items.filter((i) => i.id !== id);
      statusMsg = 'Dihapus offline (antrean sync)';
    }
  }

  async function startQrScanner() {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (cap?.isNativePlatform?.()) {
      try {
        const modName = '@capacitor-mlkit/barcode-scanning';
        const { BarcodeScanner } = await import(/* @vite-ignore */ modName);
        const { barcodes } = await BarcodeScanner.scan();
        if (barcodes?.[0]?.rawValue) {
          await handleImportString(barcodes[0].rawValue);
        }
        return;
      } catch {
        // Fallback to web scanner if native plugin unavailable
      }
    }
    showScanner = true;
    const { Html5Qrcode } = await import('html5-qrcode');
    setTimeout(async () => {
      const scanner = new Html5Qrcode('qr-reader');
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: 250 },
        async (decodedText) => {
          await scanner.stop();
          showScanner = false;
          await handleImportString(decodedText);
        },
        () => {}
      );
    }, 100);
  }

  async function handleImportString(raw: string) {
    if (!session || !masterKey) return;
    errorMsg = '';
    try {
      let imported: OtpPayload[] = [];
      const trimmed = raw.trim();
      if (trimmed.startsWith('otpauth-migration://')) {
        imported = parseGoogleMigrationUri(trimmed);
      } else if (trimmed.startsWith('otpauth://')) {
        imported = trimmed.split('\n').filter(Boolean).map(parseOtpAuthUri);
      } else {
        const pass = prompt('Masukkan passphrase file backup JSON terenkripsi:') || '';
        imported = await importEncryptedJson(trimmed, pass);
      }
      const blobs = await Promise.all(imported.map((e) => encryptPayload(e, masterKey!)));
      await api.bulkImportOtp(session.accessToken, blobs);
      importText = '';
      await syncVault();
    } catch (e: unknown) {
      errorMsg = e instanceof Error ? e.message : 'Import failed';
    }
  }

  async function handleExportEncrypted() {
    const pass = prompt('Buat passphrase untuk enkripsi file backup:') || '';
    if (!pass) return;
    const json = await exportEncryptedJson(
      items.map((i) => i.data),
      pass
    );
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'keyra-backup.json';
    a.click();
  }

  function handleExportUris() {
    const text = items.map((i) => toOtpAuthUri(i.data)).join('\n');
    navigator.clipboard.writeText(text);
    statusMsg = 'Copied otpauth:// URIs to clipboard';
  }
</script>

<main style="max-width:520px;margin:2rem auto;padding:1rem;">
  <h1 style="margin-bottom:0.5rem;">Keyra</h1>
  {#if errorMsg}<p style="color:#f87171;">{errorMsg}</p>{/if}
  {#if statusMsg}<p style="color:#34d399;">{statusMsg}</p>{/if}

  {#if !session}
    <div style="background:#1e293b;padding:1.5rem;border-radius:12px;">
      <div style="display:flex;gap:0.5rem;margin-bottom:1rem;">
        <button on:click={() => (mode = 'login')}>Login</button>
        <button on:click={() => (mode = 'register')}>Register</button>
      </div>
      <input bind:value={email} placeholder="Email" type="email" style="width:100%;margin-bottom:0.5rem;padding:0.5rem;" />
      <input bind:value={password} placeholder="Account Password" type="password" style="width:100%;margin-bottom:0.5rem;padding:0.5rem;" />
      <input bind:value={masterPassword} placeholder="E2EE Master Password (opsional jika sama)" type="password" style="width:100%;margin-bottom:1rem;padding:0.5rem;" />
      <button on:click={handleAuth} style="width:100%;padding:0.75rem;">{mode === 'login' ? 'Masuk' : 'Daftar'}</button>
    </div>
  {:else}
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:1rem;">
      <button on:click={() => (showAdd = !showAdd)}>+ Tambah Manual</button>
      <button on:click={startQrScanner}>Scan QR</button>
      <button on:click={syncVault}>Sync</button>
      <button on:click={handleExportEncrypted}>Export JSON</button>
      <button on:click={handleExportUris}>Export URI</button>
      <button on:click={() => { session = null; masterKey = null; items = []; }}>Logout</button>
    </div>

    {#if showScanner}
      <div id="qr-reader" style="width:100%;margin-bottom:1rem;"></div>
    {/if}

    {#if showAdd}
      <div style="background:#1e293b;padding:1rem;border-radius:8px;margin-bottom:1rem;">
        <input bind:value={issuer} placeholder="Issuer (e.g. GitHub)" style="width:100%;margin-bottom:0.5rem;padding:0.4rem;" />
        <input bind:value={accountName} placeholder="Account (e.g. user@mail.com)" style="width:100%;margin-bottom:0.5rem;padding:0.4rem;" />
        <input bind:value={secret} placeholder="Base32 Secret" style="width:100%;margin-bottom:0.5rem;padding:0.4rem;" />
        <button on:click={handleManualAdd}>Simpan</button>
      </div>
    {/if}

    <div style="margin-bottom:1rem;">
      <textarea bind:value={importText} placeholder="Paste otpauth://, otpauth-migration://, atau Encrypted JSON..." rows="2" style="width:100%;padding:0.4rem;"></textarea>
      <button on:click={() => handleImportString(importText)}>Import</button>
    </div>

    {#each items as item (item.id)}
      <div style="background:#1e293b;padding:1rem;border-radius:10px;margin-bottom:0.75rem;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:0.85rem;color:#94a3b8;">{item.data.issuer} — {item.data.accountName}</div>
          <div style="font-size:1.75rem;font-weight:bold;letter-spacing:0.15em;">{item.code}</div>
        </div>
        <div style="text-align:right;">
          {#if item.data.type === 'hotp'}
            <button on:click={() => incrementHotp(item)}>+1</button>
          {:else}
            <div style="font-size:0.8rem;color:#38bdf8;">{item.remaining}s</div>
          {/if}
          <button on:click={() => navigator.clipboard.writeText(item.code)}>Copy</button>
          <button on:click={() => startEdit(item)}>Edit</button>
          <button on:click={() => handleDelete(item.id)} style="color:#f87171;">Del</button>
        </div>
      </div>
    {/each}
  {/if}
</main>
