import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateTOTP,
  deriveMasterKey,
  encryptPayload,
  decryptPayload,
  parseOtpAuthUri,
  toOtpAuthUri,
  exportEncryptedJson,
  importEncryptedJson,
  toBase64,
} from '../dist/index.js';

describe('@keyra/shared', () => {
  it('generates valid RFC 6238 TOTP for known vector', async () => {
    // Secret "12345678901234567890" in Base32 = GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ
    const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    // At t = 59s (59000ms), SHA1, 8 digits -> 94287082
    const res = await generateTOTP(secret, 30, 8, 'SHA1', 59_000);
    assert.equal(res.code, '94287082');
    assert.equal(res.remainingSeconds, 1);
  });

  it('encrypts and decrypts OTP payload with E2EE', async () => {
    const salt = toBase64(crypto.getRandomValues(new Uint8Array(16)));
    const key = await deriveMasterKey('super-secret-master-pw', salt, 10_000);
    const payload = {
      issuer: 'GitHub',
      accountName: 'dev@example.com',
      secret: 'JBSWY3DPEHPK3PXP',
      type: 'totp' as const,
      algorithm: 'SHA1' as const,
      digits: 6,
      period: 30,
      counter: 0,
    };
    const blob = await encryptPayload(payload, key);
    const decrypted = await decryptPayload<typeof payload>(blob, key);
    assert.deepEqual(decrypted, payload);
  });

  it('parses and serializes otpauth:// URI', () => {
    const uri = 'otpauth://totp/GitHub:user%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=GitHub&algorithm=SHA1&digits=6&period=30';
    const parsed = parseOtpAuthUri(uri);
    assert.equal(parsed.issuer, 'GitHub');
    assert.equal(parsed.accountName, 'user@example.com');
    assert.equal(parsed.secret, 'JBSWY3DPEHPK3PXP');
    const serialized = toOtpAuthUri(parsed);
    const reparsed = parseOtpAuthUri(serialized);
    assert.deepEqual(reparsed, parsed);
  });

  it('exports and imports encrypted JSON backup', async () => {
    const entries = [
      {
        issuer: 'Cloudflare',
        accountName: 'admin@keyra.dev',
        secret: 'JBSWY3DPEHPK3PXP',
        type: 'totp' as const,
        algorithm: 'SHA1' as const,
        digits: 6,
        period: 30,
        counter: 0,
      },
    ];
    const json = await exportEncryptedJson(entries, 'backup-pass-123');
    const imported = await importEncryptedJson(json, 'backup-pass-123');
    assert.deepEqual(imported, entries);
  });
});
