# Panduan Instalasi Developer (INSTALL.md)

Dokumen ini berisi panduan untuk menyiapkan, menjalankan, menguji, dan mem-build proyek **Keyra** di lingkungan pengembangan lokal.

## Prasyarat

- **Node.js**: v20+ (mendukung flag `--experimental-strip-types` untuk menjalankan test TypeScript)
- **npm**: v10+ (sudah termasuk bersama Node.js)
- **Wrangler CLI**: Untuk menjalankan backend Cloudflare Workers dan database D1 secara lokal
- **Android Studio / Xcode** *(opsional)*: Diperlukan jika ingin mem-build aplikasi mobile Capacitor ke Android/iOS

## Setup Monorepo

1. Clone repositori dan masuk ke direktori proyek:
   ```bash
   git clone <repo-url>
   cd keyra
   ```

2. Pasang seluruh dependensi workspace:
   ```bash
   npm install
   ```

## Menjalankan Test & Build

- **Menjalankan unit test** (`@keyra/shared`):
  ```bash
  npm test
  ```

- **Build** (`@keyra/shared` dan `@keyra/web`):
  ```bash
  npm run build
  ```

## Menjalankan Setiap Platform Secara Lokal

### 1. Backend API (`apps/api`)
Jalankan migrasi database D1 lokal terlebih dahulu, lalu jalankan server pengembangan:
```bash
npm --workspace=apps/api run db:migrate:local
npm --workspace=apps/api run dev
```

### 2. Web App (`apps/web`)
Jalankan server pengembangan SvelteKit:
```bash
npm --workspace=apps/web run dev
```

### 3. Chrome Extension (`apps/extension`)
1. Buka Chrome dan akses `chrome://extensions/`.
2. Aktifkan **Developer mode** di pojok kanan atas.
3. Klik **Load unpacked**, lalu pilih folder `apps/extension`.

### 4. Mobile App (`apps/mobile`)
Sinkronkan aset web ke proyek native Capacitor:
```bash
npm --workspace=apps/mobile run build
npx cap sync
```
Setelah itu, buka proyek Android/iOS melalui Android Studio atau Xcode (`npx cap open android` / `npx cap open ios`).
