const SheetsManager = require('./sheetsManager');

async function fixInvalidOrders() {
    console.log('🔧 Fix Invalid Orders...\n');
    
    try {
        // Inisialisasi
        const sheetsManager = new SheetsManager();
        
        // Mock sheets instance untuk test
        const mockSheets = {
            spreadsheets: {
                values: {
                    get: async () => ({ data: { values: [] } }),
                    update: async () => ({}),
                    append: async () => ({})
                }
            }
        };
        
        sheetsManager.setSheetsInstance(mockSheets);
        
        console.log('✅ SheetsManager berhasil diinisialisasi');
        
        // Analisis masalah data tidak valid
        console.log('\n📋 Analisis Masalah Data Order:');
        console.log('❌ Order tidak valid - Struktur data tidak lengkap (kurang dari 5 kolom): ID=158-173');
        
        console.log('\n🔍 Kemungkinan Penyebab:');
        console.log('1. Baris kosong di Google Sheets');
        console.log('2. Data terpotong saat import/export');
        console.log('3. Format data tidak sesuai standar');
        console.log('4. Kolom yang hilang atau tidak lengkap');
        
        // Struktur data order yang benar
        console.log('\n📊 Struktur Data Order yang Benar:');
        console.log('Kolom A: ID Order');
        console.log('Kolom B: Nama Pengirim');
        console.log('Kolom C: Alamat');
        console.log('Kolom D: Ongkir');
        console.log('Kolom E: Status');
        console.log('Kolom F: Nama Driver');
        console.log('Kolom G: ID Driver');
        console.log('Kolom H: Waktu Klaim');
        console.log('Kolom I: Status Reminder');
        console.log('Kolom J: Catatan');
        
        // Solusi untuk memperbaiki
        console.log('\n🔧 Solusi yang Disarankan:');
        console.log('1. Cek Google Sheets untuk baris 158-173');
        console.log('2. Hapus baris kosong atau tidak lengkap');
        console.log('3. Pastikan setiap baris memiliki minimal 5 kolom');
        console.log('4. Validasi format data sebelum import');
        
        // Script untuk validasi data
        console.log('\n📝 Script Validasi Data:');
        console.log(`
// Fungsi untuk validasi data order
function validateOrderData(orderData) {
    if (!orderData || orderData.length < 5) {
        return {
            valid: false,
            reason: 'Data tidak lengkap (kurang dari 5 kolom)'
        };
    }
    
    const [id, nama, alamat, ongkir, status] = orderData;
    
    if (!id || !nama || !alamat || !ongkir || !status) {
        return {
            valid: false,
            reason: 'Data kosong atau tidak valid'
        };
    }
    
    return {
        valid: true,
        reason: 'Data valid'
    };
}

// Fungsi untuk membersihkan data
function cleanOrderData(orderData) {
    return orderData.map(cell => {
        if (cell === null || cell === undefined || cell === '') {
            return '';
        }
        return String(cell).trim();
    });
}
        `);
        
        // Rekomendasi perbaikan
        console.log('\n🎯 Rekomendasi Perbaikan:');
        console.log('1. Jalankan script validasi data secara berkala');
        console.log('2. Implementasi filter data sebelum proses');
        console.log('3. Tambahkan logging untuk data tidak valid');
        console.log('4. Buat backup data sebelum perbaikan');
        
        // Contoh implementasi filter
        console.log('\n💡 Contoh Implementasi Filter:');
        console.log(`
// Di orderManager.js atau sheetsManager.js
async getValidOrders(sheetName) {
    const allOrders = await this.getOrders(sheetName);
    
    return allOrders.filter(order => {
        const validation = validateOrderData(order);
        if (!validation.valid) {
            console.log(\`❌ Order tidak valid - \${validation.reason}: ID=\${order[0]}\`);
            return false;
        }
        return true;
    });
}
        `);
        
        console.log('\n✅ Rekomendasi Selesai!');
        console.log('📞 Langkah selanjutnya:');
        console.log('1. Cek Google Sheets untuk baris 158-173');
        console.log('2. Hapus atau perbaiki data yang tidak valid');
        console.log('3. Implementasi validasi data di kode');
        console.log('4. Test ulang sistem order');
        
    } catch (error) {
        console.error('❌ Error dalam fix invalid orders:', error);
    }
}

// Jalankan fix
fixInvalidOrders(); 