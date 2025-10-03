# 🕐 SISTEM TIMEOUT ORDER - PANDUAN LENGKAP

## 📋 **OVERVIEW**

Sistem timeout order adalah fitur otomatis yang akan mengirimkan reminder ke driver untuk order yang belum diselesaikan dalam waktu tertentu.

## 🗂️ **STRUKTUR DATABASE BARU**

### **Google Sheets Structure (Updated)**

| Kolom | Nama | Deskripsi | Contoh |
|-------|------|-----------|---------|
| A | Order ID | ID unik order | `123` |
| B | Alamat Inisial | Alamat singkat | `Jl. Sudirman No. 123` |
| C | Alamat Lengkap | Alamat detail | `Jl. Sudirman No. 123, Jakarta Pusat` |
| D | Ongkir | Biaya pengiriman | `15000` |
| E | Status | Status order | `Menunggu`, `Diklaim`, `Selesai` |
| F | Nama Driver | Nama driver yang mengklaim | `John Doe` |
| G | ID Driver | ID driver | `#007` |
| H | **Waktu Klaim** | Timestamp saat order diklaim | `22/06/2025 09:30:00` |
| I | **Status Reminder** | Status reminder yang sudah dikirim | `none`, `30min`, `60min`, `120min` |
| J | Note | Catatan tambahan | `Order dibatalkan karena alamat tidak ditemukan` |

## ⏰ **KONFIGURASI TIMEOUT**

### **Interval Reminder**
- **30 menit**: Reminder pertama
- **60 menit**: Peringatan kedua  
- **120 menit**: Final warning + auto complete

### **Scheduler**
- **Check Interval**: Setiap 5 menit
- **Auto Complete**: Setelah 120 menit
- **Timezone**: Asia/Makassar (WITA)

## 📱 **PESAN REMINDER**

### **Reminder 30 Menit**
```
⚠️ REMINDER ORDER ⚠️

Order #123 sudah 30 menit sejak diklaim.
Alamat: Jl. Sudirman No. 123

Segera selesaikan order ini!
```

### **Reminder 60 Menit**
```
🚨 PERINGATAN KEDUA 🚨

Order #123 sudah 1 jam sejak diklaim.
Alamat: Jl. Sudirman No. 123

Ini adalah peringatan kedua!
```

### **Reminder 120 Menit**
```
⏰ FINAL WARNING ⏰

Order #123 sudah 2 jam sejak diklaim.
Alamat: Jl. Sudirman No. 123

Order akan diselesaikan otomatis dalam 5 menit!
```

## 🔄 **ALUR SISTEM**

### **1. Saat Order Diklaim**
```javascript
// 1. Update status ke "Diklaim"
// 2. Simpan timestamp waktu klaim (kolom H)
// 3. Reset status reminder ke "none" (kolom I)
```

### **2. Scheduler Check (Setiap 5 Menit)**
```javascript
// 1. Ambil semua order dengan status "Diklaim"
// 2. Hitung durasi sejak klaim
// 3. Kirim reminder sesuai durasi
// 4. Update status reminder
```

### **3. Auto Complete (120 Menit)**
```javascript
// 1. Cek order yang sudah 120 menit
// 2. Auto selesai order
// 3. Potong saldo driver
// 4. Notifikasi ke admin dan driver
```

## 🛠️ **IMPLEMENTASI**

### **Phase 1: Setup Database ✅**
- ✅ Tambah konfigurasi timeout di `config.js`
- ✅ Update `sheetsManager.js` untuk kolom baru
- ✅ Buat script migrasi `migrate-timeout-columns.js`
- ✅ Update fungsi existing untuk support kolom baru

### **Phase 2: Core Functions ✅**
- ✅ Buat fungsi tracking waktu di `orderProcessor.js`
- ✅ Buat fungsi reminder ke driver
- ✅ Buat fungsi auto complete order
- ✅ Buat command admin `/timeout` untuk manual check
- ✅ Buat script test `test-timeout-system.js`

### **Phase 3: Scheduler ✅**
- ✅ Setup interval checker setiap 5 menit di `index.js`
- ✅ Integrasi dengan sistem existing
- ✅ Auto start saat bot terhubung
- ✅ Notifikasi hasil ke grup admin
- ✅ Cleanup process saat shutdown
- ✅ Buat script test `test-timeout-scheduler.js`

### **Phase 4: Monitoring & Optimization ✅**
- ✅ Tambah detailed logging untuk performance tracking
- ✅ Tambah performance metrics (durasi, throughput)
- ✅ Tambah command admin `/timeoutstats` untuk monitoring
- ✅ Tambah optimization suggestions
- ✅ Tambah breakdown analysis berdasarkan reminder type
- ✅ Buat script test `test-timeout-monitoring.js`

## 📊 **STATUS REMINDER**

| Status | Deskripsi |
|--------|-----------|
| `none` | Belum ada reminder dikirim |
| `30min` | Reminder 30 menit sudah dikirim |
| `60min` | Reminder 60 menit sudah dikirim |
| `120min` | Reminder 120 menit sudah dikirim |
| `completed` | Order sudah selesai |

## 🚀 **CARA MENJALANKAN MIGRASI**

### **1. Backup Data**
```bash
# Backup Google Sheets Anda sebelum migrasi
```

### **2. Jalankan Script Migrasi**
```bash
node migrate-timeout-columns.js
```

### **3. Verifikasi Hasil**
- Cek Google Sheets apakah kolom baru sudah ditambahkan
- Pastikan data existing tidak hilang
- Test fungsi existing masih berjalan

## 🧪 **TESTING**

### **Test Core Functions**
```bash
node test-timeout-system.js
```

### **Test Scheduler**
```bash
node test-timeout-scheduler.js
```

### **Test Monitoring**
```bash
node test-timeout-monitoring.js
```

### **Manual Test**
```bash
# Command admin untuk test manual
/timeout
/timeoutstats
```

## ⏰ **SCHEDULER FEATURES**

### **Auto Start**
```javascript
// Otomatis start saat bot terhubung
setupTimeoutScheduler();
```

### **Interval Check**
```javascript
// Setiap 5 menit
timeoutCheckInterval = setInterval(async () => {
    await runTimeoutCheck();
}, TIMEOUT_CONFIG.CHECK_INTERVAL);
```

### **Notifikasi Admin**
```javascript
// Format notifikasi ke grup admin
🕒 *TIMEOUT CHECK OTOMATIS* 🕒

⏰ *Waktu:* 15:30:45
⚠️ *Reminder Dikirim:* 5
🔄 *Auto Complete:* 2
❌ *Error:* 0
```

### **Error Handling**
```javascript
// Notifikasi error jika terjadi masalah
❌ *ERROR TIMEOUT CHECK*

Terjadi kesalahan saat menjalankan pengecekan timeout otomatis:
_[error message]_

Silakan jalankan /timeout secara manual.
```

## ⚠️ **PERHATIAN**

### **Sebelum Migrasi**
- ✅ Backup Google Sheets
- ✅ Pastikan tidak ada order yang sedang diproses
- ✅ Test di environment development dulu

### **Setelah Migrasi**
- ✅ Verifikasi struktur kolom
- ✅ Test fungsi existing
- ✅ Monitor error log

### **Scheduler**
- ✅ Pastikan bot selalu online untuk scheduler berjalan
- ✅ Monitor log untuk memastikan scheduler aktif
- ✅ Cek notifikasi admin untuk konfirmasi

## 🔧 **TROUBLESHOOTING**

### **Error: "Sheet tidak ditemukan"**
- Pastikan nama sheet sesuai: `Data Order Driver 1`, `Data Order Driver 2`
- Cek permission Google Sheets API

### **Error: "Kolom sudah ada"**
- Script akan skip jika kolom sudah ada
- Tidak akan merusak data existing

### **Data Hilang**
- Restore dari backup
- Jalankan migrasi ulang dengan hati-hati

### **Scheduler Tidak Jalan**
- Cek log startup: `[TIMEOUT SCHEDULER] ⏰ Timeout check dijadwalkan setiap 5 menit`
- Pastikan bot terhubung ke WhatsApp
- Restart bot jika perlu

### **Reminder Tidak Terkirim**
- Cek koneksi WhatsApp
- Cek format driver ID di Google Sheets
- Cek log error di console

## 📞 **SUPPORT**

Jika ada masalah dengan migrasi atau implementasi:
1. Cek log error di console
2. Verifikasi konfigurasi Google Sheets
3. Pastikan credentials.json valid
4. Hubungi developer untuk bantuan

---

**Status: Phase 1-3 Complete ✅**
**Next: Phase 4 - Monitoring & Optimization**

## 📊 **MONITORING FEATURES**

### **Performance Metrics**
```javascript
// Log performance setiap proses timeout
[TIMEOUT PROCESSOR] ⏱️ Durasi proses: 2500ms (2.5s)
[TIMEOUT PROCESSOR] 📈 Performance: 17 order/detik
```

### **Detailed Logging**
```javascript
[TIMEOUT PROCESSOR] 🔄 Proses 1/44: Order 1 (120min)
[TIMEOUT PROCESSOR] 🔄 Auto complete order 1 dari driver 719
[TIMEOUT PROCESSOR] ✅ Auto complete berhasil: Order 1
```

### **Statistics Collection**
```javascript
// Command admin: /timeoutstats
🕒 *TIMEOUT STATS* 🕒

⏰ *Waktu:* 22/6/2025, 15:30:45
⚠️ *Reminder Dikirim:* 15
🔄 *Auto Complete:* 8
❌ *Error:* 0
⏱️ *Rata-rata Waktu:* 2.8 detik
🏃 *Tercepat:* 2.1 detik
🐌 *Terlama:* 4.2 detik
```

### **Optimization Suggestions**
- ⚠️ Ada error dalam proses timeout - perlu investigasi
- 🐌 Waktu proses lambat - pertimbangkan optimasi
- 📈 Volume order tinggi - monitor performa
- 🔄 Banyak auto complete - cek efektivitas reminder