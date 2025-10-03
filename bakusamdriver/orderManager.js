const config = require('./config');
const SheetsManager = require('./sheetsManager');
const sheetsManager = new SheetsManager();

/**
 * Kelas OrderManager bertanggung jawab untuk mengelola pengiriman order ke grup WhatsApp.
 * Ini termasuk tracking order yang sudah dikirim, interval pengiriman, dan format pesan.
 */
class OrderManager {
    constructor() {
        // Rolling system variables
        this.currentOrderIndex = 0;
        this.orderSendingInterval = null;
        this.lastOrderCount = 0;
        this.sentOrderIds = new Set(); // Track order IDs that have been sent
        
        // Konfigurasi interval (dalam milidetik)
        this.ORDER_SENDING_INTERVAL = 60000; // 1 menit (60 detik)
        this.INITIAL_DELAY = 2000; // 2 detik delay awal
    }

    /**
     * Inisialisasi OrderManager dengan instance sheetsManager yang sudah diinisialisasi
     * @param {SheetsManager} sheetsManagerInstance Instance SheetsManager yang sudah diinisialisasi
     */
    initialize(sheetsManagerInstance) {
        // Update instance sheetsManager dengan yang sudah diinisialisasi
        Object.assign(sheetsManager, sheetsManagerInstance);
        console.log('[OrderManager] ✅ Berhasil diinisialisasi dengan SheetsManager.');
    }

    /**
     * Reset order tracking variables
     * Hanya reset jika semua order habis (tidak ada yang menunggu)
     */
    resetOrderTracking() {
        this.currentOrderIndex = 0;
        this.lastOrderCount = 0;
        this.sentOrderIds.clear(); // Reset sent order tracking
        console.log('🔄 Order tracking variables telah direset (semua order habis)');
    }

    /**
     * Reset sent order tracking untuk order yang masih menunggu
     * Ini memungkinkan order yang masih status "Menunggu" untuk dikirim ulang
     */
    resetSentOrderTracking() {
        this.sentOrderIds.clear();
        console.log('🔄 Sent order tracking direset - order yang menunggu akan dikirim ulang');
    }

    /**
     * Reset order tracking jika semua order habis
     * @param {Array} orders Daftar order yang menunggu
     */
    resetIfAllOrdersClaimed(orders) {
        if (orders.length === 0) {
            this.resetOrderTracking();
            console.log('🔄 Reset tracking karena tidak ada order yang menunggu');
        }
    }

    /**
     * Clear order sending interval
     */
    clearOrderSendingInterval() {
        if (this.orderSendingInterval) {
            clearInterval(this.orderSendingInterval);
            this.orderSendingInterval = null;
            console.log('⏹️ Order sending interval dihentikan');
        }
    }

    /**
     * Setup interval untuk mengirim order secara berkala
     * @param {Object} sock Socket WhatsApp
     * @param {boolean} forceSend Paksa kirim meskipun tidak ada order baru
     */
    setupOrderSendingInterval(sock, forceSend = false) {
        // Clear interval yang sudah ada
        this.clearOrderSendingInterval();
        
        // Counter untuk tracking berapa kali interval berjalan
        let intervalCounter = 0;
        
        // Set interval baru
        this.orderSendingInterval = setInterval(async () => {
            try {
                intervalCounter++;
                
                // Setiap 5 interval (5 menit), kirim ulang semua order yang masih menunggu
                if (intervalCounter % 5 === 0) {
                    console.log('🔄 Interval ke-5: mengirim ulang semua order yang masih menunggu');
                    await this.sendOrdersToGroup(sock, true); // forceSend = true
                } else {
                    await this.sendOrdersToGroup(sock, false); // forceSend = false
                }
            } catch (error) {
                console.error('❌ Error dalam order sending interval:', error);
            }
        }, this.ORDER_SENDING_INTERVAL);
        
        console.log(`⏰ Order sending interval diatur untuk ${this.getOrderSendingInterval()} detik`);
        console.log(`🔄 Setiap 5 interval (${this.getOrderSendingInterval() * 5} detik) akan mengirim ulang order yang masih menunggu`);
    }

    /**
     * Kirim order ke grup WhatsApp
     * @param {Object} sock Socket WhatsApp
     * @param {boolean} forceSend Paksa kirim meskipun tidak ada order baru
     */
    async sendOrdersToGroup(sock, forceSend = false) {
        try {
            console.log('📊 Mengambil data order dari Google Sheets...');
            
            // Ambil data dari sheetsManager instance yang sudah dibuat
            const ordersData = await sheetsManager.getOrders('Data Order Driver 1');
            
            // Proses order menggunakan fungsi yang baru
            const validOrders = this.processOrdersFromSheets(ordersData);
            
            if (validOrders.length === 0) {
                console.log('🔄 Reset tracking karena tidak ada order yang menunggu');
                this.resetOrderTracking();
                return;
            }

            // Jika forceSend = true, kirim semua order yang menunggu (termasuk yang sudah pernah dikirim)
            let ordersToSend = validOrders;
            if (!forceSend) {
                // Filter order yang belum pernah dikirim
                ordersToSend = validOrders.filter(order => !this.sentOrderIds.has(order.id));
            } else {
                // Jika forceSend, reset tracking dan kirim semua order yang menunggu
                this.resetSentOrderTracking();
                console.log('🔄 Force send mode: semua order yang menunggu akan dikirim');
            }
            
            if (ordersToSend.length === 0 && !forceSend) {
                console.log('📭 Tidak ada order baru untuk dikirim');
                return;
            }

            // Kirim order ke grup
            for (const order of ordersToSend) {
                try {
                    const message = this.formatOrderMessage(order);
                    await sock.sendMessage(config.whatsapp.groupId, { text: message });
                    
                    // Tandai order sudah dikirim
                    this.sentOrderIds.add(order.id);
                    
                    console.log(`✅ Order ${order.id} berhasil dikirim ke grup`);
                    
                    // Delay antar pengiriman untuk menghindari spam
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    
                } catch (error) {
                    console.error(`❌ Error kirim order ${order.id}:`, error);
                }
            }
            
            console.log(`📤 Total ${ordersToSend.length} order berhasil dikirim ke grup`);
            
        } catch (error) {
            console.error('❌ Error dalam sendOrdersToGroup:', error);
        }
    }

    /**
     * Cari index order dengan ID terkecil
     * @param {Array} orders Daftar order
     * @returns {number} Index order dengan ID terkecil
     */
    findSmallestOrderIdIndex(orders) {
        if (orders.length === 0) return 0;
        
        let smallestId = parseInt(orders[0][0]) || 0;
        let smallestIndex = 0;
        
        for (let i = 1; i < orders.length; i++) {
            const orderId = parseInt(orders[i][0]) || 0;
            if (orderId < smallestId) {
                smallestId = orderId;
                smallestIndex = i;
            }
        }
        
        console.log(`🔍 Order dengan ID terkecil: ${smallestId} (index: ${smallestIndex})`);
        return smallestIndex;
    }

    /**
     * Dapatkan daftar order yang belum diklaim
     * @returns {Array} Daftar order
     */
    async getUnclaimedOrders() {
        try {
            console.log('📊 Mengambil data order dari Google Sheets...');
            
            // Gunakan sheetsManager instance yang sudah dibuat
            const orders = await sheetsManager.getOrders('Data Order Driver 1');
            
            console.log(`📋 Total orders dari sheets: ${orders.length}`);
            
            // Debug: log beberapa order pertama
            if (orders.length > 0) {
                console.log('🔍 Sample order data:', JSON.stringify(orders[0]));
            }
            
            let claimedCount = 0;
            let invalidCount = 0;
            
            const unclaimedOrders = orders.filter(order => {
                // Validasi data order - pastikan tidak kosong atau corrupt
                const [id, alamatInisial, alamatLengkap, ongkir, status, driverName, driverId] = order;
                
                // Skip jika data tidak valid
                if (!id || id.toString().trim() === '') {
                    console.log(`❌ Invalid order - Empty ID: ${JSON.stringify(order)}`);
                    invalidCount++;
                    return false;
                }
                
                if (!alamatInisial || alamatInisial.toString().trim() === '' || 
                    alamatInisial.toString().toLowerCase() === 'undefined') {
                    console.log(`❌ Invalid order - Empty/undefined alamat: ID=${id}, alamat="${alamatInisial}"`);
                    invalidCount++;
                    return false;
                }
                
                if (!ongkir || ongkir.toString().trim() === '' || 
                    ongkir.toString().toLowerCase() === 'undefined') {
                    console.log(`❌ Invalid order - Empty/undefined ongkir: ID=${id}, ongkir="${ongkir}"`);
                    invalidCount++;
                    return false;
                }
                
                // Cek status
                const statusLower = status?.toString().toLowerCase();
                const isUnclaimed = !statusLower || statusLower === 'menunggu';
                
                if (!isUnclaimed) {
                    claimedCount++;
                }
                
                return isUnclaimed;
            });
            
            // Tampilkan summary saja, bukan log individual
            if (claimedCount > 0) {
                console.log(`⏭️ Skipped ${claimedCount} claimed orders`);
            }
            if (invalidCount > 0) {
                console.log(`❌ Skipped ${invalidCount} invalid orders`);
            }
            
            console.log(`✅ Valid unclaimed orders found: ${unclaimedOrders.length}`);
            return unclaimedOrders;
            
        } catch (error) {
            console.error('❌ Error mendapatkan order:', error);
            return [];
        }
    }

    /**
     * Format pesan order untuk dikirim ke grup
     * @param {Object} order Object order dengan properti id, alamatInisial, alamatLengkap, ongkir, status
     * @returns {string} Pesan yang diformat
     */
    formatOrderMessage(order) {
        // Format pesan sesuai permintaan: hanya Kolom A (ID), B (Alamat Inisial), dan D (Ongkir)
        let message = `
Order Tersedia 📦
ID: ${order.id}
Alamat: ${order.alamatInisial}`;

        // Tambahkan catatan jika ada
        if (order.note1 && order.note1.trim() !== '') {
            message += `\n${order.note1}`;
        }
        if (order.note2 && order.note2.trim() !== '') {
            message += `\n${order.note2}`;
        }

        message += `
Ongkir 💰 : Rp ${order.ongkir.toLocaleString('id-ID')}

Ketik ${order.id} Untuk Ambil Order`;

        return message.trim();
    }

    /**
     * Format pesan alamat lengkap untuk driver
     * @param {string} orderId ID Order
     * @param {string} alamatLengkap Alamat lengkap
     * @returns {string} Pesan terformat
     */
    formatFullAddressMessage(orderId, alamatLengkap) {
        return `*DETAIL ORDER ${orderId}*\n\n` +
               `Alamat Lengkap:\n${alamatLengkap}\n\n` +
               `Silakan segera ambil order ini.`;
    }

    /**
     * Update interval pengiriman order
     * @param {number} intervalSeconds Interval dalam detik
     */
    updateOrderSendingInterval(intervalSeconds) {
        this.ORDER_SENDING_INTERVAL = intervalSeconds * 1000;
        console.log(`⏰ Order sending interval diubah menjadi ${intervalSeconds} detik`);
    }

    /**
     * Get current interval setting
     * @returns {number} Interval dalam detik
     */
    getOrderSendingInterval() {
        return this.ORDER_SENDING_INTERVAL / 1000;
    }

    /**
     * Memproses data order dari Google Sheets menjadi format yang lebih terstruktur
     * @param {Array} ordersData Data mentah dari Google Sheets
     * @returns {Array} Daftar order yang valid
     */
    processOrdersFromSheets(ordersData) {
        if (!ordersData || ordersData.length === 0) {
            console.log('Tidak ada data order untuk diproses.');
            return [];
        }
        
        console.log(`📋 Total baris dari sheets: ${ordersData.length}`);
        
        let invalidCount = 0;
        const validUnclaimedOrders = [];
        
        for (const orderRow of ordersData) {
            // Validasi 1: Pastikan baris memiliki struktur data yang cukup
            // Minimal harus ada ID, Alamat Inisial, Alamat Lengkap, Ongkir, dan Status (5 kolom)
            if (!orderRow || orderRow.length < 5) {
                if (orderRow && orderRow.length > 0 && orderRow[0]) {
                    // Hanya log jika baris tidak benar-benar kosong tapi tidak lengkap
                    console.log(`❌ Order tidak valid - Struktur data tidak lengkap (kurang dari 5 kolom): ID=${orderRow[0]}`);
                }
                invalidCount++;
                continue; // Lanjut ke baris berikutnya
            }

            const [id, alamatInisial, alamatLengkap, ongkir, status] = orderRow;

            // Validasi 2: Pastikan data penting tidak kosong atau 'undefined'
            if (!id || !alamatInisial || !ongkir) {
                console.log(`❌ Order tidak valid - Data penting kosong: ID=${id}`);
                invalidCount++;
                continue;
            }

            // Validasi 3: Hanya proses order dengan status "Menunggu"
            if (String(status || '').toLowerCase().trim() === 'menunggu') {
                validUnclaimedOrders.push({
                    id: String(id).trim(),
                    alamatInisial: String(alamatInisial).trim(),
                    alamatLengkap: String(alamatLengkap || '').trim(),
                    ongkir: parseInt(String(ongkir).replace(/[^\d]/g, '') || '0', 10),
                });
            }
        }
        
        if (invalidCount > 0) {
            console.log(`🗑️ Total ${invalidCount} baris tidak valid dilewati.`);
        }
        
        console.log(`✅ Ditemukan ${validUnclaimedOrders.length} order "Menunggu" yang valid.`);
        return validUnclaimedOrders;
    }

    /**
     * Reset sheet order harian - dipanggil setiap jam 12 malam
     * Memindahkan data hari sebelumnya ke arsip dan reset ID ke 1
     */
    async resetOrderSheet() {
        try {
            console.log('[OrderManager] 🔄 Memulai reset sheet order harian...');
            
            // Gunakan instance sheetsManager yang sudah dibuat
            // const sheetsManager = await ensureSheetsManagerInitialized();
            
            // 1. Ambil semua data order hari ini
            const allOrders = await sheetsManager.getOrders('Data Order Driver 1');
            
            if (allOrders.length === 0) {
                console.log('[OrderManager] ✅ Sheet kosong, tidak perlu reset');
                // Tetap tulis header jika sheet kosong
                const header = [
                  ['ID Order', 'Alamat Inisial', 'Alamat Lengkap', 'Ongkir', 'Status', 'Nama Driver', 'ID Driver', 'Waktu Klaim', 'Status Reminder', 'Note', 'Waktu Pembuatan', 'ID Pelanggan', 'Nama Customer', 'Whatsapp Customer']
                ];
                await sheetsManager.writeToSheet('Data Order Driver 1', header);
                return { success: true, message: 'Sheet sudah kosong, header ditulis ulang' };
            }
            
            // 2. Tambah kolom tanggal ke setiap order untuk tracking
            const today = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Makassar' });
            const ordersWithDate = allOrders.map(order => {
                // Tambah kolom tanggal di akhir (kolom L)
                return [...order, today];
            });
            
            console.log(`[OrderManager] 📁 Memindahkan ${allOrders.length} order ke sheet Arsip_Order`);
            
            // 3. Append data ke sheet arsip (tidak buat sheet baru)
            await sheetsManager.appendToSheet('Arsip_Order', ordersWithDate);
            
            // 4. Kosongkan sheet "Data Order Driver 1"
            await sheetsManager.clearSheet('Data Order Driver 1');
            
            // 5. Tulis header ulang sesuai format baru
            const header = [
              ['ID Order', 'Alamat Inisial', 'Alamat Lengkap', 'Ongkir', 'Status', 'Nama Driver', 'ID Driver', 'Waktu Klaim', 'Status Reminder', 'Note', 'Waktu Pembuatan', 'ID Pelanggan', 'Nama Customer', 'Whatsapp Customer']
            ];
            await sheetsManager.writeToSheet('Data Order Driver 1', header);
            
            // 6. Reset ID counter ke 1
            await sheetsManager.resetOrderId();
            
            console.log(`[OrderManager] ✅ Reset berhasil! ${allOrders.length} order dipindah ke Arsip_Order`);
            
            return { 
                success: true, 
                message: `Reset berhasil. ${allOrders.length} order dipindah ke Arsip_Order`,
                archivedOrders: allOrders.length,
                archiveSheet: 'Arsip_Order'
            };
            
        } catch (error) {
            console.error('[OrderManager] ❌ Error saat reset sheet:', error);
            return { 
                success: false, 
                message: `Gagal reset sheet: ${error.message}` 
            };
        }
    }
}

module.exports = new OrderManager(); 