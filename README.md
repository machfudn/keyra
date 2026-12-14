[English](README.md) | [Bahasa Indonesia](README.id.md)

# Keyra

**Keyra** is a cross-platform, End-to-End Encrypted (E2EE) TOTP/HOTP Authenticator designed to keep your 2FA codes secure and synchronized across all your devices.

> [!NOTE]
> Your secrets are encrypted locally on your device using AES-GCM before syncing. Only you hold the key to your vault.

## Key Features

- **Zero-Knowledge Encryption**: All 2FA secrets are encrypted client-side before leaving your device.
- **TOTP & HOTP Support**: Compatible with standard `otpauth://` URIs and manual secret entry.
- **Offline-First Sync**: Access your codes anytime, even without an internet connection. Changes sync automatically when you're back online.
- **Encrypted Backups**: Export and import your vault as an encrypted JSON backup file (`keyra-backup.json`).

## Getting Started

Choose your preferred platform to start using Keyra:

### Web App
Access Keyra directly from any modern browser without installing anything:
- **Web URL**: `https://app.keyra.example` *(placeholder)*

### Chrome Extension
Use Keyra right from your browser toolbar for quick 2FA code access:
- **Chrome Web Store**: `[Chrome Web Store Link]` *(placeholder)*
- Pin the **Keyra** icon to your toolbar and sign in to sync your vault.

### Mobile App (Android & iOS)
Take your 2FA codes everywhere on your phone:
- **Android**: Download the APK from `[GitHub Releases Link]` *(placeholder)* or install via `[Google Play Store Link]` *(placeholder)*.
- **iOS**: Install via `[Apple App Store Link]` *(placeholder)*.

## Basic Usage

1. **Create an Account / Sign In**: Open Keyra on your device and sign in to your account.
2. **Add a 2FA Account**: Click **Add Account**, then paste an `otpauth://` URI or enter the issuer, account name, and secret key manually.
3. **Sync Across Devices**: Your encrypted vault automatically syncs between the Web App, Chrome Extension, and Mobile App.
4. **Backup & Restore**: Use the **Export** button to download an encrypted `keyra-backup.json` file, or **Import** to restore your accounts on a new device.
