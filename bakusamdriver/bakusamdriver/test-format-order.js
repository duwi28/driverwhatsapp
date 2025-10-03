const orderManager = require('./orderManager');

// Test data order dalam format object (sesuai dengan processOrdersFromSheets)
const testOrder = {
    id: "70",
    alamatInisial: "Jl. Rukun RT 05 No 120\nRumah pas depan gang kenanga",
    alamatLengkap: "Alamat ambil : jl rukun rt 05 no 120\nRmh pas dpn gg kenanga\nNo HP : 081257091404\nNama : endah\n\nAlamat tujuan : jl adam malik perumahan citra gria blok H no 4\nNo HP :081253127700\nNama : deby\n\nJumlah Talangan : \nOngkir : 12\n\nJenis barang : kue",
    ongkir: 12000,
    status: "Menunggu",
    note1: "T. 0",
    note2: "Kosmetik"
};

// Test data order baru dengan status kosong
const testOrderNew = {
    id: "82",
    alamatInisial: "Antasari - Antasari",
    alamatLengkap: "Detail lengkap untuk order 82",
    ongkir: 10000,
    status: "", // Status kosong untuk order baru
    note1: "T. 0",
    note2: "Kosmetik"
};

// Test data mentah dari sheet (format array)
const rawSheetData = [
    ["70", "Jl. Rukun RT 05 No 120", "Detail lengkap", "12000", "Menunggu", "", "", "T. 0", "Kosmetik"],
    ["82", "Antasari - Antasari", "Detail lengkap 82", "10000", "", "", "", "T. 0", "Kosmetik"],
    ["83", "Mall Central Park", "Detail lengkap 83", "25000", "Diklaim", "John Doe", "D001", "", ""]
];

console.log('🧪 Testing New Order Message Format...\n');

// Test processOrdersFromSheets
console.log('🔄 **TEST PROCESS ORDERS FROM SHEETS:**');
console.log('=' .repeat(50));
const processedOrders = orderManager.processOrdersFromSheets(rawSheetData);
console.log(`Total processed orders: ${processedOrders.length}`);
processedOrders.forEach((order, index) => {
    console.log(`\nOrder ${index + 1}:`);
    console.log(`- ID: ${order.id}`);
    console.log(`- Alamat: ${order.alamatInisial}`);
    console.log(`- Ongkir: ${order.ongkir}`);
    console.log(`- Status: ${order.status}`);
    console.log(`- Note1: ${order.note1}`);
    console.log(`- Note2: ${order.note2}`);
});
console.log('=' .repeat(50));

// Test format pesan untuk grup (singkat) - Order lama
console.log('\n📦 **PESAN KE GRUP (ORDER LAMA):**');
console.log('=' .repeat(50));
const groupMessage = orderManager.formatOrderMessage(testOrder);
console.log(groupMessage);
console.log('=' .repeat(50));

// Test format pesan untuk grup (singkat) - Order baru
console.log('\n📦 **PESAN KE GRUP (ORDER BARU):**');
console.log('=' .repeat(50));
const groupMessageNew = orderManager.formatOrderMessage(testOrderNew);
console.log(groupMessageNew);
console.log('=' .repeat(50));

console.log('\n📋 **PESAN KE DRIVER (DETAIL LENGKAP):**');
console.log('=' .repeat(50));
const driverMessage = orderManager.formatFullAddressMessage(testOrder.id, testOrder.alamatLengkap);
console.log(driverMessage);
console.log('=' .repeat(50));

console.log('\n✅ Test selesai!');
console.log('\n📝 **Perbedaan Format:**');
console.log('• Grup: Hanya informasi dasar (ID, alamat, catatan, ongkir)');
console.log('• Driver: Detail lengkap (alamat ambil, tujuan, HP, nama, dll)');

// Test getDriverInfo function
console.log('\n🔍 **TEST GET DRIVER INFO:**');
console.log('=' .repeat(50));
try {
    const adminCommands = require('./adminCommands');
    // Test dengan driver ID yang mungkin ada
    const driverInfo = await adminCommands.getDriverInfo('#751');
    if (driverInfo) {
        console.log('✅ Driver ditemukan:');
        console.log(`- Nama: ${driverInfo.name}`);
        console.log(`- WA Number: ${driverInfo.waNumber}`);
    } else {
        console.log('❌ Driver #751 tidak ditemukan');
    }
} catch (error) {
    console.log('❌ Error testing getDriverInfo:', error.message);
}
console.log('=' .repeat(50)); 