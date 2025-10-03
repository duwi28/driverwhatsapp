# 🚗 Panduan Perintah Driver

## 📋 Daftar Perintah Driver

Driver dapat menggunakan perintah-perintah berikut untuk mengelola order dan melihat informasi akun mereka.

### 🔍 **Perintah Profil & Informasi**

#### `/profile`
Menampilkan profil lengkap driver termasuk saldo, statistik order, dan informasi akun.

**Contoh:**
```
/profile
```

**Output:**
```
Profil Lengkap Driver

Informasi Akun
🆔 ID Driver: #007
📛 Nama: John Doe
📱 Nomor WA: 6281234567890
🗓️ Tanggal Daftar: 01/01/2024
🚦 Status Akun: Aktif

--- Keuangan & Kinerja ---

💰 Saldo Saat Ini: Rp150,000
📈 Total Order Bulan Ini: 15 order
📦 Jumlah Order Total: 150 order
⭐ Rating Rata-rata: 4.8
⚠️ Status Pelanggaran: Aman

Pembaruan terakhir pada: 15/01/2024 14:30:25
```

#### `/help`
Menampilkan daftar semua perintah yang tersedia untuk driver.

**Contoh:**
```
/help
```

---

### 📦 **Perintah Manajemen Order**

#### `/order <ID_Order>`
Menampilkan detail lengkap order yang telah diklaim oleh driver.

**Format:**
```
/order <ID_Order>
```

**Contoh:**
```
/order 70
```

**Output:**
```
📦 ORDER 70 - DITUGASKAN KEPADA ANDA

📍 Alamat Inisial:
Jl. Rukun RT 05 No 120
Rumah pas depan gang kenanga

📋 Detail Lengkap:
Alamat ambil : jl rukun rt 05 no 120
Rmh pas dpn gg kenanga
No HP : 081257091404
Nama : endah

Alamat tujuan : jl adam malik perumahan citra gria blok H no 4
No HP :081253127700
Nama : deby

Jumlah Talangan : 
Ongkir : 12

Jenis barang : kue

💰 Ongkir: Rp 12,000

⏰ Status: Diklaim
👤 Driver: John Doe

---
PERINTAH YANG TERSEDIA:
• Ketik `/selesai 70` untuk konfirmasi order selesai
• Ketik `/batal 70 <alasan>` untuk membatalkan order

⚠️ PENTING: Setelah order selesai, saldo Anda akan dipotong sebesar ongkir order ini.
```

#### `/selesai <ID_Order>`
Mengkonfirmasi bahwa order telah selesai. **Saldo driver akan otomatis dipotong sebesar ongkir order.**

**Format:**
```
/selesai <ID_Order>
```

**Contoh:**
```
/selesai 70
```

**Output ke Driver:**
```
✅ Order 70 berhasil diselesaikan!

💰 Saldo dipotong: Rp12,000
💳 Saldo baru: Rp138,000
```

**Notifikasi ke Grup Admin:**
```
✅ ORDER SELESAI

📦 Order ID: 70
👤 Driver: John Doe
💰 Ongkir: Rp12,000
💳 Saldo Baru: Rp138,000

Order telah berhasil diselesaikan dan saldo driver telah dipotong.
```

#### `/batal <ID_Order> <alasan>`
Membatalkan order yang telah diklaim dengan memberikan alasan. Order akan dikembalikan ke antrian.

**Format:**
```
/batal <ID_Order> <alasan>
```

**Contoh:**
```
/batal 70 Kendala teknis
/batal 70 Lokasi tidak ditemukan
/batal 70 Kendaraan rusak
```

**Output ke Driver:**
```
❌ Order 70 berhasil dibatalkan!

📝 Alasan: Kendala teknis

Order telah dikembalikan ke antrian untuk driver lain.
```

**Notifikasi ke Grup Admin:**
```
❌ ORDER DIBATALKAN

📦 Order ID: 70
👤 Driver: John Doe
📝 Alasan: Kendala teknis

Order telah dibatalkan dan dikembalikan ke antrian.
```

---

## ⚠️ **Penting untuk Diperhatikan**

### 🔒 **Keamanan & Validasi**
- Hanya driver yang aktif yang dapat menggunakan perintah
- Driver hanya dapat mengelola order yang mereka klaim sendiri
- Setiap aksi akan divalidasi untuk mencegah penyalahgunaan

### 💰 **Sistem Saldo**
- **Pemotongan Otomatis:** Saldo akan otomatis dipotong saat order selesai
- **Validasi Saldo:** Sistem akan mengecek kecukupan saldo sebelum pemotongan
- **Riwayat Transaksi:** Semua transaksi dicatat di sheet `History_Saldo`

### 📊 **Update Statistik**
- **Total Order Bulan Ini:** Otomatis bertambah saat order selesai
- **Jumlah Order Total:** Otomatis bertambah saat order selesai
- **Last Update:** Otomatis diperbarui saat ada transaksi saldo

### 🔄 **Status Order**
- **Menunggu:** Order tersedia untuk diklaim
- **Diklaim:** Order sedang dikerjakan oleh driver
- **Selesai:** Order telah selesai, saldo dipotong
- **Dibatalkan:** Order dibatalkan, kembali ke antrian

---

## 🚨 **Troubleshooting**

### **Error "Driver tidak valid atau tidak aktif"**
- Pastikan nomor WhatsApp terdaftar di sheet `Data Driver`
- Pastikan status driver adalah "Aktif"
- Hubungi admin jika ada masalah

### **Error "Order tidak dapat diakses"**
- Pastikan order sudah diklaim oleh driver yang bersangkutan
- Pastikan status order adalah "Diklaim"
- Gunakan `/order <ID>` untuk melihat detail order

### **Error "Saldo tidak cukup"**
- Cek saldo dengan `/profile`
- Lakukan top up melalui admin jika diperlukan
- Pastikan saldo mencukupi untuk ongkir order

### **Error "Order tidak ditemukan"**
- Pastikan ID order benar
- Pastikan order masih ada di sistem
- Hubungi admin jika ada masalah

---

## 📞 **Bantuan**

Jika mengalami masalah atau ada pertanyaan:
1. Gunakan `/help` untuk melihat daftar perintah
2. Gunakan `/profile` untuk cek status akun
3. Hubungi admin melalui grup WhatsApp
4. Pastikan koneksi internet stabil

---

## 🔄 **Alur Kerja Order**

1. **Klaim Order:** Driver mengetik ID order di grup
2. **Terima Detail:** Driver mendapat detail lengkap via personal message
3. **Kerjakan Order:** Driver mengirimkan order sesuai detail
4. **Konfirmasi Selesai:** Driver ketik `/selesai <ID>` 
5. **Saldo Dipotong:** Sistem otomatis memotong saldo
6. **Statistik Update:** Total order driver bertambah
7. **Notifikasi Admin:** Admin mendapat notifikasi di grup

**Atau jika ada masalah:**
4. **Batalkan Order:** Driver ketik `/batal <ID> <alasan>`
5. **Order Kembali:** Order dikembalikan ke antrian
6. **Notifikasi Admin:** Admin mendapat notifikasi pembatalan 