# Bot WhatsApp Google Sheets

Bot WhatsApp yang membaca data dari Google Sheets dan mengirimkan pesan ke grup WhatsApp. Dibuat menggunakan Node.js, Baileys, dan Google Sheets API.

## 🤖 Fitur Baru: Admin Commands

Bot ini dilengkapi dengan sistem admin commands untuk kontrol jarak jauh:

### 📱 Admin Control via WhatsApp
- **PM2 Restart**: Restart bot via PM2 dari WhatsApp
- **Status Monitoring**: Cek status bot secara real-time
- **Health Check**: Monitor kesehatan sistem
- **Log Access**: Akses log terbaru via WhatsApp

### 🛡️ Keamanan Admin
- **Admin Verification**: Hanya nomor terdaftar yang bisa akses
- **Command Validation**: Validasi perintah dengan prefix `!`
- **Audit Logging**: Log semua admin activities

### 📊 Admin Numbers
- `6282272332855`
- `6282252662511`

## 💰 Sistem Saldo Driver

### Potongan Saldo
- **Potongan Order**: 15% dari total ongkir order
- **Waktu Potongan**: Saat order diselesaikan (manual atau auto)
- **Contoh**: Order dengan ongkir Rp20.000 → Potongan Rp3.000 (15%)

### Fitur Saldo
- ✅ Top-up saldo oleh admin
- ✅ Auto deduction saat order selesai
- ✅ Transaction logging
- ✅ Balance validation
- ✅ Saldo tidak cukup protection

## Persyaratan

- Node.js (v14 atau yang lebih baru)
- Akun Google dengan akses ke Google Sheets API
- Akun WhatsApp yang aktif

## Konfigurasi

1. Buat file `.env` berdasarkan contoh `.env.example` dan isi dengan kredensial Anda:

```
# Konfigurasi Google Sheets
GOOGLE_SHEET_ID=masukkan_id_sheet_anda_disini
GOOGLE_SERVICE_ACCOUNT_EMAIL=masukkan_email_service_account_anda
GOOGLE_PRIVATE_KEY=masukkan_private_key_anda

# Konfigurasi Grup WhatsApp
WHATSAPP_GROUP_ID=masukkan_id_grup_whatsapp_anda
```

### Mendapatkan Kredensial Google Sheets

1. Buka [Google Cloud Console](https://console.cloud.google.com/)
2. Buat project baru (atau gunakan yang sudah ada)
3. Aktifkan Google Sheets API
4. Buat Service Account dan download file JSON kredensial
5. Berbagi dokumen Google Sheets Anda dengan email Service Account tersebut

### Format Google Sheets

Google Sheets Anda harus memiliki format sebagai berikut:
- Kolom A: Nama pengirim
- Kolom B: Pesan yang akan dikirim
- Kolom C: Status pengiriman (opsional, bot akan mengirim jika bukan "Terkirim")

## Instalasi

1. Clone repositori ini

```bash
git clone https://github.com/username/whatsapp-sheet-bot.git
cd whatsapp-sheet-bot
```

2. Install dependensi

```bash
npm install
```

3. Jalankan aplikasi

```bash
npm start
```

4. Scan QR code yang muncul di terminal dengan aplikasi WhatsApp di ponsel Anda untuk login

## 🎮 Admin Commands

### Perintah yang Tersedia
- `!restart` - Restart bot via PM2
- `!status` - Cek status bot
- `!logs` - Cek log terbaru
- `!health` - Cek kesehatan sistem
- `!help` - Tampilkan daftar perintah

### Cara Penggunaan
1. **Kirim pesan pribadi** ke nomor bot
2. **Tulis perintah** dengan format `!command`
3. **Tunggu response** dari bot

### Contoh Penggunaan
```
Admin: !status
Bot: 📊 **STATUS BOT**
     🟢 **Koneksi**: Terhubung
     ⚠️ **Conflict**: Tidak Ada
     🔄 **Restart Count**: 0
     ⏰ **Uptime**: 120 menit
     💾 **Memory**: 45 MB
     📦 **Order Sending**: Aktif
```

### Keamanan
- Hanya nomor admin yang terdaftar yang bisa menggunakan
- Semua perintah diawali dengan `!`
- Log semua admin activities untuk audit

## 📊 **Fitur Statistik & Laporan (Baru)**

### Perintah Statistik yang Tersedia
- `/stats harian [DD/MM/YYYY]` - Statistik harian (opsional, default hari ini)
- `/stats bulanan [MM/YYYY]` - Statistik bulanan (opsional, default bulan ini)  
- `/stats peringkat` - Peringkat driver berdasarkan pendapatan bulanan

### Fitur Statistik
- **Statistik Harian:** Total order, total ongkir, driver aktif, order selesai/batal
- **Statistik Bulanan:** Total pendapatan, komisi, order per driver, rata-rata per hari
- **Peringkat Driver:** Top 10 driver berdasarkan pendapatan bulanan
- **Data Otomatis:** Pengumpulan data setiap 22:30 WITA, reset bulanan setiap tanggal 1

### Contoh Output Statistik
```
📊 STATISTIK HARIAN - 23/06/2025

📦 Total Order: 15
💰 Total Ongkir: Rp 180,000
👥 Driver Aktif: 8
✅ Order Selesai: 12
❌ Order Batal: 3
📈 Rata-rata per Driver: Rp 22,500
```

## Penggunaan di VPS Ubuntu

1. Pastikan Node.js sudah terinstall di VPS Anda

```bash
# Menginstall Node.js di Ubuntu
curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
sudo apt-get install -y nodejs
```

2. Instal pm2 untuk menjalankan aplikasi di background

```bash
npm install -g pm2
```

3. Jalankan aplikasi dengan pm2

```bash
pm2 start index.js --name whatsapp-bot
```

4. Atur pm2 agar berjalan saat startup

```bash
pm2 startup
pm2 save
```

## 📊 Monitoring & Logs

### Log Bot
```
🚀 Starting WhatsApp Bot...
📋 Fitur yang aktif:
   - Connection monitoring dan recovery
   - Conflict detection dan resolution
   - Admin commands via WhatsApp
📱 Admin Numbers: 6282272332855, 6282252662511
Checking for saved session...
Bot berhasil terhubung!
Sesi WhatsApp tersimpan di: auth_info_baileys
```

### Log Admin Commands
```
[ADMIN] Command dari 6282272332855@s.whatsapp.net: !status
[ADMIN] 📊 Status command diterima
[ADMIN] ✅ Notifikasi status terkirim ke grup
```

## Troubleshooting

### Bot Tidak Terhubung
1. Pastikan koneksi internet stabil
2. Cek apakah file `.env` sudah benar
3. Hapus folder `auth_info_baileys` dan restart bot untuk scan QR ulang

### Error Google Sheets
1. Pastikan Service Account sudah dibagikan ke Google Sheets
2. Cek apakah Google Sheets API sudah diaktifkan
3. Verifikasi format Google Sheets sesuai dengan yang ditentukan

### Admin Commands Tidak Berfungsi
1. Pastikan nomor Anda sudah terdaftar di `ADMIN_NUMBERS`
2. Gunakan format perintah yang benar (diawali dengan `!`)
3. Kirim perintah ke nomor bot secara pribadi

## Kontribusi

Silakan buat pull request untuk kontribusi atau laporkan bug melalui issues.

## Lisensi

Proyek ini dilisensikan di bawah MIT License. 