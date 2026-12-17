const DEFAULT_API_BASE = import.meta.env.DEV
  ? 'http://127.0.0.1:8787'
  : 'https://keyra-api.zetn.web.id';

const API_BASE = import.meta.env.VITE_API_URL || DEFAULT_API_BASE;

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  email: string;
  kdfSalt: string;
}

export interface EncryptedOtpRecord {
  id: string;
  encryptedPayload: string;
  iv: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

export const api = {
  register: (email: string, password: string, deviceName = 'SvelteKit Web') =>
    request<{ user: { id: string; email: string; kdfSalt: string }; accessToken: string; refreshToken: string }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify({ email, password, deviceName }) }
    ),
  login: (email: string, password: string, deviceName = 'SvelteKit Web') =>
    request<{ user: { id: string; email: string; kdfSalt: string }; accessToken: string; refreshToken: string }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password, deviceName }) }
    ),
  listOtp: (token: string, since = 0) =>
    request<{ entries: EncryptedOtpRecord[]; serverTime: number }>(`/otp?since=${since}`, {}, token),
  createOtp: (token: string, encryptedPayload: string, iv: string, id?: string) =>
    request<EncryptedOtpRecord>('/otp', { method: 'POST', body: JSON.stringify({ id, encryptedPayload, iv }) }, token),
  updateOtp: (token: string, id: string, encryptedPayload: string, iv: string, version: number) =>
    request<EncryptedOtpRecord>(
      `/otp/${id}`,
      { method: 'PUT', body: JSON.stringify({ encryptedPayload, iv, version }) },
      token
    ),
  deleteOtp: (token: string, id: string) =>
    request<{ ok: boolean }>(`/otp/${id}`, { method: 'DELETE' }, token),
  refresh: (refreshToken: string, deviceName = 'SvelteKit Web') =>
    request<{ accessToken: string; refreshToken: string }>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken, deviceName }),
    }),
  logout: (refreshToken: string) =>
    request<{ ok: boolean }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),
  bulkImportOtp: (token: string, entries: Array<{ encryptedPayload: string; iv: string }>) =>
    request<{ inserted: number }>('/otp/bulk', { method: 'POST', body: JSON.stringify({ entries }) }, token),
};
