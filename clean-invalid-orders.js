const { google } = require('googleapis');
const SheetsManager = require('./sheetsManager');
const path = require('path');
const fs = require('fs');
const config = require('./config');

async function cleanInvalidOrders() {
    console.log('🧹 CLEAN: Membersihkan Order dengan Struktur Data Tidak Valid\n');
    
    try {
        // 1. Setup Google Sheets API
        console.log('1️⃣ Setup Google Sheets API...');
        const credentialsPath = path.join(__dirname, 'credentials.json');
        const credentials = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
        
        const auth = new google.auth.GoogleAuth({
            credentials,
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });
        
        const sheets = google.sheets({ version: 'v4', auth });
        
        // 2. Inisialisasi
        console.log('2️⃣ Inisialisasi...');
        const sheetsManager = new SheetsManager();
        sheetsManager.setSheetsInstance(sheets);
        
        console.log('✅ Berhasil diinisialisasi\n');
        
        // 3. Ambil semua data order
        console.log('3️⃣ Ambil Data Order...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        console.log(`   Total baris: ${orders.length}`);
        
        // 4. Analisis order yang tidak valid
        console.log('\n4️⃣ Analisis Order Tidak Valid...');
        const invalidOrders = [];
        const validOrders = [];
        
        for (let i = 0; i < orders.length; i++) {
            const orderRow = orders[i];
            const rowNumber = i + 2; // +2 karena header dan 0-indexed
            
            // Cek struktur data
            if (!orderRow || orderRow.length < 5) {
                if (orderRow && orderRow.length > 0 && orderRow[0]) {
                    invalidOrders.push({
                        row: rowNumber,
                        id: orderRow[0],
                        length: orderRow.length,
                        data: orderRow
                    });
                    console.log(`   ❌ Row ${rowNumber}: ID=${orderRow[0]}, Kolom=${orderRow.length} (seharusnya >=5)`);
                }
            } else {
                validOrders.push({
                    row: rowNumber,
                    data: orderRow
                });
            }
        }
        
        console.log(`\n   📊 Summary:`);
        console.log(`   ✅ Valid orders: ${validOrders.length}`);
        console.log(`   ❌ Invalid orders: ${invalidOrders.length}`);
        
        if (invalidOrders.length === 0) {
            console.log('\n✅ Tidak ada order yang perlu dibersihkan!');
            return;
        }
        
        // 5. Konfirmasi pembersihan
        console.log('\n5️⃣ Konfirmasi Pembersihan...');
        console.log(`   Order yang akan dihapus:`);
        invalidOrders.forEach(order => {
            console.log(`   - Row ${order.row}: ID=${order.id} (${order.length} kolom)`);
        });
        
        // 6. Hapus order yang tidak valid
        console.log('\n6️⃣ Menghapus Order Tidak Valid...');
        let deletedCount = 0;
        
        // Sort berdasarkan row number (descending) agar tidak mengganggu index
        const sortedInvalidOrders = invalidOrders.sort((a, b) => b.row - a.row);
        
        for (const order of sortedInvalidOrders) {
            try {
                console.log(`   🗑️ Menghapus row ${order.row} (ID: ${order.id})...`);
                await sheetsManager.deleteRow('Data Order Driver 1', order.row - 1); // -1 karena 0-indexed
                console.log(`   ✅ Berhasil hapus row ${order.row}`);
                deletedCount++;
                
                // Tunggu sebentar antara delete untuk menghindari rate limit
                await new Promise(resolve => setTimeout(resolve, 1000));
                
            } catch (error) {
                console.error(`   ❌ Gagal hapus row ${order.row}:`, error.message);
            }
        }
        
        // 7. Verifikasi hasil
        console.log('\n7️⃣ Verifikasi Hasil...');
        
        // Refresh cache
        sheetsManager.invalidateCache('orders');
        
        // Ambil data terbaru
        const updatedOrders = await sheetsManager.getOrders('Data Order Driver 1');
        console.log(`   Total baris setelah pembersihan: ${updatedOrders.length}`);
        
        // Cek lagi untuk memastikan tidak ada yang tidak valid
        const remainingInvalid = updatedOrders.filter(order => !order || order.length < 5);
        console.log(`   Order tidak valid yang tersisa: ${remainingInvalid.length}`);
        
        if (remainingInvalid.length === 0) {
            console.log('   ✅ Semua order tidak valid berhasil dibersihkan!');
        } else {
            console.log('   ⚠️ Masih ada order tidak valid yang tersisa');
        }
        
        console.log('\n✅ Pembersihan Order Tidak Valid selesai!');
        console.log(`📊 Total yang dihapus: ${deletedCount} order`);
        
    } catch (error) {
        console.error('❌ Error dalam pembersihan order tidak valid:', error);
    }
}

// Jalankan pembersihan
if (require.main === module) {
    cleanInvalidOrders().catch(console.error);
}

module.exports = { cleanInvalidOrders }; 