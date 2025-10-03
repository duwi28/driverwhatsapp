// Test sederhana untuk fungsi standarisasi format tanggal
console.log('🧪 Testing fungsi standarisasi format tanggal...\n');

// Test manual fungsi standarisasi
function standardizeDateFormat(dateString) {
    if (!dateString) return '';
    const parts = dateString.split('/');
    if (parts.length !== 3) return dateString;
    
    const day = parts[0].padStart(2, '0');
    const month = parts[1].padStart(2, '0');
    const year = parts[2];
    
    return `${day}/${month}/${year}`;
}

function compareDates(date1, date2) {
    const stdDate1 = standardizeDateFormat(date1);
    const stdDate2 = standardizeDateFormat(date2);
    return stdDate1 === stdDate2;
}

// Test cases
console.log('📅 Test standarisasi format:');
console.log('27/06/2025 →', standardizeDateFormat('27/06/2025'));
console.log('27/6/2025 →', standardizeDateFormat('27/6/2025'));
console.log('7/06/2025 →', standardizeDateFormat('7/06/2025'));
console.log('7/6/2025 →', standardizeDateFormat('7/6/2025'));

console.log('\n🔍 Test perbandingan tanggal:');
console.log('27/06/2025 vs 27/6/2025:', compareDates('27/06/2025', '27/6/2025'));
console.log('7/06/2025 vs 07/06/2025:', compareDates('7/06/2025', '07/06/2025'));
console.log('27/06/2025 vs 28/06/2025:', compareDates('27/06/2025', '28/06/2025'));

console.log('\n✅ Test selesai!'); 