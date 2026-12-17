[English](README.md) | [Bahasa Indonesia](README.id.md)

<p align="center">
  <img src="assets/icon.svg" alt="Keyra Logo" width="80" height="80" />
</p>

<h1 align="center">Keyra</h1>

<p align="center">
  Aplikasi Autentikator TOTP/HOTP lintas platform dengan Enkripsi Ujung-ke-Ujung (E2EE) untuk menjaga kode 2FA Anda tetap aman dan tersinkronisasi di semua perangkat.
</p>

> [!NOTE]
> Rahasia 2FA Anda dienkripsi secara lokal di perangkat Anda menggunakan **AES-GCM** sebelum disinkronkan. Hanya Anda yang memegang kunci brankas (*vault*) Anda.

## Fitur Utama

- **Enkripsi Zero-Knowledge**: Semua rahasia 2FA dienkripsi di sisi klien (*client-side*) sebelum meninggalkan perangkat Anda. Server hanya menyimpan data terenkripsi yang tidak dapat dibaca.
- **Dukungan TOTP & HOTP**: Mendukung URI standar `otpauth://` serta input kunci rahasia secara manual.
- **Sinkronisasi Offline-First**: Akses kode 2FA Anda kapan saja, bahkan tanpa koneksi internet. Perubahan akan tersinkronisasi otomatis saat Anda kembali online.
- **Lintas Platform**: Gunakan Keyra di Web, di browser melalui Ekstensi Chrome, atau di Android dan iOS.
- **Cadangan Terenkripsi**: Ekspor dan impor seluruh brankas Anda sebagai file JSON terenkripsi (`keyra-backup.json`).

## Bagaimana Data Anda Tetap Aman

Keyra dibangun dengan arsitektur **zero-knowledge**:

1. **Dienkripsi di Perangkat Anda**: Saat Anda menambahkan akun 2FA, perangkat Anda mengenkripsi rahasia secara lokal menggunakan AES-GCM sebelum mengirim apa pun melalui jaringan.
2. **Privat Secara Default**: Proses sinkronisasi hanya mentransfer data brankas yang sudah terenkripsi. Baik server Keyra maupun pihak ketiga tidak dapat melihat rahasia atau kode 2FA Anda.
3. **Anda Memegang Kendali Penuh**: Hanya kredensial Anda yang dapat mendekripsi brankas Anda.

> [!IMPORTANT]
> Karena Keyra tidak dapat mengakses atau mereset kunci enkripsi Anda, **simpan kredensial login Anda dengan aman** dan ekspor cadangan terenkripsi (`keyra-backup.json`) secara berkala.

## Memulai

Pilih platform yang Anda inginkan untuk mulai menggunakan Keyra:

### Aplikasi Web

Akses Keyra langsung dari browser modern apa saja tanpa perlu menginstal aplikasi:

- **URL Web**: *Segera hadir* (`https://keyra-app.zetn.web.id`)

### Ekstensi Chrome

Gunakan Keyra langsung dari toolbar browser untuk akses cepat kode 2FA:

- **Chrome Web Store**: *Segera hadir*
- Setelah terpasang, sematkan (*pin*) ikon **Keyra** ke toolbar browser Anda dan masuk untuk menyinkronkan brankas Anda.

### Aplikasi Mobile (Android & iOS)

Bawa kode 2FA Anda ke mana saja di ponsel Anda:

- **Android**: *Segera hadir* (APK melalui GitHub Releases / Google Play Store)
- **iOS**: *Segera hadir* (Apple App Store)

## Cara Menggunakan Keyra

### 1. Buat Akun atau Masuk

Buka Keyra di platform pilihan Anda, lalu buat akun baru atau masuk ke akun yang sudah ada.

### 2. Tambahkan Akun 2FA

Klik **Add Account** (Tambah Akun), lalu pilih salah satu metode berikut:

- **Tempel URI `otpauth://`**: Tempel tautan `otpauth://totp/...` atau `otpauth://hotp/...` yang diberikan oleh layanan yang ingin Anda amankan.
- **Input Manual**: Masukkan **Issuer** (misalnya GitHub, Google), **Account Name** (misalnya email Anda), dan **Secret Key** secara manual.

### 3. Gunakan Kode 2FA Anda

- **TOTP (Berbasis Waktu)**: Kode diperbarui secara otomatis setiap 30 detik. Klik atau ketuk kode untuk menyalinnya ke clipboard.
- **HOTP (Berbasis Penghitung)**: Buat kode berikutnya sesuai permintaan saat diminta oleh layanan.

### 4. Sinkronisasi Antar Perangkat

Masuk dengan akun yang sama di Aplikasi Web, Ekstensi Chrome, atau Aplikasi Mobile. Brankas terenkripsi Anda akan tetap tersinkronisasi secara otomatis setiap kali Anda terhubung ke internet.

### 5. Cadangkan & Pulihkan (*Backup & Restore*)

- **Ekspor**: Buka **Export** untuk mengunduh file `keyra-backup.json` yang terenkripsi. Simpan di tempat yang aman (seperti pengelola kata sandi atau penyimpanan terenkripsi).
- **Impor**: Di perangkat baru atau instalasi baru, buka **Import** dan pilih file `keyra-backup.json` Anda untuk memulihkan akun Anda.

> [!TIP]
> Selalu buat cadangan baru setelah menambahkan akun 2FA yang penting (seperti email utama, perbankan, atau penyedia cloud).

## FAQ & Pemecahan Masalah

<details>
<summary><strong>Kode 2FA saya ditolak oleh situs web atau aplikasi. Apa yang harus saya lakukan?</strong></summary>

Kode TOTP bergantung pada ketepatan waktu. Pastikan jam perangkat Anda diatur ke **tanggal & waktu otomatis** (waktu dari jaringan). Selisih waktu 30–60 detik saja dapat menyebabkan kode gagal.

</details>

<details>
<summary><strong>Apakah saya tetap bisa mengakses kode saat offline?</strong></summary>

Ya. Keyra bersifat *offline-first*—brankas terenkripsi Anda disimpan secara lokal di perangkat, sehingga Anda tetap dapat melihat dan membuat kode 2FA tanpa koneksi internet. Perubahan yang Anda buat saat offline akan tersinkronisasi setelah Anda terhubung kembali.

</details>

<details>
<summary><strong>Bagaimana cara memindahkan akun 2FA ke ponsel atau browser baru?</strong></summary>

Anda memiliki dua pilihan:
1. **Sinkronisasi**: Masuk ke akun Keyra Anda di perangkat baru, dan brankas terenkripsi Anda akan tersinkronisasi secara otomatis.
2. **File cadangan**: Ekspor `keyra-backup.json` dari perangkat lama Anda dan impor di perangkat baru.

</details>

## Self-Hosting & Pengembang

Ingin menjalankan Keyra sendiri, melakukan build dari source, atau berkontribusi? Lihat [INSTALL.md](INSTALL.md) untuk panduan instalasi lokal, perintah build, dan instruksi deployment.
