# 🚨 BUG SALDO DRIVER - ANALISIS & PERBAIKAN

## 📋 **MASALAH YANG DITEMUKAN**

### **1. Saldo Tidak Terpotong**
Dari log WhatsApp yang diberikan:
```
Order 1: Ongkir Rp18.000 → Potongan Rp2.700 → Saldo tetap Rp28.110 ❌
Order 7: Ongkir Rp15.000 → Potongan Rp2.250 → Saldo tetap Rp28.110 ❌  
Order 8: Ongkir Rp10.000 → Potongan Rp1.500 → Saldo tetap Rp28.110 ❌
```

**Total potongan yang seharusnya:** Rp6.450
**Saldo seharusnya:** Rp28.110 - Rp6.450 = **Rp21.660**

### **2. Duplikasi Pesan**
Order 8 muncul **2 kali** dengan pesan yang sama, menunjukkan ada masalah dalam proses konfirmasi.

## 🔍 **ANALISIS PENYEBAB**

### **Bug Utama: Mapping Data Driver Salah**

Dalam fungsi `getDriverByWaNumber()` di `sheetsManager.js`, ada **konflik mapping**:

```javascript
// SEBELUM PERBAIKAN (SALAH)
return {
    id: driverRow[0],                     // A: ID Driver ✅
    nama: driverRow[1],                   // B: Nama ✅
    wa: driverRow[3],                     // D: WA ✅
    tglDaftar: driverRow[2],              // C: Tgl Daftar ❌ SALAH
    saldo: parseFloat(driverRow[4]),      // E: Saldo ✅
    // ...
    status: driverRow[2],                 // C: Status ❌ DUPLIKASI
    // ...
};
```

**Masalah:**
- Kolom C (index 2) dipetakan sebagai `tglDaftar` dan `status` sekaligus
- Ini menyebabkan validasi status driver gagal
- Akibatnya, potongan saldo tidak dilakukan

### **Bug Kedua: Pencarian Driver untuk Update Saldo**

Dalam fungsi `confirmOrderCompleted()` di `orderProcessor.js`:

```javascript
// SEBELUM PERBAIKAN (SALAH)
const driverRowIndex = drivers.findIndex(d => d[2] === driverId);
```

**Masalah:**
- Mencari berdasarkan kolom C (index 2) yang seharusnya status
- Seharusnya mencari berdasarkan kolom D (index 3) yang berisi nomor WA

## ✅ **PERBAIKAN YANG DILAKUKAN**

### **1. Perbaikan Mapping di `sheetsManager.js`**

```javascript
// SETELAH PERBAIKAN (BENAR)
return {
    id: driverRow[0] || 'N/A',                     // A: ID Driver
    nama: driverRow[1] || 'N/A',                    // B: Nama
    status: driverRow[2] || 'Aktif',                // C: Status ✅ PERBAIKAN
    wa: driverRow[3] || 'N/A',                      // D: WA
    saldo: parseFloat(String(driverRow[4] || '0').replace(/[^0-9,-]+/g,"").replace(",", ".")), // E: Saldo
    // ...
};
```

### **2. Perbaikan Pencarian Driver di `orderProcessor.js`**

```javascript
// SETELAH PERBAIKAN (BENAR)
const driverRowIndex = drivers.findIndex(d => d[3] === driverId); // ✅ Kolom D (index 3)
```

### **3. Penambahan Logging untuk Debug**

```javascript
if (driverRowIndex !== -1) {
    await sheetsManager.updateDriverBalance(driverRowIndex + 2, newSaldo);
    await this.logSaldoTransaction(driverData.id, 'ORDER_FEE', -potonganAmount, currentSaldo, newSaldo, id, ongkirAmount);
    console.log(`[CONFIRM ORDER] 💰 Saldo driver ${driverData.id} dipotong Rp${potonganAmount.toLocaleString('id-ID')} untuk order ${orderId}`);
} else {
    console.log(`[CONFIRM ORDER] ⚠️ Driver row tidak ditemukan untuk update saldo`);
}
```

## 🧪 **TEST VERIFIKASI**

File test: `test-saldo-notification.js`

**Fitur test:**
1. ✅ Validasi data driver sebelum test
2. ✅ Cek order yang bisa di-test
3. ✅ Simulasi konfirmasi order selesai
4. ✅ Verifikasi saldo terpotong dengan benar
5. ✅ Cek history saldo tercatat
6. ✅ Verifikasi mapping data

**Cara menjalankan:**
```bash
node test-saldo-notification.js
```

## 📊 **STRUKTUR DATA GOOGLE SHEETS**

### **Sheet "Data Driver"**
| Kolom | Index | Field | Keterangan |
|-------|-------|-------|------------|
| A | 0 | ID Driver | #610, #611, dll |
| B | 1 | Nama | Fery Putra H |
| C | 2 | Status | Aktif/Nonaktif |
| D | 3 | WA | 6281234567890 |
| E | 4 | Saldo | 28110 |
| F | 5 | Last Update | Timestamp |
| G | 6 | Order Bulan Ini | Jumlah order |
| H | 7 | Komisi Bulan Ini | Total komisi |
| I | 8 | Rating | Rating driver |
| J | 9 | Status Pelanggaran | Aman/Tidak |
| L | 11 | Total Order | Total semua waktu |
| M | 12 | Total Pendapatan | Total pendapatan |

### **Sheet "History_Saldo"**
| Kolom | Field | Keterangan |
|-------|-------|------------|
| A | Timestamp | Waktu transaksi |
| B | Driver ID | #610 |
| C | Type | ORDER_FEE |
| D | Amount | -2700 (negatif) |
| E | Old Balance | 28110 |
| F | New Balance | 25410 |
| G | Order ID | 1 |
| H | Ongkir Order | 18000 |

## 🎯 **HASIL YANG DIHARAPKAN**

Setelah perbaikan, saat driver mengirim `/selesai <ID ORDER>`:

1. ✅ **Validasi driver** berhasil
2. ✅ **Status order** berubah menjadi "Selesai"
3. ✅ **Saldo driver** terpotong 15% dari ongkir
4. ✅ **History saldo** tercatat dengan lengkap
5. ✅ **Pesan konfirmasi** menampilkan saldo baru yang benar

**Contoh hasil yang benar:**
```
✅ Order 1 berhasil diselesaikan oleh #610 Fery Putra H

💰 INFORMASI SALDO
💸 Ongkir Order: Rp18.000
💳 Potongan (15%): Rp2.700
💵 Saldo Baru: Rp25.410  ← SALDO BERKURANG!

✅ Order selesai dan saldo telah diperbarui!
```

## 🔧 **LANGKAH SELANJUTNYA**

1. **Deploy perbaikan** ke server produksi
2. **Test dengan data real** menggunakan `test-saldo-notification.js`
3. **Monitor log** untuk memastikan tidak ada error
4. **Verifikasi history saldo** di Google Sheets
5. **Test dengan driver lain** untuk memastikan konsistensi

## 📝 **CATATAN PENTING**

- **Backup data** sebelum deploy perbaikan
- **Test di environment staging** terlebih dahulu
- **Monitor performa** setelah perbaikan
- **Dokumentasikan** perubahan untuk tim development 