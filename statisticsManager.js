const sheetsManager = require('./sheetsManager');
const config = require('./config');

function parseWaktuKlaim(str) {
    // str: "27/06/2025 01:30:08"
    if (!str) return null;
    const [datePart, timePart] = str.split(' ');
    if (!datePart || !timePart) return null;
    const [d, m, y] = datePart.split('/').map(Number);
    const [hh, mm, ss] = timePart.split(':').map(Number);
    if ([d, m, y, hh, mm, ss].some(isNaN)) return null;
    return new Date(y, m - 1, d, hh, mm, ss);
}

/**
 * Standarisasi format tanggal ke DD/MM/YYYY dengan leading zero
 * @param {string} dateString - Format DD/MM/YYYY atau D/M/YYYY
 * @returns {string} - Format DD/MM/YYYY yang distandarisasi
 */
function standardizeDateFormat(dateString) {
    if (!dateString) return '';
    const parts = dateString.split('/');
    if (parts.length !== 3) return dateString;
    
    const day = parts[0].padStart(2, '0');
    const month = parts[1].padStart(2, '0');
    const year = parts[2];
    
    return `${day}/${month}/${year}`;
}

/**
 * Membandingkan dua tanggal dengan format yang distandarisasi
 * @param {string} date1 - Tanggal pertama
 * @param {string} date2 - Tanggal kedua
 * @returns {boolean} - True jika sama
 */
function compareDates(date1, date2) {
    const stdDate1 = standardizeDateFormat(date1);
    const stdDate2 = standardizeDateFormat(date2);
    return stdDate1 === stdDate2;
}

class StatisticsManager {
    constructor() {
        this.sheetsManager = null;
    }

    initialize(sheetsInstance) {
        this.sheetsManager = sheetsInstance;
    }

    /**
     * Mengumpulkan, menghitung, dan mencatat statistik untuk hari tertentu.
     * Fungsi ini akan dijalankan oleh scheduler otomatis setiap malam.
     * @param {Date} date - Objek tanggal untuk hari yang akan dihitung statistiknya.
     */
    async collectAndLogDailyStats(date) {
        try {
            const dateString = date.toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
            console.log(`[StatsManager] 🚀 Memulai pengumpulan statistik harian untuk tanggal: ${dateString}`);

            // 1. Ambil semua data yang relevan dari sheet aktif saja
            const orders = await this.sheetsManager.getOrders('Data Order Driver 1');
            const drivers = await this.sheetsManager.getDrivers();
            const saldoHistory = await this.sheetsManager.getSaldoHistory(); // Perlu dibuat di sheetsManager

            // 2. Filter data untuk hari yang relevan
            const dailySaldoTransactions = saldoHistory.filter(row => row[0].startsWith(dateString));
            
            // 3. Hitung statistik
            const completedOrdersTransactions = dailySaldoTransactions.filter(row => 
                row[2].includes('ORDER_FEE') && parseFloat(row[3]) < 0
            );
            
            const totalOrders = completedOrdersTransactions.length; // Berdasarkan transaksi yang berhasil
            const totalPendapatan = completedOrdersTransactions.reduce((sum, row) => sum + parseFloat(row[7] || '0'), 0);
            const totalKomisi = completedOrdersTransactions.reduce((sum, row) => sum + Math.abs(parseFloat(row[3] || '0')), 0);

            // Perkiraan driver aktif berdasarkan yang menyelesaikan order
            const activeDriverIds = new Set(completedOrdersTransactions.map(row => row[1]));
            const activeDrivers = activeDriverIds.size;

            const avgOrderValue = totalOrders > 0 ? Math.round(totalPendapatan / totalOrders) : 0;
            
            // Untuk order dibatalkan, kita perlu pendekatan lain, mungkin dari kolom "Note" di sheet order.
            // Untuk saat ini, kita set ke 0.
            const cancelledOrders = 0; 

            const dailyStats = {
                totalOrders: totalOrders + cancelledOrders, // Estimasi
                completedOrders: totalOrders,
                cancelledOrders: cancelledOrders,
                totalPendapatan: totalPendapatan,
                totalKomisi: totalKomisi,
                activeDrivers: activeDrivers,
                avgOrderValue: avgOrderValue,
                notes: 'Data dikumpulkan otomatis'
            };

            // 4. Simpan ke sheet statistik
            await this.sheetsManager.logDailyStats(dateString, dailyStats);
            
            console.log(`[StatsManager] ✅ Statistik harian untuk ${dateString} berhasil dikumpulkan dan disimpan.`);
            return dailyStats;

        } catch (error) {
            console.error(`[StatsManager] ❌ Gagal mengumpulkan statistik harian:`, error);
            return null;
        }
    }

    /**
     * Menyiapkan laporan teks dari data statistik harian.
     * @param {string} dateString - Tanggal dalam format DD/MM/YYYY.
     * @returns {Promise<string>} - Pesan laporan yang sudah diformat.
     */
    async getDailyReport(dateString) {
        try {
            const statsArray = await this.sheetsManager.getDailyStats(dateString);
            if (!statsArray || statsArray.length === 0) {
                return `📊 Tidak ada data statistik untuk tanggal ${dateString}.`;
            }

            const stats = statsArray[0]; // Ambil data pertama jika ada duplikat
            const [tanggal, total, selesai, batal, pendapatan, komisi, driverAktif, avgValue] = stats;

            const report = `
📊 *STATISTIK HARIAN - ${tanggal}*

📦 *Ringkasan Order*
   - Total Order: *${selesai}*
   - Pendapatan Kotor: *Rp${parseInt(pendapatan).toLocaleString('id-ID')}*
   - Total Komisi: *Rp${parseInt(komisi).toLocaleString('id-ID')}*

📈 *Metrik Kinerja*
   - Rata-rata/Order: *Rp${parseInt(avgValue).toLocaleString('id-ID')}*
   - Driver Aktif: *${driverAktif}* driver
            `.trim();

            return report;
        } catch (error) {
            console.error(`[StatsManager] ❌ Gagal membuat laporan harian:`, error);
            return `Maaf, terjadi kesalahan saat mengambil laporan harian.`;
        }
    }

    /**
     * Menyiapkan laporan teks dari data statistik bulanan.
     * @param {number} month - Bulan (1-12).
     * @param {number} year - Tahun.
     * @returns {Promise<string>} - Pesan laporan yang sudah diformat.
     */
    async getMonthlyReport(month, year) {
        try {
            const stats = await sheetsManager.getMonthlyStats(month, year);
            if (!stats) {
                return `📊 Tidak ada data statistik untuk bulan ${month}/${year}.`;
            }

            const monthName = new Date(year, month - 1).toLocaleString('id-ID', { month: 'long' });

            const report = `
🗓️ *STATISTIK BULANAN - ${monthName.toUpperCase()} ${year}*

*Periode: ${stats.totalHari} hari tercatat*

📦 *Total Order*
   - Order Selesai: *${stats.completedOrders}*
   - Pendapatan Kotor: *Rp${stats.totalPendapatan.toLocaleString('id-ID')}*
   - Total Komisi: *Rp${stats.totalKomisi.toLocaleString('id-ID')}*

📈 *Rata-rata Kinerja*
   - Rata-rata/Order: *Rp${stats.avgOrderValue.toLocaleString('id-ID')}*
   - Rata-rata/Hari: *${(stats.completedOrders / stats.totalHari).toFixed(1)} order*

👥 *Driver*
   - Puncak Driver Aktif: *${stats.activeDrivers}* driver dalam sehari
            `.trim();
            
            return report;
        } catch (error) {
            console.error(`[StatsManager] ❌ Gagal membuat laporan bulanan:`, error);
            return `Maaf, terjadi kesalahan saat mengambil laporan bulanan.`;
        }
    }

    /**
     * Menyiapkan laporan peringkat driver berdasarkan statistik bulan ini.
     * @returns {Promise<string>} Pesan laporan peringkat.
     */
    async getDriverRankings() {
        try {
            const drivers = await sheetsManager.getDrivers();
            
            const rankedDrivers = drivers
                .map(d => ({
                    nama: d[1],
                    orderBulanIni: parseInt(d[6] || '0'),
                    pendapatanBulanIni: parseFloat(String(d[12] || '0').replace(/[^0-9,-]+/g,"").replace(",", ".")),
                }))
                .filter(d => d.orderBulanIni > 0)
                .sort((a, b) => b.orderBulanIni - a.orderBulanIni) // Urutkan berdasarkan order terbanyak
                .slice(0, 10); // Ambil 10 teratas

            if (rankedDrivers.length === 0) {
                return '🏆 Belum ada data peringkat untuk bulan ini.';
            }

            let report = '🏆 *PERINGKAT DRIVER BULAN INI*\n\n';
            rankedDrivers.forEach((driver, index) => {
                const medal = ['🥇', '🥈', '🥉'][index] || ` ${index + 1}.`;
                report += `${medal} *${driver.nama}*\n`;
                report += `   - Order: *${driver.orderBulanIni}*\n`;
                report += `   - Pendapatan: *Rp${driver.pendapatanBulanIni.toLocaleString('id-ID')}*\n\n`;
            });

            return report.trim();

        } catch (error) {
            console.error(`[StatsManager] ❌ Gagal membuat peringkat driver:`, error);
            return `Maaf, terjadi kesalahan saat mengambil peringkat driver.`;
        }
    }

    /**
     * Menyiapkan laporan statistik harian REALTIME dari data order langsung.
     * @param {string} dateString - Tanggal dalam format DD/MM/YYYY.
     * @returns {Promise<string>} - Pesan laporan realtime yang sudah diformat.
     */
    async getRealtimeDailyReport(dateString) {
        try {
            console.log(`[StatsManager] 🔄 Menghitung statistik realtime untuk: ${dateString}`);
            
            // Ambil data order langsung dari sheet
            const orders = await this.sheetsManager.getOrders('Data Order Driver 1');
            const drivers = await this.sheetsManager.getDrivers();
            
            // Filter order untuk tanggal tertentu berdasarkan waktu klaim ATAU waktu pembuatan
            const dailyOrders = orders.filter(order => {
                const status = (order[4] || '').toLowerCase();
                if (status === 'menunggu') {
                    // Kolom K (index 10): Waktu Pembuatan
                    const waktuBuat = order[10];
                    if (!waktuBuat || waktuBuat.trim() === '') {
                        // Jika Waktu Pembuatan kosong, anggap order untuk hari ini
                        console.log(`[StatsManager] Order ${order[0]} dengan status "Menunggu" tidak memiliki Waktu Pembuatan, dianggap untuk hari ini`);
                        return true;
                    }
                    const tglBuat = parseWaktuKlaim(waktuBuat);
                    if (!tglBuat) return false;
                    const tglStr = `${tglBuat.getDate()}/${tglBuat.getMonth()+1}/${tglBuat.getFullYear()}`;
                    return compareDates(tglStr, dateString);
                } else {
                    // Kolom H (index 7): Waktu Klaim
                    const claimTime = order[7];
                    const claimDate = parseWaktuKlaim(claimTime);
                    if (!claimDate) return false;
                    const tglStr = `${claimDate.getDate()}/${claimDate.getMonth()+1}/${claimDate.getFullYear()}`;
                    return compareDates(tglStr, dateString);
                }
            });

            // Hitung statistik realtime
            const totalOrders = dailyOrders.length;
            const completedOrders = dailyOrders.filter(order => order[4]?.toLowerCase() === 'selesai').length;
            const cancelledOrders = dailyOrders.filter(order => order[4]?.toLowerCase() === 'dibatalkan').length;
            const claimedOrders = dailyOrders.filter(order => order[4]?.toLowerCase() === 'diklaim').length;
            const waitingOrders = dailyOrders.filter(order => order[4]?.toLowerCase() === 'menunggu').length;

            // Hitung total ongkir
            const totalOngkir = dailyOrders.reduce((sum, order) => {
                const ongkir = parseInt(order[3] || '0');
                return sum + ongkir;
            }, 0);

            // Hitung total komisi (15% dari ongkir untuk order selesai)
            const totalKomisi = dailyOrders
                .filter(order => order[4]?.toLowerCase() === 'selesai')
                .reduce((sum, order) => {
                    const ongkir = parseInt(order[3] || '0');
                    return sum + Math.round(ongkir * 0.15); // 15% komisi
                }, 0);

            // Hitung driver aktif (yang mengklaim order hari ini)
            const activeDriverIds = new Set();
            dailyOrders.forEach(order => {
                if (order[6]) { // Kolom G - driver ID
                    activeDriverIds.add(order[6]);
                }
            });
            const activeDrivers = activeDriverIds.size;

            // Hitung rata-rata ongkir per order
            const avgOrderValue = totalOrders > 0 ? Math.round(totalOngkir / totalOrders) : 0;

            // Top 3 driver berdasarkan jumlah order
            const driverStats = {};
            dailyOrders.forEach(order => {
                const driverId = order[6];
                const ongkir = parseInt(order[3] || '0');
                if (driverId) {
                    if (!driverStats[driverId]) {
                        driverStats[driverId] = { orders: 0, totalOngkir: 0 };
                    }
                    driverStats[driverId].orders++;
                    driverStats[driverId].totalOngkir += ongkir;
                }
            });

            const topDrivers = Object.entries(driverStats)
                .sort(([,a], [,b]) => b.totalOngkir - a.totalOngkir)
                .slice(0, 3);

            // Format laporan
            const report = `
📊 *STATISTIK HARIAN REALTIME - ${dateString}*

📦 *Ringkasan Order*
   - Total Order: *${totalOrders}*
   - ✅ Selesai: *${completedOrders}*
   - ⏳ Diklaim: *${claimedOrders}*
   - ⏰ Menunggu: *${waitingOrders}*
   - ❌ Dibatalkan: *${cancelledOrders}*

💰 *Pendapatan*
   - Total Ongkir: *Rp${totalOngkir.toLocaleString('id-ID')}*
   - Total Komisi: *Rp${totalKomisi.toLocaleString('id-ID')}*
   - Rata-rata/Order: *Rp${avgOrderValue.toLocaleString('id-ID')}*

👥 *Driver*
   - Driver Aktif: *${activeDrivers}* driver

🏆 *Top 3 Driver Hari Ini*
${topDrivers.map(([driverId, stats], index) => 
    `${index + 1}. #${driverId} - Rp${stats.totalOngkir.toLocaleString('id-ID')} (${stats.orders} order)`
).join('\n')}

⏰ *Update:* ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })}
            `.trim();

            return report;

        } catch (error) {
            console.error(`[StatsManager] ❌ Gagal membuat laporan realtime:`, error);
            return `❌ Terjadi kesalahan saat menghitung statistik realtime untuk ${dateString}.`;
        }
    }

    /**
     * Menyiapkan laporan statistik bulanan REALTIME.
     * @param {number} month - Bulan (1-12)
     * @param {number} year - Tahun
     * @returns {Promise<string>} - Pesan laporan bulanan realtime.
     */
    async getRealtimeMonthlyReport(month, year) {
        try {
            console.log(`[StatsManager] 🔄 Menghitung statistik bulanan realtime untuk: ${month}/${year}`);
            // Ambil data bulanan dari Statistik Harian Bulanan
            const stats = await this.sheetsManager.getMonthlyStats(month, year);
            if (!stats) {
                return `📊 Tidak ada data statistik untuk bulan ${month}/${year}.`;
            }

            const monthName = new Date(year, month - 1).toLocaleString('id-ID', { month: 'long' });

            const report = `
📊 *STATISTIK BULANAN REALTIME - ${monthName.toUpperCase()} ${year}*

*Periode: ${stats.totalHari} hari tercatat*

📦 *Total Order*
   - Order Selesai: *${stats.completedOrders}*
   - Pendapatan Kotor: *Rp${stats.totalPendapatan.toLocaleString('id-ID')}*
   - Total Komisi: *Rp${stats.totalKomisi.toLocaleString('id-ID')}*

📈 *Rata-rata Kinerja*
   - Rata-rata/Order: *Rp${stats.avgOrderValue.toLocaleString('id-ID')}*
   - Rata-rata/Hari: *${(stats.completedOrders / stats.totalHari).toFixed(1)} order*

👥 *Driver*
   - Puncak Driver Aktif: *${stats.activeDrivers}* driver dalam sehari

⏰ *Update:* ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })}
            `.trim();

            return report;
        } catch (error) {
            console.error(`[StatsManager] ❌ Gagal membuat laporan bulanan realtime:`, error);
            return `❌ Terjadi kesalahan saat menghitung statistik bulanan realtime.`;
        }
    }

    /**
     * Menyiapkan laporan peringkat driver REALTIME.
     * @returns {Promise<string>} - Pesan laporan peringkat realtime.
     */
    async getRealtimeDriverRankings() {
        try {
            console.log(`[StatsManager] 🔄 Menghitung peringkat driver realtime`);
            // Ambil data driver dari Data Driver (kolom order & pendapatan bulan ini)
            const drivers = await this.sheetsManager.getDrivers();
            const rankedDrivers = drivers
                .map(d => ({
                    id: d[0],
                    nama: d[1],
                    orderBulanIni: parseInt(d[6] || '0'),
                    pendapatanBulanIni: parseFloat(String(d[12] || '0').replace(/[^0-9,-]+/g, '').replace(',', '.')),
                }))
                .filter(d => d.orderBulanIni > 0)
                .sort((a, b) => b.orderBulanIni - a.orderBulanIni) // Urutkan berdasarkan order terbanyak
                .slice(0, 10); // Ambil 10 teratas

            if (rankedDrivers.length === 0) {
                return '🏆 Belum ada data peringkat untuk bulan ini.';
            }

            let report = `🏆 *PERINGKAT DRIVER BULAN INI - ${new Date().getMonth() + 1}/${new Date().getFullYear()}*\n\n`;
            rankedDrivers.forEach((driver, index) => {
                const medal = ['🥇', '🥈', '🥉'][index] || `${index + 1}.`;
                report += `${medal} *${driver.nama}* (#${driver.id})\n`;
                report += `   - Order: *${driver.orderBulanIni}*\n`;
                report += `   - Pendapatan: *Rp${driver.pendapatanBulanIni.toLocaleString('id-ID')}*\n\n`;
            });

            report += `⏰ *Update:* ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })}`;
            return report.trim();
        } catch (error) {
            console.error(`[StatsManager] ❌ Gagal membuat peringkat driver realtime:`, error);
            return `❌ Terjadi kesalahan saat menghitung peringkat driver realtime.`;
        }
    }
}

module.exports = new StatisticsManager(); 