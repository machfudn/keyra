import { base32Decode, base32Encode, type OtpAlgorithm, type OtpPayload, type OtpType } from './totp.js';
import { deriveMasterKey, encryptPayload, decryptPayload, toBase64 } from './crypto.js';

export function parseOtpAuthUri(uri: string): OtpPayload {
  const parsed = new URL(uri);
  if (parsed.protocol !== 'otpauth:') {
    throw new Error('Invalid protocol: expected otpauth://');
  }

  const type = (parsed.hostname.toLowerCase() === 'hotp' ? 'hotp' : 'totp') as OtpType;
  const rawLabel = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  let issuer = parsed.searchParams.get('issuer') || '';
  let accountName = rawLabel;

  if (rawLabel.includes(':')) {
    const [labelIssuer, ...rest] = rawLabel.split(':');
    if (!issuer) issuer = labelIssuer.trim();
    accountName = rest.join(':').trim();
  }

  const secret = (parsed.searchParams.get('secret') || '').toUpperCase().replace(/\s+/g, '');
  if (!secret) {
    throw new Error('Missing secret in otpauth:// URI');
  }

  const algoParam = (parsed.searchParams.get('algorithm') || 'SHA1').toUpperCase();
  const algorithm: OtpAlgorithm =
    algoParam === 'SHA256' || algoParam === 'SHA512' ? algoParam : 'SHA1';

  const digits = Number(parsed.searchParams.get('digits') || '6');
  const period = Number(parsed.searchParams.get('period') || '30');
  const counter = Number(parsed.searchParams.get('counter') || '0');

  return {
    issuer: issuer || 'Unknown',
    accountName: accountName || 'Account',
    secret,
    type,
    algorithm,
    digits: Number.isFinite(digits) && digits > 0 ? digits : 6,
    period: Number.isFinite(period) && period > 0 ? period : 30,
    counter: Number.isFinite(counter) ? counter : 0,
  };
}

export function toOtpAuthUri(entry: OtpPayload): string {
  const label = entry.issuer
    ? `${encodeURIComponent(entry.issuer)}:${encodeURIComponent(entry.accountName)}`
    : encodeURIComponent(entry.accountName);
  const params = new URLSearchParams({
    secret: entry.secret,
    issuer: entry.issuer,
    algorithm: entry.algorithm,
    digits: String(entry.digits),
  });
  if (entry.type === 'totp') {
    params.set('period', String(entry.period));
  } else {
    params.set('counter', String(entry.counter));
  }
  return `otpauth://${entry.type}/${label}?${params.toString()}`;
}

/**
 * Lightweight protobuf wire-format decoder for Google Authenticator
 * `otpauth-migration://offline?data=<base64>`
 */
function readVarint(buf: Uint8Array, offset: number): [number, number] {
  let result = 0;
  let shift = 0;
  let pos = offset;
  while (pos < buf.length) {
    const byte = buf[pos++];
    result |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return [result, pos];
    shift += 7;
  }
  throw new Error('Truncated varint in migration payload');
}

function decodeOtpParameters(buf: Uint8Array): OtpPayload {
  let pos = 0;
  let secretBytes = new Uint8Array(0);
  let name = '';
  let issuer = '';
  let algorithm: OtpAlgorithm = 'SHA1';
  let digits = 6;
  let type: OtpType = 'totp';
  let counter = 0;

  while (pos < buf.length) {
    const [tag, nextPos] = readVarint(buf, pos);
    pos = nextPos;
    const fieldNum = tag >>> 3;
    const wireType = tag & 0x07;

    if (wireType === 2) {
      const [len, dataStart] = readVarint(buf, pos);
      const slice = buf.slice(dataStart, dataStart + len);
      pos = dataStart + len;
      if (fieldNum === 1) secretBytes = slice;
      else if (fieldNum === 2) name = new TextDecoder().decode(slice);
      else if (fieldNum === 3) issuer = new TextDecoder().decode(slice);
    } else if (wireType === 0) {
      const [val, next] = readVarint(buf, pos);
      pos = next;
      if (fieldNum === 4) {
        algorithm = val === 2 ? 'SHA256' : val === 3 ? 'SHA512' : 'SHA1';
      } else if (fieldNum === 5) {
        digits = val === 2 ? 8 : 6;
      } else if (fieldNum === 6) {
        type = val === 1 ? 'hotp' : 'totp';
      } else if (fieldNum === 7) {
        counter = val;
      }
    } else {
      throw new Error(`Unsupported wireType ${wireType}`);
    }
  }

  return {
    issuer: issuer || 'Google Auth',
    accountName: name || 'Imported',
    secret: base32Encode(secretBytes),
    type,
    algorithm,
    digits,
    period: 30,
    counter,
  };
}

export function parseGoogleMigrationUri(uri: string): OtpPayload[] {
  const parsed = new URL(uri);
  if (parsed.protocol !== 'otpauth-migration:') {
    throw new Error('Invalid protocol: expected otpauth-migration://');
  }
  const dataParam = parsed.searchParams.get('data');
  if (!dataParam) {
    throw new Error('Missing data parameter in migration URI');
  }
  const binary = atob(dataParam.replace(/-/g, '+').replace(/_/g, '/'));
  const buf = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) buf[i] = binary.charCodeAt(i);

  const entries: OtpPayload[] = [];
  let pos = 0;
  while (pos < buf.length) {
    const [tag, nextPos] = readVarint(buf, pos);
    pos = nextPos;
    const fieldNum = tag >>> 3;
    const wireType = tag & 0x07;

    if (wireType === 2) {
      const [len, dataStart] = readVarint(buf, pos);
      const slice = buf.slice(dataStart, dataStart + len);
      pos = dataStart + len;
      if (fieldNum === 1) {
        entries.push(decodeOtpParameters(slice));
      }
    } else if (wireType === 0) {
      const [, next] = readVarint(buf, pos);
      pos = next;
    }
  }
  return entries;
}

export interface EncryptedExportFile {
  version: 1;
  salt: string;
  iv: string;
  encryptedPayload: string;
}

export async function exportEncryptedJson(
  entries: OtpPayload[],
  passphrase: string
): Promise<string> {
  const salt = toBase64(crypto.getRandomValues(new Uint8Array(16)));
  const key = await deriveMasterKey(passphrase, salt, 150_000);
  const blob = await encryptPayload(entries, key);
  const file: EncryptedExportFile = {
    version: 1,
    salt,
    iv: blob.iv,
    encryptedPayload: blob.encryptedPayload,
  };
  return JSON.stringify(file, null, 2);
}

export async function importEncryptedJson(
  jsonText: string,
  passphrase: string
): Promise<OtpPayload[]> {
  const parsed = JSON.parse(jsonText) as EncryptedExportFile;
  if (parsed.version !== 1 || !parsed.salt || !parsed.iv || !parsed.encryptedPayload) {
    throw new Error('Invalid encrypted backup file format');
  }
  const key = await deriveMasterKey(passphrase, parsed.salt, 150_000);
  return decryptPayload<OtpPayload[]>(
    { iv: parsed.iv, encryptedPayload: parsed.encryptedPayload },
    key
  );
}

function writeVarint(out: number[], value: number): void {
  let v = value >>> 0;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
}

function writeBytesField(out: number[], fieldNum: number, bytes: Uint8Array): void {
  writeVarint(out, (fieldNum << 3) | 2);
  writeVarint(out, bytes.length);
  for (let i = 0; i < bytes.length; i++) out.push(bytes[i]);
}

function writeVarintField(out: number[], fieldNum: number, value: number): void {
  writeVarint(out, (fieldNum << 3) | 0);
  writeVarint(out, value);
}

function encodeOtpParameters(entry: OtpPayload): Uint8Array {
  const out: number[] = [];
  const enc = new TextEncoder();
  const secretBytes = base32Decode(entry.secret);
  writeBytesField(out, 1, secretBytes);
  const label = entry.issuer ? `${entry.issuer}:${entry.accountName}` : entry.accountName;
  if (label) writeBytesField(out, 2, enc.encode(label));
  if (entry.issuer) writeBytesField(out, 3, enc.encode(entry.issuer));
  const alg = entry.algorithm === 'SHA256' ? 2 : entry.algorithm === 'SHA512' ? 3 : 1;
  writeVarintField(out, 4, alg);
  const digits = entry.digits === 8 ? 2 : 1;
  writeVarintField(out, 5, digits);
  const type = entry.type === 'hotp' ? 1 : 2;
  writeVarintField(out, 6, type);
  if (entry.type === 'hotp') writeVarintField(out, 7, entry.counter ?? 0);
  return new Uint8Array(out);
}

/**
 * Encodes OTP entries into Google Authenticator `otpauth-migration://offline?data=...` URIs,
 * chunked into batches (default 10 per QR code).
 */
export function encodeOtpAuthMigration(entries: OtpPayload[], batchSize = 10): string[] {
  if (entries.length === 0) return [];
  const batchId = Math.floor(Math.random() * 0x7fffffff);
  const totalBatches = Math.ceil(entries.length / batchSize);
  const uris: string[] = [];

  for (let i = 0; i < totalBatches; i++) {
    const chunk = entries.slice(i * batchSize, (i + 1) * batchSize);
    const out: number[] = [];
    for (const entry of chunk) {
      writeBytesField(out, 1, encodeOtpParameters(entry));
    }
    writeVarintField(out, 2, 1); // version = 1
    writeVarintField(out, 3, totalBatches);
    writeVarintField(out, 4, i);
    writeVarintField(out, 5, batchId);

    const data = encodeURIComponent(toBase64(new Uint8Array(out)));
    uris.push(`otpauth-migration://offline?data=${data}`);
  }

  return uris;
}
