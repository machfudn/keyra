[English](README.md) | [Bahasa Indonesia](README.id.md)

# Keyra

**Keyra** adalah aplikasi Authenticator TOTP/HOTP lintas-platform dengan **End-to-End Encryption (E2EE)** yang menjaga kode 2FA Anda tetap aman dan tersinkronisasi di seluruh perangkat.

> [!NOTE]
> Seluruh data rahasia Anda dienkripsi secara lokal di perangkat menggunakan AES-GCM sebelum disinkronkan. Hanya Anda yang memiliki kunci untuk membuka brankas Anda.

## Fitur Utama

- **Enkripsi Zero-Knowledge**: Seluruh kode rahasia 2FA dienkripsi di sisi klien sebelum dikirim ke server.
- **Dukungan TOTP & HOTP**: Kompatibel dengan format standar URI `otpauth://` maupun input secret secara manual.
- **Offline-First Sync**: Akses kode 2FA kapan saja tanpa koneksi internet. Perubahan akan otomatis tersinkronisasi saat kembali online.
- **Backup Terenkripsi**: Ekspor dan impor seluruh akun Anda dalam format file JSON terenkripsi (`keyra-backup.json`).

## Cara Menggunakan

Pilih platform yang Anda gunakan untuk mulai memakai Keyra:

### Web App
Akses Keyra langsung dari browser modern tanpa perlu instalasi:
- **Web URL**: `https://app.keyra.example` *(placeholder)*

### Chrome Extension
Gunakan Keyra langsung dari toolbar browser untuk akses kode 2FA yang lebih cepat:
- **Chrome Web Store**: `[Link Chrome Web Store]` *(placeholder)*
- Sematkan (pin) ikon **Keyra** di toolbar browser Anda dan masuk untuk menyinkronkan brankas.

### Aplikasi Mobile (Android & iOS)
Bawa kode 2FA Anda ke mana saja melalui ponsel:
- **Android**: Unduh APK melalui `[Link GitHub Releases]` *(placeholder)* atau pasang dari `[Link Google Play Store]` *(placeholder)*.
- **iOS**: Pasang melalui `[Link Apple App Store]` *(placeholder)*.

## Panduan Singkat

1. **Buat Akun / Masuk**: Buka Keyra di perangkat Anda dan masuk menggunakan akun Anda.
2. **Tambah Akun 2FA**: Klik **Add Account**, lalu tempel URI `otpauth://` atau masukkan nama layanan, nama akun, dan secret key secara manual.
3. **Sinkronisasi Lintas Perangkat**: Brankas terenkripsi Anda akan otomatis tersinkronisasi antara Web App, Chrome Extension, dan Aplikasi Mobile.
4. **Backup & Restore**: Gunakan tombol **Export** untuk mengunduh file backup terenkripsi `keyra-backup.json`, atau **Import** untuk memulihkan akun di perangkat baru.
