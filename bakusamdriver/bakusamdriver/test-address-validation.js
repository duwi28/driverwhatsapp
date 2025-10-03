// Test script untuk debug validasi alamat
const testAddress = "Pirus - loabakung Souvenir Talangan -";

console.log('=== DEBUG VALIDASI ALAMAT ===');
console.log('Alamat asli:', JSON.stringify(testAddress));
console.log('Panjang asli:', testAddress.length);

// Gunakan logika yang sama dengan bot
const trimmed = testAddress.replace(/\s+/g, ' ').trim();
console.log('Setelah trim:', JSON.stringify(trimmed));
console.log('Panjang setelah trim:', trimmed.length);

if (trimmed.length < 5) {
    console.log('❌ DITOLAK: Terlalu pendek (minimal 5 karakter)');
} else {
    console.log('✅ DITERIMA: Panjang OK');
}

// Test berbagai variasi
const variations = [
    "Pirus - loabakung Souvenir Talangan -",
    "Pirus-loabakung Souvenir Talangan-",
    "Pirus - loabakung Souvenir Talangan",
    "Pirus loabakung Souvenir Talangan",
    "Pirus",
    "Pi",
    "Pirus -",
    "", // string kosong
    "   ", // hanya spasi
    "A", // 1 karakter
    "AB", // 2 karakter
    "ABC", // 3 karakter
    "ABCD", // 4 karakter
    "ABCDE" // 5 karakter
];

console.log('\n=== TEST BERBAGAI VARIASI ===');
variations.forEach((addr, index) => {
    const trimmed = addr.replace(/\s+/g, ' ').trim();
    const isValid = trimmed.length >= 5;
    console.log(`${index + 1}. "${addr}" -> "${trimmed}" (${trimmed.length} chars) - ${isValid ? '✅' : '❌'}`);
});

// Test dengan karakter khusus
console.log('\n=== TEST KARAKTER KHUSUS ===');
const specialChars = [
    "Pirus - loabakung Souvenir Talangan -",
    "Pirus\t-\tloabakung\tSouvenir\tTalangan\t-", // dengan tab
    "Pirus\n-\nloabakung\nSouvenir\nTalangan\n-", // dengan newline
    "Pirus\r-\rloabakung\rSouvenir\rTalangan\r-", // dengan carriage return
    "   Pirus - loabakung Souvenir Talangan -   ", // dengan spasi di awal dan akhir
];

specialChars.forEach((addr, index) => {
    const trimmed = addr.replace(/\s+/g, ' ').trim();
    const isValid = trimmed.length >= 5;
    console.log(`${index + 1}. "${addr}" -> "${trimmed}" (${trimmed.length} chars) - ${isValid ? '✅' : '❌'}`);
}); 