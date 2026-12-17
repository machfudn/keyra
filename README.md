[English](README.md) | [Bahasa Indonesia](README.id.md)

<p align="center">
  <img src="assets/icon.svg" alt="Keyra Logo" width="80" height="80" />
</p>

<h1 align="center">Keyra</h1>

<p align="center">
  A cross-platform, End-to-End Encrypted (E2EE) TOTP/HOTP Authenticator designed to keep your 2FA codes secure and synchronized across all your devices.
</p>

> [!NOTE]
> Your 2FA secrets are encrypted locally on your device using **AES-GCM** before syncing. Only you hold the key to your vault.

## Key Features

- **Zero-Knowledge Encryption**: All 2FA secrets are encrypted client-side before leaving your device. The server only stores encrypted data it cannot read.
- **TOTP & HOTP Support**: Works with standard `otpauth://` URIs and manual secret key entry.
- **Offline-First Sync**: Access your 2FA codes anytime, even without an internet connection. Changes sync automatically when you're back online.
- **Cross-Platform**: Use Keyra on the Web, in your browser via the Chrome Extension, or on Android and iOS.
- **Encrypted Backups**: Export and import your entire vault as an encrypted JSON file (`keyra-backup.json`).

## How Your Data Stays Safe

Keyra is built on a **zero-knowledge** architecture:

1. **Encrypted on Your Device**: When you add a 2FA account, your device encrypts the secret locally using AES-GCM before sending anything over the network.
2. **Private by Design**: Syncing only transfers encrypted vault data. Neither Keyra's servers nor third parties can view your 2FA secrets or codes.
3. **You Control Your Keys**: Only your credentials can decrypt your vault.

> [!IMPORTANT]
> Because Keyra cannot access or reset your encryption keys, **keep your login credentials safe** and regularly export an encrypted backup (`keyra-backup.json`).

## Getting Started

Choose your preferred platform to start using Keyra:

### Web App

Access Keyra directly from any modern browser without installing anything:

- **Web URL**: *Coming soon* (`https://keyra-app.zetn.web.id`)

### Chrome Extension

Use Keyra right from your browser toolbar for quick 2FA code access:

- **Chrome Web Store**: *Coming soon*
- After installing, pin the **Keyra** icon to your browser toolbar and sign in to sync your vault.

### Mobile App (Android & iOS)

Take your 2FA codes everywhere on your phone:

- **Android**: *Coming soon* (APK via GitHub Releases / Google Play Store)
- **iOS**: *Coming soon* (Apple App Store)

## How to Use Keyra

### 1. Create an Account or Sign In

Open Keyra on your chosen platform and create an account or sign in to an existing one.

### 2. Add a 2FA Account

Click **Add Account**, then choose one of the following methods:

- **Paste `otpauth://` URI**: Paste the `otpauth://totp/...` or `otpauth://hotp/...` link provided by the service you are securing.
- **Manual Entry**: Enter the **Issuer** (e.g., GitHub, Google), **Account Name** (e.g., your email), and **Secret Key** manually.

### 3. Use Your 2FA Codes

- **TOTP (Time-based)**: Codes refresh automatically every 30 seconds. Click or tap a code to copy it to your clipboard.
- **HOTP (Counter-based)**: Generate the next code on demand when prompted by a service.

### 4. Sync Across Devices

Sign in with the same account on the Web App, Chrome Extension, or Mobile App. Your encrypted vault stays in sync automatically whenever you have an internet connection.

### 5. Backup & Restore

- **Export**: Open **Export** to download an encrypted `keyra-backup.json` file. Store it in a safe place (such as a password manager or encrypted drive).
- **Import**: On a new device or fresh install, open **Import** and select your `keyra-backup.json` file to restore your accounts.

> [!TIP]
> Always create a fresh backup after adding important 2FA accounts (like your primary email, banking, or cloud provider).

## FAQ & Troubleshooting

<details>
<summary><strong>My 2FA code is rejected by the website or app. What should I do?</strong></summary>

TOTP codes depend on accurate time. Make sure your device's clock is set to **automatic date & time** (network-provided time). Even a 30–60 second drift can cause codes to fail.

</details>

<details>
<summary><strong>Can I still access my codes if I'm offline?</strong></summary>

Yes. Keyra is offline-first—your encrypted vault is cached locally on your device, so you can view and generate 2FA codes without an internet connection. Any changes you make offline will sync once you reconnect.

</details>

<details>
<summary><strong>How do I move my 2FA accounts to a new phone or browser?</strong></summary>

You have two options:
1. **Sync**: Sign in to your Keyra account on the new device and your encrypted vault will sync automatically.
2. **Backup file**: Export `keyra-backup.json` from your old device and import it on the new device.

</details>

## Self-Hosting & Developers

Want to run Keyra yourself, build from source, or contribute? See [INSTALL.md](INSTALL.md) for local setup, build commands, and deployment instructions.
