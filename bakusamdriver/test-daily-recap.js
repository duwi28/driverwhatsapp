const orderProcessor = require('./orderProcessor');

async function testDailyRecap() {
    console.log('🧪 Testing Daily Recap System...\n');

    try {
        // Test 1: Cek order yang masih diklaim
        console.log('📋 Test 1: Cek Order yang Masih Diklaim');
        console.log('Testing getStaleOrders...');
        
        try {
            const staleOrders = await orderProcessor.getStaleOrders();
            console.log(`✅ Ditemukan ${staleOrders.length} order yang masih diklaim:`);
            
            if (staleOrders.length > 0) {
                staleOrders.forEach((order, index) => {
                    console.log(`   ${index + 1}. Order ${order.orderId} - ${order.driverName} (${order.driverId})`);
                    console.log(`      📍 ${order.alamatInisial}`);
                    console.log(`      💰 Rp${parseInt(order.ongkir || 0).toLocaleString('id-ID')}`);
                });
            } else {
                console.log('   ✅ Tidak ada order yang masih diklaim');
            }
        } catch (error) {
            console.log('❌ Error cek stale orders:', error.message);
        }

        console.log('\n' + '='.repeat(50) + '\n');

        // Test 2: Simulasi daily recap
        console.log('🕐 Test 2: Simulasi Daily Recap');
        console.log('Testing dailyOrderRecap...');
        
        try {
            const recapResult = await orderProcessor.dailyOrderRecap();
            console.log('✅ Daily recap berhasil:');
            console.log(`   📦 Total diproses: ${recapResult.processed}`);
            console.log(`   ❌ Error: ${recapResult.errors}`);
            
            if (recapResult.details.length > 0) {
                console.log('\n   📋 Detail hasil:');
                recapResult.details.forEach(detail => {
                    if (detail.action === 'COMPLETED_AUTO') {
                        console.log(`   ✅ Order ${detail.orderId} - ${detail.driverName} (${detail.driverId})`);
                        console.log(`      💰 Ongkir: Rp${detail.ongkirDipotong?.toLocaleString('id-ID') || '0'}`);
                    } else if (detail.action === 'SKIP') {
                        console.log(`   ⚠️ Order ${detail.orderId} - ${detail.reason}`);
                    } else if (detail.action === 'ERROR') {
                        console.log(`   ❌ Order ${detail.orderId} - ${detail.error}`);
                    }
                });
            }
        } catch (error) {
            console.log('❌ Error daily recap:', error.message);
        }

        console.log('\n' + '='.repeat(50) + '\n');

        // Test 3: Format notifikasi rekap
        console.log('📊 Test 3: Format Notifikasi Rekap');
        console.log('Testing sendDailyRecapNotification...');
        
        try {
            const mockRecapResult = {
                processed: 2,
                errors: 1,
                details: [
                    {
                        orderId: '70',
                        action: 'COMPLETED_AUTO',
                        driverId: '#007',
                        driverName: 'John Doe',
                        ongkirDipotong: 12000
                    },
                    {
                        orderId: '71',
                        action: 'COMPLETED_AUTO',
                        driverId: '#008',
                        driverName: 'Jane Smith',
                        ongkirDipotong: 15000
                    },
                    {
                        orderId: '72',
                        action: 'SKIP',
                        reason: 'Driver tidak aktif'
                    }
                ]
            };

            const notificationMessage = await orderProcessor.sendDailyRecapNotification(mockRecapResult);
            console.log('✅ Format notifikasi rekap:');
            console.log(notificationMessage);
        } catch (error) {
            console.log('❌ Error format notifikasi:', error.message);
        }

        console.log('\n' + '='.repeat(50) + '\n');

        console.log('🎯 Testing selesai!');
        console.log('\n📝 Catatan:');
        console.log('- Test ini hanya memvalidasi format dan struktur kode');
        console.log('- Beberapa test mungkin gagal jika tidak ada data order yang diklaim');
        console.log('- Sistem rekap otomatis akan berjalan setiap jam 22.00 WITA');
        console.log('- Admin dapat menjalankan /rekap secara manual kapan saja');

    } catch (error) {
        console.error('❌ Error dalam testing:', error);
    }
}

// Jalankan test
testDailyRecap().then(() => {
    console.log('\n✅ Test completed');
    process.exit(0);
}).catch(error => {
    console.error('❌ Test failed:', error);
    process.exit(1);
}); 