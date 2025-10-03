# 📊 Panduan Fitur Statistik WhatsApp Bot

## Ikhtisar

Fitur Statistik memungkinkan admin untuk melihat laporan detail tentang performa order, driver, dan pendapatan secara real-time melalui perintah WhatsApp.

## 🎯 Fitur yang Tersedia

### 1. **Statistik Harian** (`/stats harian`)
Menampilkan ringkasan aktivitas order untuk hari tertentu.

**Format:** `/stats harian [DD/MM/YYYY]`
- **Parameter opsional:** Tanggal dalam format DD/MM/YYYY
- **Default:** Hari ini jika tidak ada parameter

**Contoh:**
```
/stats harian          # Statistik hari ini
/stats harian 23/06/2025  # Statistik tanggal 23 Juni 2025
```

**Data yang Ditampilkan:**
- Total order hari tersebut
- Total ongkir
- Jumlah driver aktif
- Order selesai vs batal
- Rata-rata pendapatan per driver

### 2. **Statistik Bulanan** (`/stats bulanan`)
Menampilkan ringkasan aktivitas order untuk bulan tertentu.

**Format:** `/stats bulanan [MM/YYYY]`
- **Parameter opsional:** Bulan dan tahun dalam format MM/YYYY
- **Default:** Bulan ini jika tidak ada parameter

**Contoh:**
```
/stats bulanan         # Statistik bulan ini
/stats bulanan 06/2025 # Statistik Juni 2025
```

**Data yang Ditampilkan:**
- Total pendapatan bulanan
- Total komisi driver
- Rata-rata order per hari
- Performa per driver
- Perbandingan dengan bulan sebelumnya

### 3. **Peringkat Driver** (`/stats peringkat`)
Menampilkan top 10 driver berdasarkan total pendapatan bulan ini.

**Format:** `/stats peringkat`
- **Tidak ada parameter**

**Data yang Ditampilkan:**
- Peringkat 1-10 driver
- Total pendapatan per driver
- Jumlah order per driver
- Rata-rata pendapatan per order

## 📈 Contoh Output

### Statistik Harian
```
📊 STATISTIK HARIAN - 23/06/2025

📦 Total Order: 15
💰 Total Ongkir: Rp 180,000
👥 Driver Aktif: 8
✅ Order Selesai: 12
❌ Order Batal: 3
📈 Rata-rata per Driver: Rp 22,500

🏆 Driver Terbaik Hari Ini:
1. #007 - Rp 45,000 (3 order)
2. #012 - Rp 32,000 (2 order)
3. #005 - Rp 28,000 (2 order)
```

### Statistik Bulanan
```
📊 STATISTIK BULANAN - Juni 2025

💰 Total Pendapatan: Rp 4,250,000
💸 Total Komisi: Rp 637,500
📦 Total Order: 425
📅 Rata-rata per Hari: 14.2 order
👥 Driver Aktif: 12

📈 Perbandingan dengan Mei 2025:
✅ Pendapatan: +15% (Rp 3,700,000 → Rp 4,250,000)
✅ Order: +8% (393 → 425)
✅ Driver Aktif: +2 (10 → 12)

🏆 Top 5 Driver Bulan Ini:
1. #007 - Rp 850,000 (85 order)
2. #012 - Rp 720,000 (72 order)
3. #005 - Rp 680,000 (68 order)
4. #009 - Rp 520,000 (52 order)
5. #003 - Rp 480,000 (48 order)
```

### Peringkat Driver
```
🏆 PERINGKAT DRIVER - Juni 2025

🥇 #007 - John Doe
   💰 Total: Rp 850,000
   📦 Order: 85
   📊 Rata-rata: Rp 10,000/order

🥈 #012 - Jane Smith
   💰 Total: Rp 720,000
   📦 Order: 72
   📊 Rata-rata: Rp 10,000/order

🥉 #005 - Mike Johnson
   💰 Total: Rp 680,000
   📦 Order: 68
   📊 Rata-rata: Rp 10,000/order

4. #009 - Sarah Wilson - Rp 520,000 (52 order)
5. #003 - David Brown - Rp 480,000 (48 order)
6. #015 - Lisa Davis - Rp 420,000 (42 order)
7. #008 - Tom Miller - Rp 380,000 (38 order)
8. #011 - Anna Garcia - Rp 320,000 (32 order)
9. #014 - Chris Lee - Rp 280,000 (28 order)
10. #002 - Emma White - Rp 240,000 (24 order)
```

## 🔄 Sistem Otomatis

### Pengumpulan Data Harian
- **Waktu:** Setiap hari jam 22:30 WITA
- **Proses:** Mengumpulkan semua data order hari tersebut
- **Penyimpanan:** File `daily_stats.json`
- **Konten:** Total order, ongkir, driver aktif, status order

### Reset Statistik Bulanan
- **Waktu:** Setiap tanggal 1 jam 00:00 WITA
- **Proses:** Mengosongkan kolom statistik bulanan di sheet
- **Kolom yang Direset:**
  - Total Order Bulan Ini
  - Total Komisi Bulan Ini
  - Total Pendapatan Bulan Ini

### File Data
- **`daily_stats.json`:** Data statistik harian
- **`reset_log.json`:** Log reset bulanan untuk mencegah duplikasi

## 🛠️ Implementasi Teknis

### Modul yang Terlibat
1. **`statisticsManager.js`** - Logika pengumpulan dan perhitungan data
2. **`statisticsCommands.js`** - Handler perintah `/stats`
3. **`sheetsManager.js`** - Akses dan update data di Google Sheets
4. **`index.js`** - Scheduler otomatis dan routing perintah

### Scheduler
```javascript
// Pengumpulan harian - 22:30 WITA
function setupDailyStatsScheduler() {
    // Hitung waktu sampai 22:30 WITA
    // Jalankan pengumpulan data
    // Simpan ke daily_stats.json
}

// Reset bulanan - 00:00 WITA tanggal 1
function setupMonthlyResetScheduler() {
    // Cek apakah tanggal 1
    // Reset kolom statistik bulanan
    // Update reset_log.json
}
```

## 📋 Persyaratan Data

### Google Sheets Structure
Untuk fitur statistik berfungsi optimal, pastikan sheet memiliki kolom:

**Sheet `Data Driver`:**
- `Total Order Bulan Ini` - Jumlah order bulan ini
- `Total Komisi Bulan Ini` - Total komisi bulan ini  
- `Total Pendapatan Bulan Ini` - Total pendapatan bulan ini

**Sheet `History_Saldo`:**
- `ID Order` - ID order yang terkait
- `Ongkir Order` - Ongkir order yang diproses

### Data yang Diperlukan
- Order dengan status "Selesai" atau "Selesai (Auto)"
- Data driver yang aktif
- Transaksi saldo yang valid

## 🚨 Troubleshooting

### Error "Data tidak ditemukan"
- Pastikan ada order dengan status selesai
- Cek koneksi ke Google Sheets
- Verifikasi format tanggal yang benar

### Error "Gagal mengambil statistik"
- Cek log error di console
- Pastikan semua modul terinstall
- Restart bot jika diperlukan

### Scheduler Tidak Berjalan
- Cek log startup untuk pesan scheduler
- Pastikan timezone server benar
- Verifikasi file `daily_stats.json` terisi

## 💡 Tips Penggunaan

### Untuk Admin
1. **Monitoring Harian:** Gunakan `/stats harian` setiap pagi
2. **Review Bulanan:** Gunakan `/stats bulanan` di akhir bulan
3. **Motivasi Driver:** Gunakan `/stats peringkat` untuk kompetisi

### Untuk Analisis
1. **Trend Pendapatan:** Bandingkan statistik bulanan
2. **Performa Driver:** Monitor peringkat secara berkala
3. **Optimasi:** Identifikasi driver terbaik untuk training

## 🔒 Keamanan

- Hanya admin yang terdaftar yang bisa mengakses statistik
- Data sensitif tidak ditampilkan (nomor telepon, alamat detail)
- Log semua akses statistik untuk audit

## 📞 Bantuan

Jika mengalami masalah dengan fitur statistik:
1. Cek log error di console
2. Verifikasi format perintah yang benar
3. Pastikan data di Google Sheets lengkap
4. Restart bot jika diperlukan

---

**Versi:** 1.0  
**Update Terakhir:** Juni 2025  
**Dibuat Oleh:** WhatsApp Bot Admin Team 