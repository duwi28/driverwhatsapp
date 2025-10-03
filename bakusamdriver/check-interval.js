const orderManager = require('./orderManager');

console.log('⏰ CHECK ORDER SENDING INTERVAL\n');

// Cek interval saat ini
const currentInterval = orderManager.getOrderSendingInterval();
console.log(`📊 Interval saat ini: ${currentInterval} detik (${currentInterval/60} menit)`);

// Contoh mengubah interval
console.log('\n🔧 Contoh mengubah interval:');
console.log('orderManager.updateOrderSendingInterval(30); // 30 detik');
console.log('orderManager.updateOrderSendingInterval(120); // 2 menit');
console.log('orderManager.updateOrderSendingInterval(300); // 5 menit');

// Tampilkan rekomendasi
console.log('\n💡 REKOMENDASI INTERVAL:');
console.log('• 30 detik - Sangat cepat (risiko spam)');
console.log('• 60 detik - Cepat (saat ini)');
console.log('• 120 detik - Sedang (2 menit)');
console.log('• 300 detik - Lambat (5 menit)');

console.log('\n⚠️ PERINGATAN:');
console.log('• Interval terlalu cepat bisa dianggap spam oleh WhatsApp');
console.log('• Driver mungkin tidak sempat membaca pesan');
console.log('• Konsumsi data dan baterai lebih tinggi');

console.log('\n✅ Saran optimal: 60-120 detik (1-2 menit)'); 