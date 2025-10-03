/**
 * Test Script untuk Notifikasi Saldo
 * 
 * Script ini akan menguji apakah notifikasi saldo sudah berfungsi dengan benar
 * saat driver konfirmasi order selesai
 */

const { google } = require('googleapis');
const config = require('./config');
const path = require('path');
const { OrderProcessor } = require('./orderProcessor');
const { SheetsManager } = require('./sheetsManager');

async function initializeGoogleSheets() {
    try {
        const auth = new google.auth.GoogleAuth({
            keyFile: path.join(__dirname, 'credentials.json'),
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });

        const sheets = google.sheets({ version: 'v4', auth });
        
        const sheetsManager = new SheetsManager();
        sheetsManager.setSheetsInstance(sheets);
        const orderProcessor = new OrderProcessor();
        orderProcessor.initialize(sheetsManager);
        
        console.log('✅ Google Sheets berhasil diinisialisasi');
        return sheets;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        throw error;
    }
}

async function testSaldoNotification() {
    console.log('🧪 TEST: Verifikasi Perbaikan Bug Saldo Driver\n');
    
    try {
        // Inisialisasi Google Sheets API
        const sheetsManager = new SheetsManager();
        await sheetsManager.initialize();
        
        const orderProcessor = new OrderProcessor();
        orderProcessor.initialize(sheetsManager);
        
        // Test data - gunakan driver yang ada di data real
        const testDriverWa = '6281234567890'; // Ganti dengan nomor WA driver yang valid dari data
        
        console.log(`📋 Test Data:`);
        console.log(`   Driver WA: ${testDriverWa}`);
        console.log('');
        
        // 1. Cek data driver sebelum test
        console.log('1️⃣ Cek data driver sebelum test...');
        const driverBefore = await sheetsManager.getDriverByWaNumber(testDriverWa);
        if (!driverBefore) {
            console.log('❌ Driver tidak ditemukan, test dibatalkan');
            console.log('💡 Tips: Ganti testDriverWa dengan nomor WA driver yang valid dari sheet Data Driver');
            return;
        }
        
        console.log(`   ✅ Driver ditemukan:`);
        console.log(`      ID: ${driverBefore.id}`);
        console.log(`      Nama: ${driverBefore.nama}`);
        console.log(`      Status: ${driverBefore.status}`);
        console.log(`      WA: ${driverBefore.wa}`);
        console.log(`      Saldo: Rp${driverBefore.saldo.toLocaleString('id-ID')}`);
        console.log('');
        
        // 2. Cek order yang bisa di-test
        console.log('2️⃣ Cek order yang bisa di-test...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        const claimedOrders = orders.filter(o => o[4] === 'Diklaim' && o[6] === driverBefore.id.replace(/^#/, ''));
        
        console.log(`   Total order: ${orders.length}`);
        console.log(`   Order diklaim oleh driver ini: ${claimedOrders.length}`);
        
        if (claimedOrders.length === 0) {
            console.log('   ❌ Tidak ada order yang diklaim oleh driver ini');
            console.log('   💡 Tips: Driver harus mengklaim order terlebih dahulu sebelum bisa test /selesai');
            return;
        }
        
        const testOrder = claimedOrders[0];
        const testOrderId = testOrder[0];
        const testOngkir = parseInt(testOrder[3] || 0);
        const expectedPotongan = Math.round(testOngkir * 0.15);
        
        console.log(`   📦 Order untuk test: ID ${testOrderId}, Ongkir Rp${testOngkir.toLocaleString('id-ID')}`);
        console.log(`   💰 Potongan yang diharapkan: Rp${expectedPotongan.toLocaleString('id-ID')}`);
        console.log('');
        
        // 3. Simulasi konfirmasi order selesai
        console.log('3️⃣ Simulasi konfirmasi order selesai...');
        try {
            const result = await orderProcessor.confirmOrderCompleted(testOrderId, testDriverWa);
            console.log('✅ Konfirmasi berhasil:');
            console.log(`   Pesan: ${result.message}`);
            console.log(`   Ongkir dipotong: Rp${result.ongkirDipotong.toLocaleString('id-ID')}`);
            console.log(`   Saldo baru: Rp${result.saldoBaru.toLocaleString('id-ID')}`);
            console.log(`   Ongkir total: Rp${result.ongkirTotal.toLocaleString('id-ID')}`);
        } catch (error) {
            console.log('❌ Konfirmasi gagal:', error.message);
            console.log('   (Ini normal jika order sudah selesai atau ada masalah validasi)');
        }
        console.log('');
        
        // 4. Cek saldo driver setelah konfirmasi
        console.log('4️⃣ Cek saldo driver setelah konfirmasi...');
        const driverAfter = await sheetsManager.getDriverByWaNumber(testDriverWa);
        console.log(`   Saldo setelah: Rp${driverAfter.saldo.toLocaleString('id-ID')}`);
        
        const saldoDifference = driverBefore.saldo - driverAfter.saldo;
        console.log(`   Selisih saldo: Rp${saldoDifference.toLocaleString('id-ID')}`);
        
        if (saldoDifference === expectedPotongan) {
            console.log('   ✅ Saldo terpotong dengan benar!');
        } else if (saldoDifference === 0) {
            console.log('   ❌ Saldo tidak terpotong - BUG TERDETEKSI!');
        } else {
            console.log('   ⚠️ Saldo terpotong tapi jumlah tidak sesuai');
        }
        console.log('');
        
        // 5. Cek history saldo
        console.log('5️⃣ Cek history saldo...');
        try {
            const history = await sheetsManager.getSaldoHistory();
            const recentTransactions = history
                .filter(h => h[1] === driverBefore.id && h[2] === 'ORDER_FEE')
                .slice(-3); // Ambil 3 transaksi terakhir
                
            if (recentTransactions.length > 0) {
                console.log('   Transaksi ORDER_FEE terakhir:');
                recentTransactions.forEach((tx, index) => {
                    const [timestamp, driverId, type, amount, oldBalance, newBalance, orderId, ongkir] = tx;
                    console.log(`   ${index + 1}. ${timestamp} - ${driverId}`);
                    console.log(`      Tipe: ${type}, Jumlah: Rp${amount.toLocaleString('id-ID')}`);
                    console.log(`      Saldo lama: Rp${oldBalance.toLocaleString('id-ID')}`);
                    console.log(`      Saldo baru: Rp${newBalance.toLocaleString('id-ID')}`);
                    console.log(`      Order ID: ${orderId}, Ongkir: Rp${ongkir.toLocaleString('id-ID')}`);
                    console.log('');
                });
            } else {
                console.log('   Tidak ada transaksi ORDER_FEE ditemukan');
            }
        } catch (error) {
            console.log('   ❌ Error mengambil history saldo:', error.message);
        }
        
        // 6. Verifikasi mapping data
        console.log('6️⃣ Verifikasi mapping data driver...');
        const drivers = await sheetsManager.getDrivers();
        const driverRow = drivers.find(d => d[3] === testDriverWa);
        
        if (driverRow) {
            console.log('   ✅ Driver ditemukan di sheet:');
            console.log(`      ID: ${driverRow[0]} (kolom A)`);
            console.log(`      Nama: ${driverRow[1]} (kolom B)`);
            console.log(`      Status: ${driverRow[2]} (kolom C)`);
            console.log(`      WA: ${driverRow[3]} (kolom D)`);
            console.log(`      Saldo: ${driverRow[4]} (kolom E)`);
        } else {
            console.log('   ❌ Driver tidak ditemukan di sheet');
        }
        
        console.log('\n✅ Test selesai!');
        console.log('\n📋 Kesimpulan:');
        if (saldoDifference === expectedPotongan) {
            console.log('✅ Bug saldo sudah diperbaiki - saldo terpotong dengan benar');
        } else {
            console.log('❌ Masih ada masalah dengan potongan saldo');
        }
        
    } catch (error) {
        console.error('❌ Error dalam test:', error);
    }
}

// Jalankan test
testSaldoNotification(); 