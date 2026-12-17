// Chrome Extension Popup (Manifest V3, pure Web Crypto API)
const authView = document.getElementById('auth-view');
const vaultView = document.getElementById('vault-view');
const otpList = document.getElementById('otp-list');
const statusEl = document.getElementById('status');
const toastEl = document.getElementById('toast');
let toastTimer = null;
function showToast(msg, type = 'success') {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.className = `toast ${type}`;
  toastEl.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, 2600);
}

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Decode(str) {
  const clean = str.toUpperCase().replace(/[\s=-]+/g, '');
  let bits = 0, val = 0;
  const out = [];
  for (const ch of clean) {
    const idx = BASE32.indexOf(ch);
    if (idx === -1) continue;
    val = (val << 5) | idx;
    bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 0xff); bits -= 8; }
  }
  return new Uint8Array(out);
}

async function generateTOTP(secret, period = 30, digits = 6) {
  const epoch = Math.floor(Date.now() / 1000);
  const counter = Math.floor(epoch / period);
  const remaining = period - (epoch % period);
  const cBytes = new Uint8Array(8);
  let c = BigInt(counter);
  for (let i = 7; i >= 0; i--) { cBytes[i] = Number(c & 0xffn); c >>= 8n; }
  const key = await crypto.subtle.importKey('raw', base32Decode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const hmac = new Uint8Array(await crypto.subtle.sign('HMAC', key, cBytes));
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16) | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return { code: String(bin % 10 ** digits).padStart(digits, '0'), remaining };
}

async function deriveKey(password, saltB64) {
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function encryptBlob(data, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return {
    iv: btoa(String.fromCharCode(...iv)),
    encryptedPayload: btoa(String.fromCharCode(...ct)),
  };
}

async function decryptBlob(blob, key) {
  const iv = Uint8Array.from(atob(blob.iv), (c) => c.charCodeAt(0));
  const ct = Uint8Array.from(atob(blob.encryptedPayload), (c) => c.charCodeAt(0));
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return JSON.parse(new TextDecoder().decode(pt));
}

let cachedEntries = [];
let tickTimer = null;

const searchInput = document.getElementById('search-otp');
if (searchInput) {
  searchInput.addEventListener('input', () => renderVault());
}

async function renderVault() {
  otpList.innerHTML = '';
  const q = (searchInput?.value || '').trim().toLowerCase();
  const filtered = q
    ? cachedEntries.filter(
        (item) =>
          (item.issuer || '').toLowerCase().includes(q) ||
          (item.accountName || '').toLowerCase().includes(q)
      )
    : cachedEntries;

  for (const item of filtered) {
    const { code, remaining } = await generateTOTP(item.secret, item.period || 30, item.digits || 6);
    const div = document.createElement('div');
    div.className = 'card';
    div.innerHTML = `<div><div class="issuer">${item.issuer || 'Tanpa Nama'}</div><div class="account">${item.accountName || ''}</div><div class="code">${code}</div></div><div style="text-align:right;flex-shrink:0;"><div class="timer" style="color:${remaining <= 5 ? '#ff3b30' : '#111111'}">${remaining}s</div><div class="row" style="margin:0;"><button style="width:auto;padding:4px 8px;margin:0;" data-copy="${code}">Copy</button><button class="sec" style="width:auto;padding:4px 8px;margin:0;" data-edit="${item.id || ''}">Edit</button><button class="danger" style="width:auto;padding:4px 8px;margin:0;" data-del="${item.id || ''}">Del</button></div></div>`;
    div.querySelector('[data-copy]').onclick = (e) => {
      navigator.clipboard.writeText(e.target.dataset.copy);
      e.target.textContent = 'COPIED!';
      statusEl.textContent = `Kode ${e.target.dataset.copy} disalin!`;
      setTimeout(() => {
        e.target.textContent = 'Copy';
      }, 1200);
    };
    div.querySelector('[data-edit]').onclick = (e) => {
      const id = e.target.dataset.edit;
      const found = cachedEntries.find((entry) => entry.id === id);
      if (!found) return;
      editingId = id;
      document.getElementById('add-issuer').value = found.issuer || '';
      document.getElementById('add-account').value = found.accountName || '';
      document.getElementById('add-secret').value = found.secret || '';
      document.getElementById('add-form').style.display = 'block';
    };
    div.querySelector('[data-del]').onclick = async (e) => {
      const id = e.target.dataset.del;
      if (!id) return;
      const st = await chrome.storage.local.get(['apiUrl', 'accessToken']);
      await fetch(`${st.apiUrl}/otp/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${st.accessToken}` },
      });
      await syncFromServer();
    };
    otpList.appendChild(div);
  }
}

async function flushOutbox(apiUrl, accessToken) {
  const st = await chrome.storage.local.get(['outbox']);
  const ops = Array.isArray(st.outbox) ? st.outbox : [];
  if (ops.length === 0) return;
  const remaining = [];
  for (const item of ops) {
    try {
      if (item.op === 'create') {
        await fetch(`${apiUrl}/otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ id: item.id, encryptedPayload: item.encryptedPayload, iv: item.iv }),
        });
      } else if (item.op === 'delete') {
        await fetch(`${apiUrl}/otp/${item.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
        });
      }
    } catch {
      remaining.push(item);
    }
  }
  await chrome.storage.local.set({ outbox: remaining });
}

let masterKey = null;
let editingId = null;
const unlockView = document.getElementById('unlock-view');

async function fetchWithRefresh(apiUrl, path, options = {}) {
  const st = await chrome.storage.local.get(['accessToken', 'refreshToken']);
  let token = st.accessToken;
  const doFetch = (t) =>
    fetch(`${apiUrl}${path}`, {
      ...options,
      headers: { ...(options.headers || {}), Authorization: `Bearer ${t}` },
    });
  let res = await doFetch(token);
  if (res.status === 401 && st.refreshToken) {
    const refRes = await fetch(`${apiUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: st.refreshToken, deviceName: 'Chrome Extension' }),
    });
    if (refRes.ok) {
      const refData = await refRes.json();
      await chrome.storage.local.set({
        accessToken: refData.accessToken,
        refreshToken: refData.refreshToken,
      });
      res = await doFetch(refData.accessToken);
    }
  }
  return res;
}

async function syncFromServer() {
  const st = await chrome.storage.local.get(['apiUrl', 'accessToken']);
  if (!st.apiUrl || !st.accessToken || !masterKey) return;
  await flushOutbox(st.apiUrl, st.accessToken);
  const otpRes = await fetchWithRefresh(st.apiUrl, '/otp');
  if (!otpRes.ok) throw new Error('Gagal sync dari server');
  const otpData = await otpRes.json();
  cachedEntries = await Promise.all(
    otpData.entries.map(async (e) => ({ id: e.id, ...(await decryptBlob(e, masterKey)) }))
  );
  await chrome.storage.local.set({ entries: cachedEntries });
  renderVault();
  statusEl.textContent = `Synced ${cachedEntries.length} accounts`;
}

function maskEmail(email) {
  const trimmed = String(email || '').trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex === -1) return trimmed;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (local.length <= 1) return `${local}***@${domain}`;
  if (local.length === 2) return `${local[0]}***${local[1]}@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

(async function init() {
  const st = await chrome.storage.local.get(['apiUrl', 'accessToken', 'kdfSalt', 'email']);
  if (st.accessToken && st.kdfSalt) {
    authView.style.display = 'none';
    vaultView.style.display = 'none';
    unlockView.style.display = 'block';
    document.getElementById('unlock-email').textContent = maskEmail(st.email || '');
  }
})();

document.getElementById('sync-btn').onclick = syncFromServer;
document.getElementById('toggle-add-btn').onclick = () => {
  const f = document.getElementById('add-form');
  f.style.display = f.style.display === 'none' ? 'block' : 'none';
};
document.getElementById('save-add-btn').onclick = async () => {
  const st = await chrome.storage.local.get(['apiUrl', 'accessToken', 'password', 'kdfSalt']);
  const key = await deriveKey(st.password, st.kdfSalt);
  const payload = {
    issuer: document.getElementById('add-issuer').value.trim() || 'Custom',
    accountName: document.getElementById('add-account').value.trim() || 'Account',
    secret: document.getElementById('add-secret').value.toUpperCase().replace(/\s+/g, ''),
    type: 'totp',
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    counter: 0,
  };
  const id = crypto.randomUUID();
  const blob = await encryptBlob(payload, key);
  try {
    const res = await fetch(`${st.apiUrl}/otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${st.accessToken}` },
      body: JSON.stringify({ id, ...blob }),
    });
    if (!res.ok) throw new Error('Offline');
    document.getElementById('add-form').style.display = 'none';
    await syncFromServer();
  } catch {
    const cur = await chrome.storage.local.get(['outbox']);
    const outbox = Array.isArray(cur.outbox) ? cur.outbox : [];
    outbox.push({ op: 'create', id, ...blob });
    cachedEntries.push({ id, ...payload });
    await chrome.storage.local.set({ outbox, entries: cachedEntries });
    document.getElementById('add-form').style.display = 'none';
    renderVault();
    statusEl.textContent = 'Disimpan offline (antrean sync)';
  }
};

function parseOtpAuth(uri) {
  const u = new URL(uri.trim());
  if (u.protocol !== 'otpauth:') throw new Error('Invalid otpauth:// URI');
  const label = decodeURIComponent(u.pathname.replace(/^\//, ''));
  let issuer = u.searchParams.get('issuer') || '';
  let accountName = label;
  if (label.includes(':')) {
    const [iss, ...rest] = label.split(':');
    if (!issuer) issuer = iss.trim();
    accountName = rest.join(':').trim();
  }
  const secret = (u.searchParams.get('secret') || '').toUpperCase().replace(/\s+/g, '');
  if (!secret) throw new Error('Missing secret');
  return {
    issuer: issuer || 'Unknown',
    accountName: accountName || 'Account',
    secret,
    type: u.hostname === 'hotp' ? 'hotp' : 'totp',
    algorithm: (u.searchParams.get('algorithm') || 'SHA1').toUpperCase(),
    digits: Number(u.searchParams.get('digits') || 6),
    period: Number(u.searchParams.get('period') || 30),
    counter: Number(u.searchParams.get('counter') || 0),
  };
}

async function importOtpUri(uri) {
  const st = await chrome.storage.local.get(['apiUrl', 'accessToken', 'password', 'kdfSalt']);
  const key = await deriveKey(st.password, st.kdfSalt);
  const payload = parseOtpAuth(uri);
  const blob = await encryptBlob(payload, key);
  await fetch(`${st.apiUrl}/otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${st.accessToken}` },
    body: JSON.stringify(blob),
  });
  await syncFromServer();
}

document.getElementById('export-btn').onclick = () => {
  const uris = cachedEntries
    .map((e) => `otpauth://${e.type || 'totp'}/${encodeURIComponent(e.issuer)}:${encodeURIComponent(e.accountName)}?secret=${e.secret}&issuer=${encodeURIComponent(e.issuer)}`)
    .join('\n');
  navigator.clipboard.writeText(uris);
  statusEl.textContent = 'Exported otpauth:// URIs to clipboard!';
};

document.getElementById('import-btn').onclick = async () => {
  try {
    await importOtpUri(document.getElementById('import-uri').value);
    document.getElementById('import-uri').value = '';
  } catch (err) {
    statusEl.textContent = err.message;
  }
};

document.getElementById('qr-file').onchange = async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    if (!('BarcodeDetector' in window)) {
      throw new Error('BarcodeDetector tidak didukung di browser ini');
    }
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    const bitmap = await createImageBitmap(file);
    const codes = await detector.detect(bitmap);
    if (!codes.length) throw new Error('QR code tidak ditemukan pada gambar');
    await importOtpUri(codes[0].rawValue);
  } catch (err) {
    statusEl.textContent = err.message;
  }
};

const DEFAULT_API_URL = 'https://keyra-api.zetn.web.id';

function normalizeApiUrl(raw) {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_API_URL;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('URL server tidak valid');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('URL server harus menggunakan http:// atau https://');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

function updateServerBadge(apiUrl) {
  const badge = document.getElementById('server-badge');
  if (!badge) return;
  if (apiUrl && apiUrl !== DEFAULT_API_URL) {
    badge.textContent = `Server: ${apiUrl}`;
    badge.style.display = 'block';
  } else {
    badge.textContent = '';
    badge.style.display = 'none';
  }
}

document.getElementById('reset-api-url-btn').onclick = () => {
  document.getElementById('api-url').value = DEFAULT_API_URL;
  statusEl.textContent = '';
};

const aboutModal = document.getElementById('about-modal');
document.getElementById('about-btn').onclick = () => {
  aboutModal.classList.add('open');
};
document.getElementById('close-about-btn').onclick = () => {
  aboutModal.classList.remove('open');
};
aboutModal.onclick = (e) => {
  if (e.target === aboutModal) aboutModal.classList.remove('open');
};

let authMode = 'login';
const tabLoginBtn = document.getElementById('tab-login');
const tabRegisterBtn = document.getElementById('tab-register');
const loginBtn = document.getElementById('login-btn');
const passwordInput = document.getElementById('password');
const togglePwBtn = document.getElementById('toggle-pw-btn');

function setAuthMode(mode) {
  authMode = mode;
  const isLogin = mode === 'login';
  tabLoginBtn.classList.toggle('sec', !isLogin);
  tabRegisterBtn.classList.toggle('sec', isLogin);
  tabLoginBtn.style.background = isLogin ? '#ffe066' : '';
  tabRegisterBtn.style.background = !isLogin ? '#ffe066' : '';
  loginBtn.textContent = isLogin ? 'Login & Sync' : 'Daftar & Sync';
}

tabLoginBtn.onclick = () => setAuthMode('login');
tabRegisterBtn.onclick = () => setAuthMode('register');
togglePwBtn.onclick = () => {
  const show = passwordInput.type === 'password';
  passwordInput.type = show ? 'text' : 'password';
  togglePwBtn.textContent = show ? 'HIDE' : 'SHOW';
};

const useCustomMasterCb = document.getElementById('use-custom-master');
const customMasterInput = document.getElementById('custom-master-pw');
if (useCustomMasterCb && customMasterInput) {
  useCustomMasterCb.onchange = () => {
    customMasterInput.style.display = useCustomMasterCb.checked ? 'block' : 'none';
  };
}

const importBackupBtn = document.getElementById('import-backup-btn');
const importBackupFile = document.getElementById('import-backup-file');
if (importBackupBtn && importBackupFile) {
  importBackupBtn.onclick = () => importBackupFile.click();
  importBackupFile.onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !masterKey) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.entries) ? parsed.entries : [];
      const st = await chrome.storage.local.get(['apiUrl']);
      for (const item of list) {
        if (!item.encryptedPayload || !item.iv) continue;
        await fetchWithRefresh(st.apiUrl, '/otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ encryptedPayload: item.encryptedPayload, iv: item.iv }),
        });
      }
      await syncFromServer();
      showToast(`Backup berhasil diimpor (${list.length} item)`);
    } catch (err) {
      statusEl.textContent = err.message || 'Gagal mengimpor backup';
    } finally {
      importBackupFile.value = '';
    }
  };
}

loginBtn.onclick = async () => {
  const email = document.getElementById('email').value.trim();
  const password = passwordInput.value;
  try {
    const apiUrl = normalizeApiUrl(document.getElementById('api-url').value);
    document.getElementById('api-url').value = apiUrl;
    const endpoint = authMode === 'register' ? '/auth/register' : '/auth/login';
    const res = await fetch(`${apiUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, deviceName: 'Chrome Extension' }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || (authMode === 'register' ? 'Register failed' : 'Login failed'));
    const encryptionKeyInput =
      useCustomMasterCb?.checked && customMasterInput?.value.trim()
        ? customMasterInput.value
        : password;
    masterKey = await deriveKey(encryptionKeyInput, data.user.kdfSalt);
    const keyVerifier = await encryptBlob({ check: 'keyra-check' }, masterKey);
    const otpRes = await fetch(`${apiUrl}/otp`, { headers: { Authorization: `Bearer ${data.accessToken}` } });
    const otpData = await otpRes.json();
    cachedEntries = await Promise.all(otpData.entries.map((e) => decryptBlob(e, masterKey)));
    await chrome.storage.local.set({
      apiUrl,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      email: data.user.email,
      kdfSalt: data.user.kdfSalt,
      keyVerifier,
      entries: cachedEntries,
    });
    authView.style.display = 'none';
    unlockView.style.display = 'none';
    vaultView.style.display = 'block';
    updateServerBadge(apiUrl);
    renderVault();
    setInterval(renderVault, 1000);
  } catch (err) {
    statusEl.textContent = err.message;
  }
};

async function lockVault() {
  masterKey = null;
  cachedEntries = [];
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  const st = await chrome.storage.local.get(['email']);
  document.getElementById('unlock-email').textContent = maskEmail(st.email || '');
  vaultView.style.display = 'none';
  unlockView.style.display = 'block';
  document.getElementById('unlock-password').value = '';
  statusEl.textContent = 'Vault dikunci';
}

async function handleLogout() {
  const st = await chrome.storage.local.get(['apiUrl', 'refreshToken']);
  if (st.apiUrl && st.refreshToken) {
    try {
      await fetch(`${st.apiUrl}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: st.refreshToken }),
      });
    } catch {
      // Best-effort revoke
    }
  }
  await chrome.storage.local.clear();
  masterKey = null;
  cachedEntries = [];
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  vaultView.style.display = 'none';
  unlockView.style.display = 'none';
  authView.style.display = 'block';
  statusEl.textContent = 'Berhasil keluar';
}

document.getElementById('lock-btn').onclick = lockVault;
document.getElementById('logout-btn').onclick = handleLogout;
document.getElementById('unlock-logout-btn').onclick = handleLogout;
document.getElementById('unlock-btn').onclick = async () => {
  const pw = document.getElementById('unlock-password').value;
  const st = await chrome.storage.local.get(['apiUrl', 'kdfSalt', 'keyVerifier']);
  if (!pw || !st.kdfSalt) return;
  try {
    const candidateKey = await deriveKey(pw, st.kdfSalt);
    if (st.keyVerifier) {
      const dec = await decryptBlob(st.keyVerifier, candidateKey).catch(() => null);
      if (!dec || dec.check !== 'keyra-check') {
        throw new Error('Master password salah');
      }
    }
    masterKey = candidateKey;
    await syncFromServer();
    unlockView.style.display = 'none';
    vaultView.style.display = 'block';
    updateServerBadge(st.apiUrl);
    renderVault();
    if (!tickTimer) tickTimer = setInterval(renderVault, 1000);
    document.getElementById('unlock-password').value = '';
  } catch (err) {
    masterKey = null;
    statusEl.textContent = err.message || 'Master password salah';
  }
};
