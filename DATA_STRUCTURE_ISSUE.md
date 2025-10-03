# Masalah Struktur Data Google Sheets

## 🔍 **Hasil Test yang Menunjukkan Masalah:**

### **Data Driver yang Ditemukan:**
```
First driver data: { 
  id: '#001', 
  nama: 'M Ali', 
  wa: 'Aktif',        // ❌ Seharusnya nomor WA
  status: '01/01/2019' // ❌ Seharusnya status (Aktif/Nonaktif)
}
```

### **Data Driver yang Benar (Expected):**
```
Expected driver data: { 
  id: '#001', 
  nama: 'M Ali', 
  wa: '6282157757278', // ✅ Nomor WA
  status: 'Aktif'      // ✅ Status driver
}
```

## 📊 **Analisis Masalah:**

### **1. Struktur Kolom Driver Tidak Sesuai**
**Masalah:** Kolom di Google Sheets tidak sesuai dengan mapping di kode

**Mapping Saat Ini:**
- A (0): ID Driver ✅
- B (1): Nama ✅  
- C (2): WA ❌ (berisi "Aktif")
- D (3): Tgl Daftar ❌ (berisi nomor WA)
- E (4): Saldo ✅
- F (5): Last Update ✅
- G (6): Order Bulan Ini ✅
- H (7): Komisi Bulan Ini ✅
- I (8): Rating ✅
- J (9): Status Pelanggaran ✅
- K (10): Status ❌ (berisi tanggal)

### **2. Order Data Tidak Lengkap**
```
❌ Order tidak valid - Struktur data tidak lengkap (kurang dari 5 kolom): ID=23-31
```

## 🛠️ **Solusi yang Diperlukan:**

### **Opsi 1: Perbaiki Mapping di Kode (Recommended)**
Sesuaikan mapping di `sheetsManager.js` dengan struktur data yang sebenarnya:

```javascript
// Mapping yang benar berdasarkan data real
return {
    id: driverRow[0] || 'N/A',                     // A: ID Driver
    nama: driverRow[1] || 'N/A',                    // B: Nama
    wa: driverRow[3] || 'N/A',                      // D: WA (pindah ke kolom D)
    tglDaftar: driverRow[2] || 'N/A',               // C: Tgl Daftar (pindah ke kolom C)
    saldo: parseFloat(String(driverRow[4] || '0').replace(/[^0-9,-]+/g,"").replace(",", ".")),
    lastUpdate: driverRow[5] || 'N/A',              // F: Last Update Saldo
    orderBulanIni: parseInt(driverRow[6] || '0', 10),  // G: Total Order Bulan Ini
    komisiBulanIni: parseFloat(String(driverRow[7] || '0').replace(/[^0-9,-]+/g,"").replace(",", ".")),
    rating: driverRow[8] || 'N/A',                  // I: Rating
    statusPelanggaran: driverRow[9] || 'Aman',      // J: Status Pelanggaran
    status: driverRow[2] || 'Aktif',                // C: Status (pindah ke kolom C)
    totalOrder: parseInt(driverRow[11] || '0', 10),   // L: Jumlah Order Total
    totalPendapatanBulanIni: parseFloat(String(driverRow[12] || '0').replace(/[^0-9,-]+/g,"").replace(",", "."))
};
```

### **Opsi 2: Perbaiki Data di Google Sheets**
- Pindahkan nomor WA ke kolom C
- Pindahkan status ke kolom K
- Pastikan semua order memiliki minimal 5 kolom

## 🧪 **Test untuk Memverifikasi Perbaikan:**

### **Test 1: Validasi Struktur Data**
```javascript
// Test dengan data real
const driverData = await sheetsManager.getDriverByWaNumber('6282157757278');
console.log('Driver data:', driverData);

// Expected output:
// {
//   id: '#001',
//   nama: 'M Ali', 
//   wa: '6282157757278',
//   status: 'Aktif'
// }
```

### **Test 2: Validasi Order Data**
```javascript
const orders = await sheetsManager.getOrders('Data Order Driver 1');
console.log('Valid orders:', orders.filter(o => o.length >= 5).length);
```

## 📋 **Langkah Perbaikan:**

### **Langkah 1: Analisis Data Real**
1. Cek struktur kolom di Google Sheets
2. Identifikasi mapping yang benar
3. Update kode sesuai struktur real

### **Langkah 2: Update Mapping**
1. Perbaiki `getDriverByWaNumber()` di `sheetsManager.js`
2. Perbaiki fungsi lain yang menggunakan mapping driver
3. Test dengan data real

### **Langkah 3: Validasi Order Data**
1. Cek mengapa order ID 23-31 tidak lengkap
2. Perbaiki data di Google Sheets atau handling di kode
3. Test dengan order data

## 🎯 **Prioritas:**

1. **High Priority:** Perbaiki mapping driver untuk validasi
2. **Medium Priority:** Perbaiki order data validation
3. **Low Priority:** Optimasi struktur data di Google Sheets

## 📝 **Catatan:**

- Masalah ini tidak mempengaruhi fungsi timeout handling yang sudah diperbaiki
- Validasi driver masih berfungsi, hanya perlu mapping yang benar
- Order data validation perlu diperbaiki untuk menghindari error 