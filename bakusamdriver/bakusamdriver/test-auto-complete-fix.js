const path = require('path');
const fs = require('fs');
const { google } = require('googleapis');
const SheetsManager = require('./sheetsManager');
const OrderProcessor = require('./orderProcessor');
const config = require('./config');

const sheetsManager = new SheetsManager();
const orderProcessor = new OrderProcessor();

// Fungsi inisialisasi Google Sheets
async function initializeGoogleSheets() {
    try {
        const credentialsPath = path.join(__dirname, 'credentials.json');
        const credentials = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
        
        const auth = new google.auth.JWT(
            credentials.client_email,
            null,
            credentials.private_key,
            ['https://www.googleapis.com/auth/spreadsheets']
        );

        await auth.authorize();
        const sheets = google.sheets({ version: 'v4', auth });
        
        // Inisialisasi sheetsManager
        sheetsManager.setSheetsInstance(sheets);
        
        // Inisialisasi orderProcessor
        orderProcessor.initialize(sheets);
        
        console.log('✅ Google Sheets API berhasil diinisialisasi');
        return true;
    } catch (error) {
        console.error('❌ Error inisialisasi Google Sheets:', error);
        return false;
    }
}

async function testAutoCompleteFix() {
    console.log('🧪 TEST: Auto Complete Order dan Pemotongan Saldo\n');
    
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
        
        const orderProcessor = new OrderProcessor();
        await orderProcessor.initialize(sheets);
        
        console.log('✅ Berhasil diinisialisasi\n');
        
        // 3. Cek order yang diklaim untuk test
        console.log('3️⃣ Cek Order yang Diklaim...');
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        const claimedOrders = orders.filter(o => o[4] === 'Diklaim');
        
        console.log(`   Total order: ${orders.length}`);
        console.log(`   Order diklaim: ${claimedOrders.length}`);
        
        if (claimedOrders.length === 0) {
            console.log('   ⚠️ Tidak ada order yang bisa di-test');
            return;
        }
        
        // 4. Test auto complete order
        console.log('\n4️⃣ Test Auto Complete Order...');
        
        // Ambil order pertama yang diklaim
        const testOrder = claimedOrders[0];
        const [orderId, alamat, detail, ongkir, status, driverName, driverId] = testOrder;
        
        console.log(`   Test dengan order #${orderId}:`);
        console.log(`   Driver: ${driverName} (#${driverId})`);
        console.log(`   Ongkir: Rp${parseInt(ongkir || 0).toLocaleString('id-ID')}`);
        
        // Cek saldo driver sebelum test
        const drivers = await sheetsManager.getDrivers();
        const driverData = drivers.find(d => String(d[0] || '').trim() === `#${driverId}`);
        
        if (!driverData) {
            console.log(`   ❌ Data driver tidak ditemukan`);
            return;
        }
        
        const driverWa = driverData[3];
        const saldoSebelum = parseFloat(String(driverData[4] || '0').replace(/[^\d.-]/g, '')) || 0;
        const expectedPotongan = Math.round(parseInt(ongkir || 0) * 0.15);
        
        console.log(`   Driver WA: ${driverWa}`);
        console.log(`   Saldo sebelum: Rp${saldoSebelum.toLocaleString('id-ID')}`);
        console.log(`   Potongan yang diharapkan: Rp${expectedPotongan.toLocaleString('id-ID')}`);
        
        if (saldoSebelum < expectedPotongan) {
            console.log(`   ❌ Saldo tidak cukup untuk test`);
            return;
        }
        
        // 5. Simulasi auto complete order
        console.log('\n5️⃣ Simulasi Auto Complete Order...');
        
        // Buat mock timeout order
        const mockTimeoutOrder = {
            orderId,
            driverId: `#${driverId}`,
            sourceSheet: 'Data Order Driver 1',
            rowIndex: orders.findIndex(o => o[0] === orderId) + 2
        };
        
        // Mock socket untuk test
        const mockSocket = {
            sendMessage: async (to, message) => {
                console.log(`   📤 [MOCK] Pesan dikirim ke ${to}:`);
                console.log(`   📝 ${message.text}`);
                return { status: 'sent' };
            }
        };
        
        try {
            console.log(`   🔄 Testing autoCompleteOrder...`);
            const result = await orderProcessor.autoCompleteOrder(mockTimeoutOrder, mockSocket);
            
            if (result) {
                console.log(`   ✅ Auto complete berhasil`);
                
                // 6. Verifikasi hasil
                console.log('\n6️⃣ Verifikasi Hasil...');
                
                // Tunggu sebentar agar update selesai
                await new Promise(resolve => setTimeout(resolve, 3000));
                
                // Refresh cache
                sheetsManager.invalidateCache('drivers');
                sheetsManager.invalidateCache('orders');
                
                // Cek status order
                const updatedOrders = await sheetsManager.getOrders('Data Order Driver 1');
                const updatedOrder = updatedOrders.find(o => o[0] === orderId);
                
                if (updatedOrder) {
                    console.log(`   📊 Status order: ${updatedOrder[4]}`);
                    if (updatedOrder[4] === 'Selesai') {
                        console.log(`   ✅ Order berhasil di-auto complete`);
                    } else {
                        console.log(`   ❌ Order belum selesai`);
                    }
                }
                
                // Cek saldo driver
                const updatedDrivers = await sheetsManager.getDrivers();
                const updatedDriverData = updatedDrivers.find(d => String(d[0] || '').trim() === `#${driverId}`);
                
                if (updatedDriverData) {
                    const saldoSesudah = parseFloat(String(updatedDriverData[4] || '0').replace(/[^\d.-]/g, '')) || 0;
                    const actualDifference = saldoSebelum - saldoSesudah;
                    
                    console.log(`   💰 Verifikasi saldo:`);
                    console.log(`      Saldo sebelum: Rp${saldoSebelum.toLocaleString('id-ID')}`);
                    console.log(`      Saldo sesudah: Rp${saldoSesudah.toLocaleString('id-ID')}`);
                    console.log(`      Selisih aktual: Rp${actualDifference.toLocaleString('id-ID')}`);
                    console.log(`      Selisih yang diharapkan: Rp${expectedPotongan.toLocaleString('id-ID')}`);
                    
                    if (actualDifference === expectedPotongan) {
                        console.log(`      ✅ Saldo terpotong dengan benar!`);
                    } else {
                        console.log(`      ❌ Saldo tidak terpotong dengan benar!`);
                    }
                }
                
                // Cek History_Saldo
                console.log('\n7️⃣ Cek History_Saldo...');
                const saldoHistory = await sheetsManager.getSaldoHistory();
                const recentTransactions = saldoHistory
                    .filter(h => h[6] === orderId && h[2] === 'ORDER_FEE_AUTO')
                    .slice(-1);
                
                if (recentTransactions.length > 0) {
                    const tx = recentTransactions[0];
                    console.log(`   ✅ Transaksi ORDER_FEE_AUTO ditemukan:`);
                    console.log(`      Driver: ${tx[1]}`);
                    console.log(`      Jumlah: Rp${parseInt(tx[3] || 0).toLocaleString('id-ID')}`);
                    console.log(`      Order: ${tx[6]}`);
                } else {
                    console.log(`   ❌ Transaksi ORDER_FEE_AUTO tidak ditemukan`);
                }
                
            } else {
                console.log(`   ❌ Auto complete gagal`);
            }
            
        } catch (error) {
            console.log(`   ❌ Test gagal: ${error.message}`);
        }
        
        console.log('\n✅ Test Auto Complete Fix selesai!');
        
    } catch (error) {
        console.error('❌ Error dalam test auto complete fix:', error);
    }
}

// Jalankan test
testAutoCompleteFix(); 