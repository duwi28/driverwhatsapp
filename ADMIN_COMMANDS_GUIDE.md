# 🤖 Panduan Perintah Admin

## Ikhtisar

Fitur Perintah Admin memungkinkan kontrol bot jarak jauh melalui WhatsApp, memastikan admin dapat mengelola operasi tanpa akses server langsung.

## 🔑 Akses Admin

Hanya nomor yang terdaftar di `config.js` yang dapat menjalankan perintah ini.

- `6282272332855`
- `6282252662511`

## 📚 Daftar Perintah

Semua perintah harus diawali dengan garis miring (`/`).

### Perintah Sistem
-   `/restart`: Merestart proses bot menggunakan PM2.
-   `/status`: Menampilkan status koneksi, penggunaan memori, dan waktu aktif (uptime) bot.
-   `/logs`: Menampilkan log ringkas dari aktivitas bot terakhir.
-   `/health`: Melakukan pengecekan kesehatan umum pada sistem bot.
-   `/help`: Menampilkan pesan bantuan ini.

### Manajemen Order
-   `/order`: Memulai proses input order baru secara interaktif.
-   `/deleteorder <ID_Order>`: Menghapus order yang ada di antrian.
-   `/cancel`: Membatalkan proses input yang sedang berjalan.
-   `/reset`: Mengulang proses input dari awal.

### Manajemen Driver & Saldo
-   `/topup <ID_Driver> <Jumlah>`: Menambah saldo driver.
    -   Contoh: `/topup #007 50000`
-   `/ceksaldo <ID_Driver>`: Mengecek saldo driver.
    -   Contoh: `/ceksaldo #007`
-   `/infodriver <ID_Driver>`: Melihat profil lengkap driver.
    -   Contoh: `/infodriver #007`

### Monitoring & Rekap
-   `/rekap`: Jalankan rekap harian manual untuk order yang belum selesai
-   `/cekorder`: Cek order yang masih diklaim tapi belum selesai

### 📊 **Statistik & Laporan (Baru)**
-   `/stats harian [DD/MM/YYYY]`: Menampilkan statistik harian (opsional, default hari ini)
    -   Contoh: `/stats harian` atau `/stats harian 23/06/2025`
-   `/stats bulanan [MM/YYYY]`: Menampilkan statistik bulanan (opsional, default bulan ini)
    -   Contoh: `/stats bulanan` atau `/stats bulanan 06/2025`
-   `/stats peringkat`: Menampilkan peringkat driver berdasarkan total pendapatan bulan ini

**Fitur Statistik yang Tersedia:**
- **Statistik Harian:** Total order, total ongkir, driver aktif, order selesai/batal
- **Statistik Bulanan:** Total pendapatan, komisi, order per driver, rata-rata per hari
- **Peringkat Driver:** Top 10 driver berdasarkan pendapatan bulanan

**Data Otomatis:**
- Pengumpulan data statistik harian otomatis setiap 22:30 WITA
- Data tersimpan di file `daily_stats.json`
- Reset statistik bulanan otomatis setiap tanggal 1

**Penting:** Selalu gunakan ID Driver yang valid (diawali dengan `#`) saat menjalankan perintah terkait driver.

## 🛡️ Keamanan & Praktik Terbaik

-   **Gunakan di Chat Pribadi**: Untuk menjaga kerahasiaan, jalankan perintah admin di chat pribadi dengan bot.
-   **Validasi**: Sistem akan memvalidasi setiap perintah dan parameter untuk mencegah error.
-   **Logging**: Semua aktivitas perintah admin akan dicatat untuk keperluan audit dan troubleshooting.
-   **Timeout**: Sesi interaktif seperti `/order` memiliki timeout 5 menit untuk mencegah state macet.
-   **Jaga Kerahasiaan Nomor Admin**: Jangan bagikan nomor yang terdaftar sebagai admin.

## 🚗 **Sistem Konfirmasi Driver (Baru)**

### 📋 **Fitur Baru yang Ditambahkan**

Sistem sekarang mendukung konfirmasi order langsung dari driver dengan fitur-fitur berikut:

#### **Perintah Driver yang Tersedia:**
- `/profile` - Lihat profil dan saldo
- `/order <ID>` - Lihat detail order yang diklaim
- `/selesai <ID>` - Konfirmasi order selesai (saldo otomatis dipotong)
- `/batal <ID> <alasan>` - Batalkan order dengan alasan
- `/help` - Bantuan perintah driver

#### **Notifikasi Otomatis:**
- **Order Selesai:** Admin mendapat notifikasi di grup saat driver konfirmasi selesai
- **Order Dibatalkan:** Admin mendapat notifikasi di grup saat driver batalkan order
- **Detail Lengkap:** Format pesan order ke driver lebih informatif dengan note dan instruksi

#### **Keamanan & Validasi:**
- Driver hanya dapat mengelola order yang mereka klaim sendiri
- Validasi saldo sebelum pemotongan otomatis
- Update statistik driver otomatis (Total Order Bulan Ini, Jumlah Order Total)
- Pencatatan transaksi di sheet `History_Saldo`

### 🔄 **Alur Kerja Baru:**

1. **Driver Klaim Order:** Driver ketik ID order di grup
2. **Terima Detail:** Driver mendapat detail lengkap via personal message dengan instruksi
3. **Kerjakan Order:** Driver mengirimkan order sesuai detail
4. **Konfirmasi Selesai:** Driver ketik `/selesai <ID>` 
5. **Saldo Otomatis Dipotong:** Sistem memotong saldo driver
6. **Statistik Update:** Total order driver bertambah
7. **Notifikasi Admin:** Admin mendapat notifikasi di grup

**Atau jika ada masalah:**
4. **Batalkan Order:** Driver ketik `/batal <ID> <alasan>`
5. **Order Kembali:** Order dikembalikan ke antrian
6. **Notifikasi Admin:** Admin mendapat notifikasi pembatalan

### 📊 **Format Pesan Order ke Driver:**

```
📦 ORDER 70 BERHASIL DICLAIM!

📍 Alamat Inisial:
Jl. Rukun RT 05 No 120
Rumah pas depan gang kenanga

📋 Detail Lengkap:
[Detail lengkap order]

💰 Ongkir: Rp 12,000
👤 Driver: John Doe

---
PERINTAH YANG TERSEDIA:
• Ketik `/order 70` untuk melihat detail lengkap
• Ketik `/selesai 70` untuk konfirmasi order selesai
• Ketik `/batal 70 <alasan>` untuk membatalkan order

⚠️ PENTING: 
- Setelah order selesai, saldo Anda akan dipotong sebesar ongkir order ini
- Pastikan untuk mengkonfirmasi selesai setelah order benar-benar selesai
- Jika ada kendala, segera batalkan order dengan alasan yang jelas

Silakan segera ambil order ini dan lakukan pengiriman.
```

### 🎯 **Keuntungan Sistem Baru:**

1. **Efisiensi:** Admin tidak perlu manual memproses setiap order selesai
2. **Real-time:** Konfirmasi langsung dari driver yang mengerjakan
3. **Transparansi:** Admin mendapat notifikasi otomatis untuk setiap aksi
4. **Keamanan:** Validasi ketat untuk mencegah penyalahgunaan
5. **Akurasi:** Statistik driver update otomatis
6. **Fleksibilitas:** Driver dapat batalkan order jika ada kendala

---

## ⚠️ **Penting untuk Diperhatikan**

### 🔒 **Keamanan**
- Pastikan menggunakan ID Driver yang benar (termasuk tanda #)
- Semua perintah admin memerlukan validasi nomor WhatsApp
- Sistem memiliki rate limiting untuk mencegah spam

### 💰 **Sistem Saldo**
- Saldo driver akan otomatis dipotong saat order selesai
- Sistem akan mengecek kecukupan saldo sebelum pemotongan
- Semua transaksi dicatat di sheet `History_Saldo`

### 📊 **Monitoring**
- Gunakan `/status` untuk monitoring kesehatan bot
- Gunakan `/logs` untuk debugging jika ada masalah
- Monitor notifikasi order selesai/dibatalkan di grup

---

## 🚨 **Troubleshooting**

### **Error "ID driver tidak ditemukan"**
- Pastikan format ID benar (contoh: #007)
- Pastikan driver terdaftar di sheet `Data Driver`
- Pastikan status driver adalah "Aktif"

### **Error "Gagal mengirim notifikasi ke driver"**
- Pastikan nomor WhatsApp driver benar di database
- Pastikan driver tidak memblokir bot
- Cek log untuk detail error

### **Error "Order tidak dapat diproses"**
- Pastikan order masih ada di sistem
- Pastikan status order valid
- Cek log untuk detail error

---

## 📞 **Bantuan**

Jika mengalami masalah:
1. Gunakan `/help` untuk melihat daftar perintah
2. Gunakan `/status` untuk cek kesehatan sistem
3. Gunakan `/logs` untuk debugging
4. Restart bot dengan `/restart` jika diperlukan

---

## 🔄 **Alur Kerja Lengkap**

### **Tambah Order Baru:**
1. Admin ketik `/order`
2. Bot meminta input secara interaktif
3. Order ditambahkan ke Google Sheets
4. Order otomatis dikirim ke grup driver

### **Proses Order:**
1. Driver klaim order di grup
2. Driver mendapat detail via personal message
3. Driver kerjakan order
4. Driver konfirmasi selesai dengan `/selesai <ID>`
5. Saldo otomatis dipotong
6. Admin mendapat notifikasi

### **Jika Driver Tidak Konfirmasi:**
1. Sistem menunggu hingga jam 22.00 WITA
2. Sistem otomatis memproses order yang belum selesai
3. Status order berubah menjadi "Selesai (Auto)"
4. Saldo driver dipotong otomatis
5. Admin mendapat notifikasi rekap lengkap

### **Top Up Driver:**
1. Admin ketik `/topup #007 50000`
2. Saldo driver bertambah
3. Transaksi dicatat di history
4. Driver mendapat notifikasi personal

## 🕐 **Sistem Rekap Harian Otomatis**

### 📋 **Apa itu Sistem Rekap Harian?**

Sistem rekap harian adalah "jaring pengaman" yang berjalan otomatis setiap hari pada jam **22.00 WITA** untuk menangani order yang tidak dikonfirmasi selesai oleh driver.

### 🎯 **Mengapa Diperlukan?**

1. **Driver lupa konfirmasi** `/selesai` setelah order selesai
2. **Driver sibuk/offline** dan tidak sempat konfirmasi
3. **Masalah teknis** yang menghambat konfirmasi
4. **Order sebenarnya sudah selesai** tapi tidak dikonfirmasi

### ⚙️ **Cara Kerja Sistem:**

#### **Otomatis (Setiap Jam 22.00 WITA):**
1. Sistem mengecek semua order dengan status "Diklaim"
2. Otomatis mengubah status menjadi "Selesai (Auto)"
3. Memotong saldo driver sesuai ongkir order
4. Update statistik driver (Total Order Bulan Ini, Jumlah Order Total)
5. Mencatat transaksi di sheet `History_Saldo`
6. Mengirim notifikasi rekap ke grup admin

#### **Manual (Perintah Admin):**
- `/rekap` - Jalankan rekap manual kapan saja
- `/cekorder` - Cek order yang masih diklaim

### 📊 **Format Notifikasi Rekap:**

```
📊 REKAP HARIAN ORDER 📊

⏰ Waktu: 15/01/2024 22:00:25
📦 Total Diproses: 3 order
❌ Error: 1 order

✅ Order yang Otomatis Selesai:
• Order 70 - John Doe (#007)
  💰 Ongkir: Rp12,000
• Order 71 - Jane Smith (#008)
  💰 Ongkir: Rp15,000
• Order 72 - Bob Wilson (#009)
  💰 Ongkir: Rp8,000

⚠️ Order yang Dilewati:
• Order 73 - Driver tidak aktif

💡 Catatan: Order yang tidak dikonfirmasi selesai oleh driver dalam 24 jam akan otomatis diselesaikan oleh sistem.
```

### 🔧 **Perintah Monitoring:**

#### `/rekap`
Menjalankan rekap harian secara manual. Berguna jika:
- Ingin memproses order yang lama sebelum jam 22.00
- Ada masalah dengan sistem otomatis
- Ingin memastikan semua order terproses

**Contoh:**
```
/rekap
```

**Output:**
```
🔄 Memulai rekap harian order yang belum selesai...

Mohon tunggu, proses ini mungkin memakan waktu beberapa menit.

[Setelah selesai akan muncul notifikasi rekap lengkap]
```

#### `/cekorder`
Mengecek order yang masih diklaim tapi belum selesai.

**Contoh:**
```
/cekorder
```

**Output:**
```
📋 ORDER YANG MASIH DIKLAIM 📋

📦 Total: 2 order

1. Order 70
   📍 Jl. Rukun RT 05 No 120
   👤 John Doe (#007)
   💰 Rp12,000

2. Order 71
   📍 Jl. Adam Malik No 15
   👤 Jane Smith (#008)
   💰 Rp15,000

💡 Saran:
• Gunakan /rekap untuk otomatis selesaikan order yang lama
• Hubungi driver untuk konfirmasi status order
• Order yang tidak dikonfirmasi dalam 24 jam akan otomatis selesai
```

### ⚠️ **Status Order Setelah Rekap:**

- **"Selesai"** - Dikonfirmasi manual oleh driver
- **"Selesai (Auto)"** - Otomatis selesai oleh sistem rekap
- **"Dibatalkan"** - Dibatalkan oleh driver
- **"Diklaim"** - Masih dalam proses

### 🔒 **Keamanan Sistem:**

1. **Validasi Driver:** Hanya driver aktif yang ordernya diproses
2. **Validasi Saldo:** Hanya memotong jika saldo mencukupi
3. **Pencatatan Lengkap:** Semua transaksi dicatat di `History_Saldo`
4. **Notifikasi Admin:** Admin selalu mendapat laporan lengkap
5. **Manual Override:** Admin dapat menjalankan rekap manual kapan saja

### 🎯 **Keuntungan Sistem Rekap:**

1. **Tidak Ada Order Terlewat:** Semua order akan terproses maksimal 24 jam
2. **Otomatis:** Tidak perlu intervensi manual setiap hari
3. **Transparan:** Admin mendapat laporan lengkap
4. **Aman:** Validasi ketat untuk mencegah kesalahan
5. **Fleksibel:** Bisa manual jika diperlukan

### 🚨 **Troubleshooting Rekap:**

#### **Error "Driver tidak ditemukan"**
- Driver mungkin sudah dihapus dari database
- Cek sheet `Data Driver` untuk memastikan data driver masih ada

#### **Error "Driver tidak aktif"**
- Driver status bukan "Aktif"
- Aktifkan driver di sheet `Data Driver` jika diperlukan

#### **Error "Saldo tidak cukup"**
- Driver tidak memiliki saldo cukup untuk ongkir
- Lakukan top up terlebih dahulu

#### **Sistem Otomatis Tidak Berjalan**
- Cek log untuk error
- Jalankan `/rekap` secara manual
- Restart bot jika diperlukan

---

## 🔄 **Alur Kerja Lengkap**

### **Tambah Order Baru:**
1. Admin ketik `/order`
2. Bot meminta input secara interaktif
3. Order ditambahkan ke Google Sheets
4. Order otomatis dikirim ke grup driver

### **Proses Order:**
1. Driver klaim order di grup
2. Driver mendapat detail via personal message
3. Driver kerjakan order
4. Driver konfirmasi selesai dengan `/selesai <ID>`
5. Saldo otomatis dipotong
6. Admin mendapat notifikasi

### **Jika Driver Tidak Konfirmasi:**
1. Sistem menunggu hingga jam 22.00 WITA
2. Sistem otomatis memproses order yang belum selesai
3. Status order berubah menjadi "Selesai (Auto)"
4. Saldo driver dipotong otomatis
5. Admin mendapat notifikasi rekap lengkap

### **Top Up Driver:**
1. Admin ketik `/topup #007 50000`
2. Saldo driver bertambah
3. Transaksi dicatat di history
4. Driver mendapat notifikasi personal

---
*Dokumentasi ini terakhir diperbarui pada 22/06/2025.*