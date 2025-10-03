# 📊 Panduan Statistik Realtime WhatsApp Bot

## 🎯 Ikhtisar

Fitur **Statistik Realtime** memungkinkan admin untuk melihat laporan detail tentang performa order, driver, dan pendapatan secara **real-time** melalui perintah WhatsApp. Data dihitung langsung dari order terbaru, bukan dari data yang sudah disimpan sebelumnya.

## 🔄 Perbedaan dengan Statistik Lama

| Fitur | Statistik Lama | Statistik Realtime |
|-------|----------------|-------------------|
| **Sumber Data** | Sheet "Statistik Harian Bulanan" | Data order langsung |
| **Update** | Setiap malam jam 22:30 | Setiap kali diminta |
| **Akurasi** | Data kemarin | Data saat ini |
| **Kecepatan** | Cepat (data tersimpan) | Sedikit lebih lambat (hitung ulang) |
| **Fleksibilitas** | Terbatas | Sangat fleksibel |

## 📋 Perintah yang Tersedia

### 1. **Statistik Harian Realtime** (`/stats harian`)
Menampilkan ringkasan aktivitas order untuk hari tertentu dengan data realtime.

**Format:** `/stats harian [DD/MM/YYYY]`
- **Parameter opsional:** Tanggal dalam format DD/MM/YYYY
- **Default:** Hari ini jika tidak ada parameter

**Contoh:**
```
/stats harian          # Statistik hari ini (realtime)
/stats harian 23/06/2025  # Statistik tanggal 23 Juni 2025 (realtime)
```

**Data yang Ditampilkan:**
- Total order hari tersebut
- Status order (Selesai, Diklaim, Menunggu, Dibatalkan)
- Total ongkir dan komisi
- Driver aktif
- Top 3 driver hari ini
- Waktu update terakhir

### 2. **Statistik Bulanan Realtime** (`/stats bulanan`)
Menampilkan ringkasan aktivitas order untuk bulan tertentu dengan data realtime.

**Format:** `/stats bulanan [MM/YYYY]`
- **Parameter opsional:** Bulan dan tahun dalam format MM/YYYY
- **Default:** Bulan ini jika tidak ada parameter

**Contoh:**
```
/stats bulanan         # Statistik bulan ini (realtime)
/stats bulanan 06/2025 # Statistik Juni 2025 (realtime)
```

**Data yang Ditampilkan:**
- Total order bulanan
- Order selesai
- Rata-rata order per hari
- Total pendapatan dan komisi
- Driver aktif bulan ini
- Top 10 driver bulan ini
- Waktu update terakhir

### 3. **Peringkat Driver Realtime** (`/stats peringkat`)
Menampilkan top 10 driver berdasarkan total pendapatan bulan ini dengan data realtime.

**Format:** `/stats peringkat`
- **Tidak ada parameter**

**Data yang Ditampilkan:**
- Peringkat 1-10 driver
- Total pendapatan per driver
- Jumlah order per driver
- Rata-rata pendapatan per order
- Waktu update terakhir

## 📈 Contoh Output Realtime

### Statistik Harian Realtime
```
📊 STATISTIK HARIAN REALTIME - 23/06/2025

📦 Ringkasan Order
   - Total Order: 15
   - ✅ Selesai: 12
   - ⏳ Diklaim: 2
   - ⏰ Menunggu: 1
   - ❌ Dibatalkan: 0

💰 Pendapatan
   - Total Ongkir: Rp 180,000
   - Total Komisi: Rp 18,000
   - Rata-rata/Order: Rp 12,000

👥 Driver
   - Driver Aktif: 8 driver

🏆 Top 3 Driver Hari Ini
1. #007 - Rp 45,000 (3 order)
2. #012 - Rp 32,000 (2 order)
3. #005 - Rp 28,000 (2 order)

⏰ Update: 23/06/2025 14:30:25
```

### Statistik Bulanan Realtime
```
📊 STATISTIK BULANAN REALTIME - 6/2025

📦 Ringkasan Bulanan
   - Total Order: 450
   - ✅ Selesai: 420
   - Rata-rata/Hari: 15

💰 Pendapatan Bulanan
   - Total Ongkir: Rp 5,400,000
   - Total Komisi: Rp 540,000
   - Rata-rata/Order: Rp 12,000

👥 Driver
   - Driver Aktif: 25 driver

🏆 Top 10 Driver Bulan Ini
1. #007 - Rp 450,000 (45 order)
2. #012 - Rp 380,000 (38 order)
3. #005 - Rp 320,000 (32 order)
...

⏰ Update: 23/06/2025 14:30:25
```

### Peringkat Driver Realtime
```
🏆 PERINGKAT DRIVER BULAN INI - 6/2025

1. #007 - Rp 450,000 (45 order, rata-rata Rp 10,000)
2. #012 - Rp 380,000 (38 order, rata-rata Rp 10,000)
3. #005 - Rp 320,000 (32 order, rata-rata Rp 10,000)
4. #023 - Rp 280,000 (28 order, rata-rata Rp 10,000)
5. #015 - Rp 250,000 (25 order, rata-rata Rp 10,000)
...

⏰ Update: 23/06/2025 14:30:25
```

## 🔧 Cara Kerja Sistem Realtime

### 1. **Pengambilan Data**
- Sistem mengambil semua data order dari sheet "Data Order Driver 1"
- Filter berdasarkan tanggal/bulan yang diminta
- Hitung ulang semua statistik dari data mentah

### 2. **Perhitungan Statistik**
- **Total Order:** Jumlah order dengan waktu klaim sesuai tanggal
- **Status Order:** Dihitung berdasarkan kolom status (E)
- **Pendapatan:** Total ongkir dari kolom ongkir (D)
- **Komisi:** 10% dari total ongkir order selesai
- **Driver Aktif:** Jumlah driver unik yang mengklaim order

### 3. **Peringkat Driver**
- Kelompokkan order berdasarkan driver ID
- Hitung total pendapatan per driver
- Sort berdasarkan total pendapatan tertinggi
- Ambil top 10 untuk bulanan, top 3 untuk harian

## ⚡ Keunggulan Realtime

### ✅ **Akurasi Tinggi**
- Data selalu up-to-date
- Tidak ada delay atau cache
- Menampilkan status order terkini

### ✅ **Fleksibilitas**
- Bisa lihat statistik kapan saja
- Tidak perlu menunggu update otomatis
- Bisa lihat data tanggal tertentu

### ✅ **Detail Lengkap**
- Status order per kategori
- Top driver dengan detail
- Waktu update terakhir

### ✅ **Transparansi**
- Data dihitung langsung dari order
- Tidak ada manipulasi data
- Bisa cross-check dengan sheet

## 🚀 Cara Penggunaan

### Untuk Admin:
1. **Kirim perintah** `/stats` untuk melihat opsi
2. **Pilih jenis statistik** yang diinginkan
3. **Tunggu beberapa detik** untuk perhitungan
4. **Lihat hasil** dalam format yang rapi

### Contoh Penggunaan:
```
Admin: /stats
Bot: 📊 PERINTAH STATISTIK

/stats harian [DD/MM/YYYY] - Statistik harian realtime
/stats bulanan [MM/YYYY] - Statistik bulanan realtime
/stats peringkat - Peringkat driver realtime

💡 Realtime: Data dihitung langsung dari order terbaru

Admin: /stats harian
Bot: ⏳ Menghitung statistik realtime untuk tanggal 23/06/2025...
[Hasil statistik ditampilkan]
```

## 🔍 Troubleshooting

### Masalah Umum:

**1. "Terjadi kesalahan saat menghitung statistik"**
- Cek koneksi internet
- Pastikan Google Sheets bisa diakses
- Restart bot jika perlu

**2. "Tidak ada data untuk tanggal tersebut"**
- Pastikan format tanggal benar (DD/MM/YYYY)
- Cek apakah ada order di tanggal tersebut
- Pastikan order sudah diklaim (ada waktu klaim)

**3. "Data tidak akurat"**
- Pastikan menggunakan perintah realtime
- Cek apakah ada order baru yang belum diproses
- Refresh dengan kirim ulang perintah

## 📝 Catatan Penting

1. **Waktu Update:** Setiap kali perintah dikirim, data dihitung ulang
2. **Performa:** Perhitungan realtime membutuhkan waktu 2-5 detik
3. **Akurasi:** Data berdasarkan waktu klaim order, bukan waktu pembuatan
4. **Komisi:** Dihitung 10% dari ongkir untuk order dengan status "Selesai"
5. **Driver Aktif:** Driver yang mengklaim minimal 1 order dalam periode

## 🎉 Kesimpulan

Fitur **Statistik Realtime** memberikan admin akses ke data yang akurat dan up-to-date kapan saja. Dengan perhitungan langsung dari data order, admin bisa memantau performa bisnis secara real-time dan membuat keputusan yang tepat berdasarkan data terkini. 