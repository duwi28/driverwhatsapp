const { google } = require('googleapis');
const config = require('./config');
const fs = require('fs');
const path = require('path');
const OrderProcessor = require('./orderProcessor');
const { normalizeDriverId } = require('./utils');

class DriverCommands {
    constructor(socket) {
        this.socket = socket;
        this.orderProcessor = new OrderProcessor();
    }

    /**
     * Inisialisasi DriverCommands dengan instance orderProcessor yang sudah diinisialisasi
     * @param {OrderProcessor} orderProcessorInstance Instance OrderProcessor yang sudah diinisialisasi
     */
    initialize(orderProcessorInstance) {
        this.orderProcessor = orderProcessorInstance;
        console.log('[DriverCommands] ✅ Berhasil diinisialisasi dengan OrderProcessor.');
    }

    async handleDriverCommand(message, client) {
        const messageContent = message.message?.conversation || 
                             message.message?.extendedTextMessage?.text || 
                             message.message?.imageMessage?.caption || '';

        if (!messageContent.startsWith('/')) return;

        const command = messageContent.trim();
        const parts = command.split(' ');

        switch (parts[0].toLowerCase()) {
            case '/profile':
                await this.sendDriverProfile(message, client);
                break;
            case '/order':
                await this.sendOrderDetails(message, client, parts);
                break;
            case '/selesai':
                await this.confirmOrderCompleted(message, client, parts);
                break;
            case '/batal':
                await this.cancelOrder(message, client, parts);
                break;
            case '/help':
                await this.sendHelpMessage(message, client);
                break;
            default:
                await client.sendMessage(message.key.remoteJid, { 
                    text: '❌ Perintah tidak dikenal. Ketik /help untuk melihat daftar perintah yang tersedia.' 
                });
        }
    }

    async sendDriverProfile(message, client) {
        try {
            const waNumber = message.key.remoteJid.split('@')[0];
            const driver = await this.getDriverByWaNumber(waNumber);

            if (driver) {
                // Hitung statistik real-time untuk konsistensi
                const driverId = driver.id.replace(/^#/, '');
                const dailyStats = await this.getDailyStatsForDriver(driverId);
                
                const profileMessage = `
*Profil Lengkap Driver*

*Informasi Akun*
🆔 ID Driver: ${driver.id || 'Tidak tersedia'}
📛 Nama: ${driver.nama || 'Tidak tersedia'}
📱 Nomor WA: ${driver.wa || 'Tidak tersedia'}
🗓️ Tanggal Daftar: ${driver.tglDaftar || 'Tidak tersedia'}
🚦 Status Akun: ${driver.status || 'Tidak tersedia'}

--- *Keuangan & Kinerja* ---

💰 Saldo Saat Ini: Rp${new Intl.NumberFormat('id-ID').format(driver.saldo || 0)}
📈 Total Order Bulan Ini: ${driver.orderBulanIni || 0} order
💵 Total Pendapatan Bulan Ini: Rp${new Intl.NumberFormat('id-ID').format(driver.totalPendapatanBulanIni || 0)}
📦 Jumlah Order Total: ${driver.totalOrder || 0} order
⭐ Rating Rata-rata: ${driver.rating || 'Belum ada rating'}
⚠️ Status Pelanggaran: ${driver.statusPelanggaran || 'Tidak ada'}

--- *Statistik Hari Ini* ---
📦 Total Order: ${dailyStats.totalOrders} order
💵 Pendapatan Hari Ini: Rp${new Intl.NumberFormat('id-ID').format(dailyStats.totalPendapatan)}

Pembaruan terakhir pada: ${driver.lastUpdate || 'Belum ada transaksi'}
                `.trim();
                await client.sendMessage(message.key.remoteJid, { text: profileMessage });
            } else {
                await client.sendMessage(message.key.remoteJid, { text: 'Nomor Anda tidak terdaftar sebagai driver atau tidak aktif.' });
            }
        } catch (error) {
            console.error('Error sending driver profile:', error);
            await client.sendMessage(message.key.remoteJid, { text: 'Maaf, terjadi kesalahan saat mengambil profil Anda.' });
        }
    }

    async sendOrderDetails(message, client, parts) {
        try {
            if (parts.length < 2) {
                await client.sendMessage(message.key.remoteJid, { 
                    text: '❌ Format salah!\n\nGunakan: /order <ID_Order>\nContoh: /order 70' 
                });
                return;
            }

            const orderId = parts[1];
            const waNumber = message.key.remoteJid.split('@')[0];

            // Validasi driver
            const driver = await this.getDriverByWaNumber(waNumber);
            if (!driver) {
                await client.sendMessage(message.key.remoteJid, { 
                    text: '❌ Anda tidak terdaftar sebagai driver atau tidak aktif.' 
                });
                return;
            }

            // Ambil detail order yang sudah diklaim
            const orderMessage = await this.orderProcessor.getClaimedOrderDetails(orderId, waNumber);
            await client.sendMessage(message.key.remoteJid, { text: orderMessage });

        } catch (error) {
            console.error('Error sending order details:', error);
            const errorMessage = error.message.includes('tidak ditemukan') || 
                               error.message.includes('tidak dapat diakses') ||
                               error.message.includes('diklaim oleh driver lain') ||
                               error.message.includes('belum diklaim') ||
                               error.message.includes('tidak valid')
                               ? error.message 
                               : '❌ Terjadi kesalahan saat mengambil detail order.';
            await client.sendMessage(message.key.remoteJid, { text: errorMessage });
        }
    }

    async confirmOrderCompleted(message, client, parts) {
        try {
            if (parts.length < 2) {
                await client.sendMessage(message.key.remoteJid, { 
                    text: '❌ Format salah!\n\nGunakan: /selesai <ID_Order>\nContoh: /selesai 70' 
                });
                return;
            }

            const orderId = parts[1];
            const waNumber = message.key.remoteJid.split('@')[0];

            // Konfirmasi order selesai
            const result = await this.orderProcessor.confirmOrderCompleted(orderId, waNumber);
            
            // PERBAIKAN: Invalidate cache order agar data terbaru terbaca
            this.orderProcessor.sheetsManager.invalidateCache('orders');
            
            // Ambil data driver untuk mendapatkan ID dan data terbaru
            const driver = await this.getDriverByWaNumber(waNumber);
            const driverId = driver ? driver.id.replace(/^#/, '') : '';
            
            // PERBAIKAN: Hitung statistik harian SETELAH order selesai diproses dan cache di-invalidate
            const dailyStats = await this.getDailyStatsForDriver(driverId);
            
            // Ambil pendapatan bulan ini dari sheet Data Driver (kolom M) - data terbaru
            const pendapatanBulanIni = driver ? driver.totalPendapatanBulanIni : 0;
            
            // Buat pesan lengkap dengan format yang diminta
            let saldoMessage = result.message;
            
            // Tambahkan statistik harian
            saldoMessage += `\n\n📊 *Statistik Hari Ini*\n` +
                           `📦 Total Order: ${dailyStats.totalOrders} order\n` +
                           `💵 Pendapatan Hari ini: Rp${new Intl.NumberFormat('id-ID').format(dailyStats.totalPendapatan)}\n` +
                           `💵 Pendapatan Bulan Ini: Rp${new Intl.NumberFormat('id-ID').format(pendapatanBulanIni)}`;
            
            // Tambahkan informasi saldo
            if (result.ongkirDipotong > 0) {
                saldoMessage += `\n\n💰 *Informasi Saldo*\n` +
                               `💸 Ongkir Order: Rp${new Intl.NumberFormat('id-ID').format(result.ongkirTotal)}\n` +
                               `💳 Potongan (15%): Rp${new Intl.NumberFormat('id-ID').format(result.ongkirDipotong)}\n` +
                               `💵 Saldo Baru: Rp${new Intl.NumberFormat('id-ID').format(result.saldoBaru)}`;
            } else {
                saldoMessage += `\n\n💰 *Informasi Saldo*\n` +
                               `💸 Ongkir Order: Rp${new Intl.NumberFormat('id-ID').format(result.ongkirTotal)}\n` +
                               `💳 Potongan: Tidak ada (ongkir Rp0)\n` +
                               `💵 Saldo Baru: Rp${new Intl.NumberFormat('id-ID').format(result.saldoBaru)}`;
            }
            
            // Tambahkan motivasi
            const motivasiList = [
                "💪 Kerja keras hari ini adalah kunci sukses esok hari",
                "🚀 Semangat, Setiap order mendekatkanmu ke target bulanan",
                "🙏 Jangan menyerah, rezeki tidak akan tertukar",
                "🎯 Terus ambil peluang, hasil tak akan mengkhianati usaha",
                "⏱️ Order berikutnya sudah menunggu — tetap semangat",
                "🛵 Setiap perjalanan dimulai dari satu order. Lanjutkan",
                "🥇 Jadilah driver terbaik versi dirimu sendiri",
                "🌞 Hari yang hebat dimulai dari order yang selesai",
                "📈 Konsisten hari ini, besar hasilnya nanti",
                "🧠 Skill bukan hanya di jalan, tapi juga di semangatmu!",
                "💡 Driver hebat bukan yang tercepat, tapi yang paling tekun!",
                "🥇 Langkah kecilmu hari ini adalah kemenangan besok!",
                "🌈 Kerja jujur, semangat tinggi — rezeki akan mengikuti!",
                "⛽ Semangat jangan habis sebelum bensin habis!",
                "🕒 Gunakan waktumu hari ini untuk hasil yang luar biasa besok!",
                "🧩 Setiap order adalah bagian penting dari perjalananmu!",
                "✨ Jangan lelah jadi baik, karena rezeki suka datang ke yang niat!",
                "🛣️ Perjalanan panjang dimulai dari niat yang besar!",
                "📊 Statistik harianmu bukan sekadar angka, tapi bukti kerja kerasmu!",
                "🎯 Target itu bukan untuk ditakuti, tapi untuk dikejar sampai dapat!",
                "🔑 Disiplin hari ini adalah kunci kebebasan besok!",
                "☕ Kalau lelah, rehat sebentar. Tapi jangan pernah berhenti!"
            ];

            const motivasi = motivasiList[Math.floor(Math.random() * motivasiList.length)];
            saldoMessage += `\n${motivasi}`;
            
            // Kirim konfirmasi lengkap ke driver
            await client.sendMessage(message.key.remoteJid, { text: saldoMessage });

            // Notifikasi ke grup admin telah dihilangkan sesuai permintaan

        } catch (error) {
            console.error('Error confirming order completed:', error);
            const errorMessage = error.message.includes('tidak ditemukan') || 
                               error.message.includes('tidak dapat') ||
                               error.message.includes('tidak valid') ||
                               error.message.includes('tidak cukup')
                               ? error.message 
                               : '❌ Terjadi kesalahan saat mengkonfirmasi order selesai.';
            await client.sendMessage(message.key.remoteJid, { text: errorMessage });
        }
    }

    async cancelOrder(message, client, parts) {
        try {
            if (parts.length < 3) {
                await client.sendMessage(message.key.remoteJid, { 
                    text: '❌ Format salah!\n\nGunakan: /batal <ID_Order> <alasan>\nContoh: /batal 70 Kendala teknis' 
                });
                return;
            }

            const orderId = parts[1];
            const reason = parts.slice(2).join(' ');
            const waNumber = message.key.remoteJid.split('@')[0];

            // Batal order dengan penghapusan pesan alamat
            const resultMessage = await this.orderProcessor.cancelOrderByDriver(orderId, waNumber, reason, client);
            
            // Kirim konfirmasi ke driver
            await client.sendMessage(message.key.remoteJid, { text: resultMessage });

            // Kirim notifikasi ke grup admin
            const driver = await this.getDriverByWaNumber(waNumber);
            const driverName = driver ? `${driver.id} ${driver.nama}` : 'Driver tidak dikenal';
            const adminNotification = `❌ *ORDER DIBATALKAN* ❌\n\n` +
                                    `*ID Order:* ${orderId}\n` +
                                    `*Driver:* ${driverName}\n` +
                                    `*Alasan:* ${reason}\n\n` +
                                    `Order telah dibatalkan dan dikembalikan ke antrian "Menunggu".\n` +
                                    `🔒 *Pesan alamat telah dihapus otomatis untuk menjaga privasi.*`;
            
            // Kirim ke grup admin (jika ada)
            if (config.whatsapp.groupId) {
                await client.sendMessage(config.whatsapp.groupId, { text: adminNotification });
            }

        } catch (error) {
            console.error('Error canceling order:', error);
            const errorMessage = error.message.includes('tidak ditemukan') || 
                               error.message.includes('tidak dapat') ||
                               error.message.includes('tidak valid')
                               ? error.message 
                               : '❌ Terjadi kesalahan saat membatalkan order.';
            await client.sendMessage(message.key.remoteJid, { text: errorMessage });
        }
    }

    async sendHelpMessage(message, client) {
        const helpMessage = `*🚗 BANTUAN PERINTAH DRIVER*

Berikut adalah daftar perintah yang tersedia untuk driver:

*PROFIL & INFORMASI*
• /profile - Lihat profil lengkap dan saldo Anda
• /help - Tampilkan pesan bantuan ini

*MANAJEMEN ORDER*
• /order <ID_Order> - Lihat detail lengkap order yang Anda klaim
• /selesai <ID_Order> - Konfirmasi order selesai (saldo akan dipotong)
• /batal <ID_Order> <alasan> - Batalkan order dengan alasan

*CONTOH PENGGUNAAN:*
• /order 70
• /selesai 70
• /batal 70 Kendala teknis

⚠️ *PENTING:*
- Hanya order yang Anda klaim yang dapat Anda kelola
- Setelah order selesai, saldo akan otomatis dipotong 15% dari ongkir
- Pembatalan order akan mengembalikan order ke antrian`;

        await client.sendMessage(message.key.remoteJid, { text: helpMessage });
    }

    /**
     * Mengambil data driver berdasarkan nomor WhatsApp.
     * Sekarang menggunakan sheetsManager melalui orderProcessor untuk konsistensi.
     * @param {string} waNumber Nomor WhatsApp tanpa @s.whatsapp.net
     * @returns {Promise<object|null>} Objek data driver atau null jika tidak ditemukan
     */
    async getDriverByWaNumber(waNumber) {
        try {
            // Gunakan sheetsManager dari orderProcessor yang sudah diinisialisasi
            const drivers = await this.orderProcessor.sheetsManager.getDrivers();
            const driverData = drivers.find(row => normalizeDriverId(String(row[3] || '').trim()) === normalizeDriverId(String(waNumber).trim()));
            
            if (!driverData) return null;
            
            // Mapping data ke object sesuai struktur kolom Data Driver
            // A=ID, B=Nama, C=Status, D=WA, E=Saldo, F=LastUpdate, G=OrderBulanIni, H=KomisiBulanIni, I=Rating, J=StatusPelanggaran, K=TanggalDaftar, L=TotalOrder, M=TotalPendapatanBulanIni
            return {
                id: driverData[0] || '',
                nama: driverData[1] || '',
                status: driverData[2] || '',
                wa: driverData[3] || '',
                saldo: parseFloat(String(driverData[4] || '0').replace(/[^\d.-]/g, '')) || 0,
                lastUpdate: driverData[5] || '',
                orderBulanIni: parseInt(driverData[6] || '0'),
                komisiBulanIni: parseFloat(String(driverData[7] || '0').replace(/[^\d.-]/g, '')) || 0,
                rating: driverData[8] || 'Belum ada rating',
                statusPelanggaran: driverData[9] || 'Tidak ada',
                tglDaftar: driverData[10] || '',
                totalOrder: parseInt(driverData[11] || '0'),
                totalPendapatanBulanIni: parseFloat(String(driverData[12] || '0').replace(/[^\d.-]/g, '')) || 0,
            };
        } catch (error) {
            console.error('Error getting driver by WA number:', error);
            return null;
        }
    }

    /**
     * Hitung statistik harian untuk driver tertentu
     * @param {string} driverId - ID driver (tanpa #)
     * @param {string} date - Tanggal dalam format DD/MM/YYYY
     * @returns {object} Statistik harian
     */
    async getDailyStatsForDriver(driverId, date = null) {
        try {
            if (!date) {
                date = new Date().toLocaleDateString('id-ID');
            }
            
            console.log(`[DAILY STATS] 🔄 Menghitung statistik untuk driver ${driverId} tanggal ${date}`);
            
            // PERBAIKAN: Force refresh data dari sheet tanpa cache
            const orders = await this.orderProcessor.sheetsManager.getOrders('Data Order Driver 1');
            console.log(`[DAILY STATS] 📦 Total order dari sheet: ${orders.length}`);
            
            // Debug: tampilkan semua order selesai oleh driver ini
            const allCompletedOrders = orders.filter(order => {
                const [id, , , ongkir, status, , assignedDriverId] = order;
                return status?.toLowerCase() === 'selesai' && assignedDriverId === driverId;
            });
            console.log(`[DAILY STATS] 📊 Total order selesai oleh driver ${driverId}: ${allCompletedOrders.length}`);
            
            // Filter order yang selesai hari ini oleh driver ini
            const dailyOrders = orders.filter(order => {
                const [id, , , ongkir, status, , assignedDriverId, claimTime] = order;
                
                // Cek apakah order selesai dan diklaim oleh driver ini
                if (status?.toLowerCase() !== 'selesai' || assignedDriverId !== driverId) {
                    return false;
                }
                
                // PERBAIKAN: Filter berdasarkan tanggal hari ini
                // Cek apakah order selesai hari ini berdasarkan waktu klaim
                if (!claimTime) {
                    // Jika tidak ada waktu klaim, anggap order untuk hari ini (fallback)
                    console.log(`[DAILY STATS] Order ${id} tidak memiliki waktu klaim, dianggap hari ini`);
                    return true;
                }
                
                // Parse waktu klaim untuk cek tanggal
                const claimDate = this.parseWaktuKlaim(claimTime);
                if (!claimDate) {
                    console.log(`[DAILY STATS] Order ${id} waktu klaim tidak valid: ${claimTime}`);
                    return false;
                }
                
                // Format tanggal order ke DD/MM/YYYY
                const orderDateString = `${claimDate.getDate()}/${claimDate.getMonth() + 1}/${claimDate.getFullYear()}`;
                
                // Bandingkan dengan tanggal yang diminta
                const isToday = orderDateString === date;
                
                if (isToday) {
                    console.log(`[DAILY STATS] Order ${id} selesai hari ini (${orderDateString}) - ongkir: Rp${parseInt(ongkir || 0).toLocaleString('id-ID')}`);
                } else {
                    console.log(`[DAILY STATS] Order ${id} selesai tanggal lain (${orderDateString} vs ${date})`);
                }
                
                return isToday;
            });
            
            const totalOrders = dailyOrders.length;
            const totalPendapatan = dailyOrders.reduce((sum, order) => sum + parseInt(order[3] || 0), 0);
            
            console.log(`[DAILY STATS] Driver ${driverId} hari ini (${date}): ${totalOrders} order, Rp${totalPendapatan.toLocaleString('id-ID')}`);
            
            // Debug: tampilkan detail order yang dihitung
            if (dailyOrders.length > 0) {
                console.log(`[DAILY STATS] 📋 Detail order yang dihitung:`);
                dailyOrders.forEach((order, index) => {
                    const [id, , , ongkir, status, , assignedDriverId, claimTime] = order;
                    console.log(`   ${index + 1}. Order ${id} - Rp${parseInt(ongkir || 0).toLocaleString('id-ID')} - ${claimTime || 'TIDAK ADA WAKTU KLAIM'}`);
                });
            }
            
            return { totalOrders, totalPendapatan };
        } catch (error) {
            console.error('Error menghitung statistik harian driver:', error);
            return { totalOrders: 0, totalPendapatan: 0 };
        }
    }

    /**
     * Hitung statistik bulanan untuk driver tertentu
     * @param {string} driverId - ID driver (tanpa #)
     * @param {number} month - Bulan (1-12)
     * @param {number} year - Tahun
     * @returns {object} Statistik bulanan
     */
    async getMonthlyStatsForDriver(driverId, month = null, year = null) {
        try {
            if (!month || !year) {
                const now = new Date();
                month = now.getMonth() + 1;
                year = now.getFullYear();
            }
            
            const orders = await this.orderProcessor.sheetsManager.getOrders('Data Order Driver 1');
            
            // Filter order yang selesai bulan ini oleh driver ini
            const monthlyOrders = orders.filter(order => {
                const [id, , , ongkir, status, , assignedDriverId, claimTime] = order;
                
                // Cek apakah order selesai dan diklaim oleh driver ini
                if (status?.toLowerCase() !== 'selesai' || assignedDriverId !== driverId) {
                    return false;
                }
                
                // Cek tanggal klaim
                if (!claimTime) return false;
                
                // Parse tanggal dari claim time
                const claimDate = this.parseWaktuKlaim(claimTime);
                if (!claimDate) return false;
                
                return claimDate.getMonth() + 1 === month && claimDate.getFullYear() === year;
            });
            
            const totalPendapatan = monthlyOrders.reduce((sum, order) => sum + parseInt(order[3] || 0), 0);
            
            return { totalPendapatan };
        } catch (error) {
            console.error('Error menghitung statistik bulanan driver:', error);
            return { totalPendapatan: 0 };
        }
    }

    /**
     * Parse waktu klaim dari string ke Date object
     * @param {string} str - Format "DD/MM/YYYY HH:mm:ss"
     * @returns {Date|null} Date object atau null jika gagal
     */
    parseWaktuKlaim(str) {
        if (!str) return null;
        const [datePart, timePart] = str.split(' ');
        if (!datePart || !timePart) return null;
        const [d, m, y] = datePart.split('/').map(Number);
        const [hh, mm, ss] = timePart.split(':').map(Number);
        if ([d, m, y, hh, mm, ss].some(isNaN)) return null;
        return new Date(y, m - 1, d, hh, mm, ss);
    }
}

module.exports = new DriverCommands(); 