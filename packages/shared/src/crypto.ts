export interface EncryptedBlob {
  encryptedPayload: string; // Base64
  iv: string; // Base64
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function deriveMasterKey(
  masterPassword: string,
  saltBase64: string,
  iterations = 200_000
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(masterPassword),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const salt = fromBase64(saltBase64);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptPayload<T>(
  data: T,
  masterKey: CryptoKey
): Promise<EncryptedBlob> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
      masterKey,
      encoded
    )
  );
  return {
    encryptedPayload: toBase64(ciphertext),
    iv: toBase64(iv),
  };
}

export async function decryptPayload<T>(
  blob: EncryptedBlob,
  masterKey: CryptoKey
): Promise<T> {
  const iv = fromBase64(blob.iv);
  const ciphertext = fromBase64(blob.encryptedPayload);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    masterKey,
    ciphertext.buffer as ArrayBuffer
  );
  return JSON.parse(new TextDecoder().decode(decrypted)) as T;
}
