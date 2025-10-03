const { standardizeDateFormat, compareDates } = require('./statisticsManager');

// Test cases untuk standarisasi format tanggal
console.log('🧪 Testing format tanggal standarisasi:');
console.log('=====================================');

const testCases = [
    '27/06/2025',
    '27/6/2025', 
    '7/06/2025',
    '7/6/2025',
    '01/01/2025',
    '1/1/2025'
];

testCases.forEach(testCase => {
    const standardized = standardizeDateFormat(testCase);
    console.log(`${testCase} → ${standardized}`);
});

console.log('\n🧪 Testing perbandingan tanggal:');
console.log('================================');

const comparisonTests = [
    { date1: '27/06/2025', date2: '27/6/2025', expected: true },
    { date1: '7/06/2025', date2: '07/06/2025', expected: true },
    { date1: '1/1/2025', date2: '01/01/2025', expected: true },
    { date1: '27/06/2025', date2: '28/06/2025', expected: false },
    { date1: '27/06/2025', date2: '27/07/2025', expected: false }
];

comparisonTests.forEach(test => {
    const result = compareDates(test.date1, test.date2);
    const status = result === test.expected ? '✅' : '❌';
    console.log(`${status} ${test.date1} vs ${test.date2} = ${result} (expected: ${test.expected})`);
});

console.log('\n�� Test selesai!'); 