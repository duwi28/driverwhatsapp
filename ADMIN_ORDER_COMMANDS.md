# 📝 Admin Order Commands

## 🎯 **Fitur Baru: Manajemen Order via WhatsApp**

Admin sekarang bisa menambah dan menghapus order langsung dari WhatsApp tanpa perlu membuka Google Sheets!

## 📋 **Perintah yang Tersedia:**

### **1. 📝 /Order - Tambah Order Baru**
**Cara Penggunaan:**
```
Admin: /Order
Bot: "Masukkan alamat order:"
Admin: "Pattimura - S alimudin"
Bot: "Masukkan detail order:"
Admin: "Baju, Talangan -"
Bot: "Masukkan ongkir (dalam angka):"
Admin: "13000"
Bot: "✅ Order berhasil ditambahkan!"
```

**Fitur:**
- ✅ **Step-by-step** - Bot memandu input
- ✅ **Validasi** - Ongkir harus angka
- ✅ **Timeout** - 5 menit per input
- ✅ **Cancel** - Bisa dibatalkan kapan saja
- ✅ **Auto-send** - Order langsung dikirim ke grup

### **2. 🚫 /cancel - Batal Command**
**Cara Penggunaan:**
```
Admin: /cancel
Bot: "❌ Command dibatalkan"
```

**Fitur:**
- ✅ **Batal kapan saja** - Saat input order
- ✅ **Reset state** - Bersihkan status input
- ✅ **Feedback jelas** - Admin tahu command dibatalkan

### **3. 🗑️ /deleteorder - Hapus Order**
**Cara Penggunaan:**
```
Admin: /deleteorder 56
Bot: "🗑️ Konfirmasi hapus Order ID 56?"
Bot: "Alamat: Pattimura - S alimudin"
Bot: "Ongkir: Rp 13.000"
Bot: "Ketik Y untuk hapus, N untuk batal"

Admin: Y
Bot: "✅ Order ID 56 berhasil dihapus"
Bot ke Grup: "🗑️ Order ID 56 dihapus"
```

**Fitur:**
- ✅ **Konfirmasi** - Y/N sebelum hapus
- ✅ **Validasi ID** - Pastikan order ada
- ✅ **Notifikasi grup** - Driver tahu order dihapus
- ✅ **Timeout** - 5 menit untuk konfirmasi

## 🔧 **Cara Kerja:**

### **Alur Tambah Order:**
1. **Admin kirim** `/Order`
2. **Bot set state** "WAITING_ADDRESS"
3. **Admin input** alamat
4. **Bot set state** "WAITING_DETAIL"
5. **Admin input** detail
6. **Bot set state** "WAITING_ONGKIR"
7. **Admin input** ongkir
8. **Bot validasi** dan simpan ke Google Sheets
9. **Bot konfirmasi** ke admin
10. **Bot kirim** order ke grup

### **Alur Hapus Order:**
1. **Admin kirim** `/deleteorder 56`
2. **Bot cari** order di Google Sheets
3. **Bot tampilkan** konfirmasi dengan detail
4. **Admin konfirmasi** Y/N
5. **Bot hapus** dari Google Sheets
6. **Bot notifikasi** admin dan grup

## ⏰ **Timeout System:**

### **Timeout 5 Menit:**
- **Setiap input** - 5 menit untuk merespon
- **Auto reset** - Jika tidak ada respon
- **Feedback** - Bot beritahu timeout

### **Contoh Timeout:**
```
Admin: /Order
Bot: "Masukkan alamat order:"
⏰ [5 menit tidak ada respon]
Bot: "⏰ Timeout! Command dibatalkan"
```

## 🔒 **Keamanan:**

### **Admin Only:**
- ✅ **Hanya admin** yang bisa pakai
- ✅ **Validasi nomor** - Cek di ADMIN_NUMBERS
- ✅ **Private message** - Tidak bisa dari grup

### **Validasi Data:**
- ✅ **Ongkir** - Harus angka positif
- ✅ **Order ID** - Harus ada di sistem
- ✅ **Format** - Sesuai struktur Google Sheets

## 📱 **Cara Akses:**

### **Via Private Message:**
1. **Buka WhatsApp**
2. **Chat bot** (nomor bot)
3. **Kirim perintah** (contoh: `/Order`)
4. **Ikuti instruksi** bot

### **Admin Numbers:**
```
6282272332855
6282252662511
```

## 🧪 **Testing:**

### **Test Tambah Order:**
```
1. Kirim /Order
2. Input alamat: "Test Address"
3. Input detail: "Test Detail"
4. Input ongkir: "15000"
5. Cek Google Sheets
6. Cek grup WhatsApp
```

### **Test Hapus Order:**
```
1. Kirim /deleteorder <ID>
2. Konfirmasi Y
3. Cek Google Sheets
4. Cek notifikasi grup
```

## 🚨 **Troubleshooting:**

### **Error "Order tidak ditemukan":**
- ✅ Cek ID order di Google Sheets
- ✅ Pastikan format ID benar
- ✅ Order mungkin sudah dihapus

### **Error "Gagal menyimpan order":**
- ✅ Cek koneksi internet
- ✅ Cek Google Sheets API
- ✅ Cek format data

### **Timeout terlalu cepat:**
- ✅ Pastikan respon dalam 5 menit
- ✅ Gunakan /cancel jika perlu batal
- ✅ Restart command jika perlu

## 📈 **Keuntungan:**

### **Untuk Admin:**
- ✅ **Dari HP saja** - Tidak perlu laptop
- ✅ **Cepat** - Untuk order mendesak
- ✅ **Mudah** - Step-by-step guidance
- ✅ **Aman** - Validasi otomatis

### **Untuk Sistem:**
- ✅ **Konsisten** - Format data seragam
- ✅ **Backup** - Data tersimpan di Google Sheets
- ✅ **Tracking** - Log semua aktivitas
- ✅ **Integrasi** - Langsung ke rolling system

## 🔄 **Restart Bot:**

Setelah update, restart bot untuk menerapkan fitur baru:
```bash
pm2 restart index
```

Atau gunakan admin command:
```
!restart
``` 