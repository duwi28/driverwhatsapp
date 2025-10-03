const { google } = require('googleapis');
const SheetsManager = require('./sheetsManager');
const OrderProcessor = require('./orderProcessor');
const config = require('./config');
const path = require('path');
const fs = require('fs');

async function debugSaldoNotCut() {
    console.log('🔍 DEBUG: Saldo Driver Tidak Terpotong Setelah Menyelesaikan Order\n');
    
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
        
        // 2. Inisialisasi SheetsManager
        console.log('2️⃣ Inisialisasi SheetsManager...');
        const sheetsManager = new SheetsManager();
        sheetsManager.setSheetsInstance(sheets);
        
        const orderProcessor = new OrderProcessor();
        await orderProcessor.initialize(sheets);
        
        console.log('✅ SheetsManager dan OrderProcessor berhasil diinisialisasi\n');
        
        // 1. Cek data driver yang baru-baru ini menyelesaikan order
        console.log('1️⃣ Cek Data Driver Terbaru...');
        const drivers = await sheetsManager.getDrivers();
        console.log(`   Total driver: ${drivers.length}`);
        
        // Cari driver dengan saldo tinggi (kemungkinan belum terpotong)
        const driversWithHighBalance = drivers
            .filter(d => {
                const saldo = parseFloat(String(d[4] || '0').replace(/[^\d.-]/g, '')) || 0;
                return saldo > 10000; // Saldo di atas 10k
            })
            .slice(0, 5); // Ambil 5 driver pertama
        
        console.log(`   Driver dengan saldo tinggi (>10k): ${driversWithHighBalance.length}`);
        
        if (driversWithHighBalance.length === 0) {
            console.log('   ⚠️ Tidak ada driver dengan saldo tinggi');
            return;
        }
        
        // 2. Cek order yang baru selesai
        console.log('\n2️⃣ Cek Order yang Baru Selesai...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        const completedOrders = orders.filter(o => o[4] === 'Selesai' || o[4] === 'Selesai (Auto)');
        
        console.log(`   Total order: ${orders.length}`);
        console.log(`   Order selesai: ${completedOrders.length}`);
        
        // Ambil 5 order terakhir yang selesai
        const recentCompletedOrders = completedOrders.slice(-5);
        console.log(`   Order selesai terakhir (5): ${recentCompletedOrders.length}`);
        
        // 3. Cek History_Saldo untuk transaksi terbaru
        console.log('\n3️⃣ Cek History_Saldo Terbaru...');
        const saldoHistory = await sheetsManager.getSaldoHistory();
        console.log(`   Total transaksi: ${saldoHistory.length}`);
        
        // Cek transaksi ORDER_FEE terbaru
        const recentOrderFeeTransactions = saldoHistory
            .filter(h => h[2] === 'ORDER_FEE' || h[2] === 'ORDER_FEE_AUTO')
            .slice(-10); // Ambil 10 transaksi terakhir
        
        console.log(`   Transaksi ORDER_FEE terakhir (10): ${recentOrderFeeTransactions.length}`);
        
        if (recentOrderFeeTransactions.length > 0) {
            console.log('\n   📋 Transaksi ORDER_FEE Terbaru:');
            recentOrderFeeTransactions.forEach((tx, index) => {
                const [timestamp, driverId, type, amount, oldBalance, newBalance, orderId, ongkir] = tx;
                console.log(`   ${index + 1}. ${timestamp}`);
                console.log(`      Driver: ${driverId}`);
                console.log(`      Tipe: ${type}`);
                console.log(`      Jumlah: Rp${parseInt(amount || 0).toLocaleString('id-ID')}`);
                console.log(`      Saldo: Rp${parseInt(oldBalance || 0).toLocaleString('id-ID')} → Rp${parseInt(newBalance || 0).toLocaleString('id-ID')}`);
                console.log(`      Order: ${orderId}, Ongkir: Rp${parseInt(ongkir || 0).toLocaleString('id-ID')}`);
                console.log('');
            });
        }
        
        // 4. Analisis masalah potensial
        console.log('4️⃣ Analisis Masalah Potensial...');
        
        // Cek apakah ada order selesai tanpa transaksi saldo
        const ordersWithoutSaldoTransaction = [];
        
        for (const order of recentCompletedOrders) {
            const [orderId, , , ongkir, status, , assignedDriverId] = order;
            const ongkirAmount = parseInt(ongkir || 0);
            const expectedPotongan = Math.round(ongkirAmount * 0.15);
            
            if (expectedPotongan > 0) {
                // Cek apakah ada transaksi saldo untuk order ini
                const hasTransaction = saldoHistory.some(h => 
                    h[6] === orderId && (h[2] === 'ORDER_FEE' || h[2] === 'ORDER_FEE_AUTO')
                );
                
                if (!hasTransaction) {
                    ordersWithoutSaldoTransaction.push({
                        orderId,
                        assignedDriverId,
                        ongkirAmount,
                        expectedPotongan,
                        status
                    });
                }
            }
        }
        
        console.log(`   Order selesai tanpa transaksi saldo: ${ordersWithoutSaldoTransaction.length}`);
        
        if (ordersWithoutSaldoTransaction.length > 0) {
            console.log('\n   ❌ ORDER YANG TIDAK TERPOTONG SALDO:');
            ordersWithoutSaldoTransaction.forEach((order, index) => {
                console.log(`   ${index + 1}. Order #${order.orderId}`);
                console.log(`      Driver: #${order.assignedDriverId}`);
                console.log(`      Ongkir: Rp${order.ongkirAmount.toLocaleString('id-ID')}`);
                console.log(`      Potongan yang seharusnya: Rp${order.expectedPotongan.toLocaleString('id-ID')}`);
                console.log(`      Status: ${order.status}`);
                console.log('');
            });
        }
        
        // 5. Test fungsi confirmOrderCompleted
        console.log('5️⃣ Test Fungsi confirmOrderCompleted...');
        
        // Cari order yang masih diklaim untuk test
        const claimedOrders = orders.filter(o => o[4] === 'Diklaim');
        console.log(`   Order yang masih diklaim: ${claimedOrders.length}`);
        
        if (claimedOrders.length > 0) {
            const testOrder = claimedOrders[0];
            const [orderId, , , ongkir, , , assignedDriverId] = testOrder;
            
            console.log(`   Test dengan order #${orderId}:`);
            console.log(`   Driver: #${assignedDriverId}`);
            console.log(`   Ongkir: Rp${parseInt(ongkir || 0).toLocaleString('id-ID')}`);
            
            // Cari data driver
            const driverData = drivers.find(d => {
                const driverId = String(d[0] || '').trim().replace(/^#+/, '');
                const assignedId = String(assignedDriverId || '').trim();
                return driverId === assignedId;
            });
            
            if (driverData) {
                const driverWa = driverData[3];
                const currentSaldo = parseFloat(String(driverData[4] || '0').replace(/[^\d.-]/g, '')) || 0;
                const expectedPotongan = Math.round(parseInt(ongkir || 0) * 0.15);
                
                console.log(`   Driver WA: ${driverWa}`);
                console.log(`   Saldo saat ini: Rp${currentSaldo.toLocaleString('id-ID')}`);
                console.log(`   Potongan yang diharapkan: Rp${expectedPotongan.toLocaleString('id-ID')}`);
                
                if (currentSaldo >= expectedPotongan) {
                    console.log(`   ✅ Saldo cukup untuk test`);
                    
                    // Test fungsi confirmOrderCompleted
                    try {
                        console.log(`   🔄 Testing confirmOrderCompleted...`);
                        const result = await orderProcessor.confirmOrderCompleted(orderId, driverWa);
                        console.log(`   ✅ Test berhasil:`);
                        console.log(`      Pesan: ${result.message}`);
                        console.log(`      Ongkir dipotong: Rp${result.ongkirDipotong.toLocaleString('id-ID')}`);
                        console.log(`      Saldo baru: Rp${result.saldoBaru.toLocaleString('id-ID')}`);
                        
                        // Tunggu sebentar agar cache ter-update
                        console.log(`   ⏳ Menunggu update cache...`);
                        await new Promise(resolve => setTimeout(resolve, 2000));
                        
                        // Invalidate cache manual
                        sheetsManager.invalidateCache('drivers');
                        
                        // Cek apakah saldo benar-benar terpotong
                        const updatedDriverData = await sheetsManager.getDriverByWaNumber(driverWa);
                        const actualNewSaldo = updatedDriverData ? parseFloat(String(updatedDriverData[4] || '0').replace(/[^\d.-]/g, '')) || 0 : 0;
                        const actualDifference = currentSaldo - actualNewSaldo;
                        
                        console.log(`   📊 Verifikasi saldo:`);
                        console.log(`      Saldo sebelum: Rp${currentSaldo.toLocaleString('id-ID')}`);
                        console.log(`      Saldo setelah: Rp${actualNewSaldo.toLocaleString('id-ID')}`);
                        console.log(`      Selisih aktual: Rp${actualDifference.toLocaleString('id-ID')}`);
                        console.log(`      Selisih yang diharapkan: Rp${expectedPotongan.toLocaleString('id-ID')}`);
                        
                        if (actualDifference === expectedPotongan) {
                            console.log(`      ✅ Saldo terpotong dengan benar!`);
                        } else {
                            console.log(`      ❌ Saldo tidak terpotong dengan benar!`);
                        }
                        
                    } catch (error) {
                        console.log(`   ❌ Test gagal: ${error.message}`);
                    }
                } else {
                    console.log(`   ❌ Saldo tidak cukup untuk test`);
                }
            } else {
                console.log(`   ❌ Data driver tidak ditemukan`);
            }
        } else {
            console.log(`   ⚠️ Tidak ada order yang bisa di-test`);
        }
        
        // 6. Rekomendasi perbaikan
        console.log('\n6️⃣ Rekomendasi Perbaikan...');
        
        if (ordersWithoutSaldoTransaction.length > 0) {
            console.log('❌ MASALAH DITEMUKAN:');
            console.log('   - Ada order yang selesai tanpa transaksi saldo');
            console.log('   - Kemungkinan penyebab:');
            console.log('     1. Error saat update saldo di sheet');
            console.log('     2. Error saat log transaksi di History_Saldo');
            console.log('     3. Driver ID tidak ditemukan');
            console.log('     4. Saldo driver tidak cukup');
            console.log('     5. Race condition saat update data');
            
            console.log('\n🔧 LANGKAH PERBAIKAN:');
            console.log('   1. Tambahkan logging detail di fungsi confirmOrderCompleted');
            console.log('   2. Perbaiki error handling untuk setiap operasi kritis');
            console.log('   3. Tambahkan validasi data sebelum proses');
            console.log('   4. Implementasi retry mechanism untuk update saldo');
            console.log('   5. Cek konsistensi format driver ID');
        } else {
            console.log('✅ TIDAK ADA MASALAH DITEMUKAN:');
            console.log('   - Semua order selesai memiliki transaksi saldo');
            console.log('   - Sistem saldo berfungsi dengan baik');
        }
        
        console.log('\n✅ Debug Saldo Not Cut selesai!');
        
    } catch (error) {
        console.error('❌ Error dalam debug saldo not cut:', error);
    }
}

// Jalankan debug
debugSaldoNotCut(); 