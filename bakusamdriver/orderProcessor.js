const config = require('./config');
const SheetsManager = require('./sheetsManager');
const sheetsManager = new SheetsManager();

// Tambahkan cache sederhana untuk orders dan drivers
let ordersCache = null;
let ordersCacheTime = 0;
let driversCache = null;
let driversCacheTime = 0;
const CACHE_TTL = 5000; // Kurangi dari 15 detik ke 5 detik untuk response lebih cepat

// Tambahkan di paling atas
const { normalizeDriverId } = require('./utils');

async function getOrdersCached() {
    const now = Date.now();
    if (ordersCache && (now - ordersCacheTime < CACHE_TTL)) {
        return ordersCache;
    }
    ordersCache = await sheetsManager.getOrders('Data Order Driver 1');
    ordersCacheTime = now;
    return ordersCache;
}

async function getDriversCached() {
    const now = Date.now();
    if (driversCache && (now - driversCacheTime < CACHE_TTL)) {
        return driversCache;
    }
    driversCache = await sheetsManager.getDrivers();
    driversCacheTime = now;
    return driversCache;
}

// Setelah update order, refresh cache agar data terbaru langsung terbaca
async function refreshOrderCache() {
    ordersCache = await sheetsManager.getOrders('Data Order Driver 1');
    ordersCacheTime = Date.now();
}
async function refreshDriverCache() {
    driversCache = await sheetsManager.getDrivers();
    driversCacheTime = Date.now();
}

class OrderProcessor {
    constructor() {
        this.sentOrders = new Set();
        this.claimingOrders = new Set();
        this.driverClaimHistory = new Map();
        this._driversCache = null;
        this._driversCacheTime = 0;
        this.processingClaims = new Set(); // Tambah lock untuk mencegah race condition
        this.sentAddressMessages = new Map(); // Track pesan alamat yang dikirim ke driver
        this.addressMessages = new Map(); // Track pesan alamat yang akan dihapus nanti saat order dibatalkan
    }

    /**
     * Inisialisasi OrderProcessor dengan instance sheets.
     * Harus dipanggil dari luar setelah sheets API siap.
     * @param {google.sheets} sheetsInstance
     */
    initialize(sheetsInstance) {
        sheetsManager.setSheetsInstance(sheetsInstance);
        this.sheetsManager = sheetsManager; // Simpan instance untuk akses internal
        console.log('[OrderProcessor] ✅ Berhasil diinisialisasi dengan SheetsManager.');
    }

    /**
     * Format pesan alamat lengkap untuk driver
     * @param {string} orderId ID Order
     * @returns {string} Pesan terformat
     */
    async formatFullAddressMessage(orderId) {
        try {
            const fullAddress = await this.getFullAddress(orderId);
            if (!fullAddress) {
                return `❌ Alamat lengkap untuk order ${orderId} tidak ditemukan.`;
            }
            
            return `📍 *ALAMAT LENGKAP ORDER ${orderId}*\n\n${fullAddress}`;
        } catch (error) {
            console.error('Error format alamat lengkap:', error);
            return `❌ Gagal mengambil alamat lengkap order ${orderId}.`;
        }
    }

    /**
     * Format pesan notifikasi klaim berhasil
     * @param {string} orderId ID Order
     * @param {string} driverId ID Driver
     * @param {string} driverName Nama Driver
     * @returns {string} Pesan terformat
     */
    formatClaimSuccessMessage(orderId, driverId, driverName) {
        return `✅ Order ${orderId} berhasil diklaim oleh #${driverId} ${driverName}`;
    }

    /**
     * Dapatkan daftar order yang masih menunggu
     * @returns {Array} Daftar order
     */
    async getWaitingOrders() {
        try {
            const response = await this.sheetsManager.getOrders('Data Order Driver 1');

            const orders = response.filter(order => {
                const status = order[4];
                // Hanya ambil order yang statusnya 'Menunggu'
                return status === 'Menunggu';
            });

            return orders;
        } catch (error) {
            console.error('Error mendapatkan order:', error);
            return [];
        }
    }

    /**
     * Cek apakah order sudah diklaim
     * @param {string} orderId ID Order
     * @returns {Object} Status klaim dan info driver jika sudah diklaim
     */
    async isOrderClaimed(orderId) {
        // Cek hanya di sheet aktif (Data Order Driver 1)
        const orders = await this.sheetsManager.getOrders('Data Order Driver 1');
        const order = orders.find(o => String(o[0]).trim() === String(orderId).trim());
        
        if (order) {
             const [ , , , , status, existingDriverName, existingDriverId ] = order;
             if (status?.toLowerCase() === 'diklaim' && existingDriverName && existingDriverId) {
                 return { isClaimed: true, driverName: existingDriverName, driverId: existingDriverId };
             }
        }
        
        return { isClaimed: false };
    }

    /**
     * Cek rate limiting untuk driver
     * @param {string} driverId ID Driver
     * @returns {boolean} Apakah driver bisa klaim order
     */
    checkDriverRateLimit(driverId) {
        const now = Date.now();
        const timeWindow = 5 * 60 * 1000; // 5 menit
        const maxClaims = 3; // Maksimal 3 klaim dalam 5 menit
        
        if (!this.driverClaimHistory.has(driverId)) {
            this.driverClaimHistory.set(driverId, []);
        }
        
        const claims = this.driverClaimHistory.get(driverId);
        
        // Hapus klaim yang sudah lewat dari time window
        const recentClaims = claims.filter(timestamp => now - timestamp < timeWindow);
        this.driverClaimHistory.set(driverId, recentClaims);
        
        // Cek apakah masih bisa klaim
        if (recentClaims.length >= maxClaims) {
            return false;
        }
        
        return true;
    }

    /**
     * Catat klaim order untuk rate limiting
     * @param {string} driverId ID Driver
     */
    recordDriverClaim(driverId) {
        const now = Date.now();
        if (!this.driverClaimHistory.has(driverId)) {
            this.driverClaimHistory.set(driverId, []);
        }
        
        const claims = this.driverClaimHistory.get(driverId);
        claims.push(now);
        this.driverClaimHistory.set(driverId, claims);
    }

    /**
     * Update status order dengan optimasi untuk response time yang lebih cepat
     * @param {string} orderId ID Order
     * @param {string} driverJid Nomor WhatsApp driver
     * @param {string} status Status baru
     */
    async updateOrderStatus(orderId, driverJid, status) {
        const startTime = Date.now(); // Tambah timing untuk monitoring
        
        // Normalisasi driverId
        driverJid = String(driverJid).replace(/@s.whatsapp.net$/, '').trim();
        
        // PERBAIKAN: Lock berdasarkan orderId saja untuk mencegah race condition yang lebih ketat
        if (this.processingClaims.has(orderId)) {
            throw new Error(`⚠️ Order ${orderId} sedang dalam proses klaim oleh driver lain. Silakan tunggu beberapa detik.`);
        }
        
        this.processingClaims.add(orderId);
        
        try {
            // OPTIMASI: Ambil data dari cache dengan timeout
            const cacheStartTime = Date.now();
            const [orders, drivers] = await Promise.all([
                getOrdersCached(),
                getDriversCached()
            ]);
            const cacheTime = Date.now() - cacheStartTime;
            
            // Validasi order dengan optimasi
            const order = orders.find(o => String(o[0]).trim() === String(orderId).trim());
            if (!order) {
                throw new Error('Order tidak ditemukan di sheet Data Order Driver 1');
            }
            
            const [ , , , , currentStatus, existingDriverName, existingDriverId ] = order;
            
            // PERBAIKAN: Cek status order lagi setelah lock untuk memastikan tidak berubah
            if (currentStatus?.toLowerCase() === 'diklaim' && existingDriverName && existingDriverId) {
                throw new Error(`Order sudah diklaim oleh #${existingDriverId} ${existingDriverName}`);
            }

            // Cek apakah order sudah selesai atau dibatalkan
            if (currentStatus?.toLowerCase() === 'selesai') {
                throw new Error(`Order sudah selesai dan tidak bisa diklaim lagi`);
            }
            
            if (currentStatus?.toLowerCase() === 'dibatalkan') {
                throw new Error(`Order sudah dibatalkan dan tidak bisa diklaim`);
            }
            
            // Cek apakah order masih menunggu
            if (currentStatus?.toLowerCase() !== 'menunggu') {
                throw new Error(`Order tidak dapat diklaim karena status: ${currentStatus}`);
            }

            // OPTIMASI: Validasi driver dalam 1 operasi dengan cache
            const driver = drivers.find(d => 
                String(d[3] || '').trim() === driverJid && 
                String(d[2] || '').toLowerCase().trim() === 'aktif'
            );
            
            if (!driver) {
                throw new Error('❌ Driver tidak valid atau tidak aktif');
            }

            // Cek saldo minimum
            const saldo = parseFloat(String(driver[4] || '0').replace(/[^\d.-]/g, '')) || 0;
            if (saldo < 10000) {
                throw new Error(`❌ Saldo tidak cukup. Saldo minimal: Rp10.000, Saldo Anda: Rp${saldo.toLocaleString('id-ID')}`);
            }

            // OPTIMASI: Cek order aktif dengan cache yang sudah ada
            const driverIdForOrder = String(driver[0]).trim().toLowerCase();
            const driverWa = String(driver[3]).trim();
            
            const activeOrders = orders.filter(o => {
                const orderDriverId = String(o[6] || '').trim().toLowerCase();
                const orderStatus = (o[4] || '').toLowerCase();
                return (orderDriverId === driverIdForOrder || orderDriverId === driverWa.toLowerCase()) && 
                       orderStatus !== 'selesai' && orderStatus !== 'dibatalkan';
            });

            // Validasi batas maksimal order aktif
            if (activeOrders.length >= 3) {
                // Kirim notifikasi ke grup jika groupId tersedia
                if (config.whatsapp && config.whatsapp.groupId && global.sock) {
                    const notif = `#${driver[0]} ${driver[1]}\n⚠️ Anda sudah memiliki ${activeOrders.length} order aktif. Silakan selesaikan order yang ada terlebih dahulu sebelum mengambil order baru.`;
                    try {
                        await global.sock.sendMessage(config.whatsapp.groupId, { text: notif });
                    } catch (e) {
                        console.error('[OrderProcessor] Gagal kirim notifikasi ke grup:', e.message);
                    }
                }
                throw new Error(`⚠️ Anda sudah memiliki ${activeOrders.length} order aktif. Silakan selesaikan order yang ada terlebih dahulu sebelum mengambil order baru.`);
            }
            
            const rowIndex = orders.findIndex(o => String(o[0]).trim() === String(orderId).trim());
            const driverName = driver[1];
            const driverCode = driver[0].replace(/^#/, '');

            // OPTIMASI: Update order ke sheet dengan timeout
            const updateStartTime = Date.now();
            await sheetsManager.updateClaimedOrder('Data Order Driver 1', rowIndex + 2, status, driverName, driverCode);
            const updateTime = Date.now() - updateStartTime;
            
            // OPTIMASI: Refresh cache setelah update
            await refreshOrderCache();
            
            // Catat klaim untuk rate limiting
            this.recordDriverClaim(driverJid);
            
            const totalTime = Date.now() - startTime;
            console.log(`[PERFORMANCE] Order ${orderId} klaim: Cache=${cacheTime}ms, Update=${updateTime}ms, Total=${totalTime}ms`);
            console.log(`[SUCCESS] Order ${orderId} berhasil diklaim oleh #${driverCode} ${driverName}`);
            return `✅ Order ${orderId} berhasil diklaim oleh #${driverCode} ${driverName}`;
            
        } finally {
            // Hapus lock setelah selesai
            this.processingClaims.delete(orderId);
        }
    }

    /**
     * Dapatkan alamat lengkap order
     * @param {string} orderId ID Order
     * @returns {string} Alamat lengkap
     */
    async getFullAddress(orderId) {
        try {
            const response = await sheetsManager.getOrders('Data Order Driver 1');
            const order = response.find(order => order[0] === orderId);
            return order?.[2] || ''; // Kolom C adalah alamat lengkap
        } catch (error) {
            console.error('Error mendapatkan alamat lengkap:', error);
            return '';
        }
    }

    /**
     * Validasi driver dengan optimasi
     * @param {string} driverJid Nomor WhatsApp driver (tanpa @s.whatsapp.net)
     * @returns {boolean} Status validasi
     */
    async validateDriver(driverJid) {
        driverJid = String(driverJid).replace(/@s.whatsapp.net$/, '').trim();
        
        // Gunakan cache jika sudah ada data driver
        if (!this._driversCache || Date.now() - this._driversCacheTime > 30000) { // Cache 30 detik
            this._driversCache = await this.sheetsManager.getDrivers();
            this._driversCacheTime = Date.now();
        }
        
        const driver = this._driversCache.find(d => String(d[3] || '').trim() === driverJid);
        return driver && String(driver[2] || '').toLowerCase().trim() === 'aktif';
    }

    /**
     * Dapatkan order baru yang belum pernah dikirim
     * @returns {Array} Daftar order baru
     */
    async getNewOrders() {
        // Hanya bot ini yang mengirim order, jadi hanya dari 'Data Order Driver 1'
        const orders = await sheetsManager.getOrders('Data Order Driver 1');
        const newOrders = orders.filter(order => {
            const orderId = order[0];
            const status = order[4];
            return status === 'Menunggu' && !this.sentOrders.has(orderId);
        });
        newOrders.forEach(order => this.sentOrders.add(order[0]));
        return newOrders;
    }

    /**
     * Reset daftar order yang sudah dikirim
     * Digunakan saat bot restart
     */
    resetSentOrders() {
        this.sentOrders.clear();
        this.claimingOrders.clear();
        this.driverClaimHistory.clear();
        console.log('[INFO] Semua tracking data telah direset');
    }

    /**
     * Cari ID kosong berurutan di sheet
     * @returns {string} ID kosong berikutnya
     */
    async findNextAvailableId() {
        try {
            const response = await sheetsManager.getOrders('Data Order Driver 1');
            
            const existingIds = response
                .map(row => row[0])
                .filter(id => id && !isNaN(parseInt(id)))
                .map(id => parseInt(id))
                .sort((a, b) => a - b);
            
            // Jika tidak ada ID, mulai dari 1
            if (existingIds.length === 0) {
                return '1';
            }
            
            // Cari ID kosong berurutan
            let nextId = 1;
            for (const id of existingIds) {
                if (id > nextId) {
                    // Ada gap, gunakan ID ini
                    return nextId.toString();
                }
                nextId = id + 1;
            }
            
            // Jika tidak ada gap, gunakan ID berikutnya
            return nextId.toString();
            
        } catch (error) {
            console.error('[ORDER PROCESSOR] Error mencari ID kosong:', error);
            // Fallback ke timestamp jika error
            return Date.now().toString();
        }
    }

    /**
     * Tambah order baru ke Google Sheets dengan ID berurutan
     * @param {string} alamat Alamat order
     * @param {string} detail Detail order
     * @param {string} ongkir Ongkir order
     * @returns {string} ID order baru
     */
    async addOrder(alamat, detail, ongkir) {
        try {
            // Validasi input
            if (!alamat || !detail || !ongkir) {
                throw new Error('Alamat, detail, dan ongkir harus diisi');
            }

            const ongkirNum = parseInt(ongkir);
            if (isNaN(ongkirNum) || ongkirNum <= 0) {
                throw new Error('Ongkir harus berupa angka positif');
            }

            // Generate ID order
            const orderId = await this.findNextAvailableId();
            const status = 'Menunggu';

            // Cari baris kosong terakhir
            const response = await sheetsManager.getOrders('Data Order Driver 1');
            const nextRow = response.length + 2; // Baris berikutnya (1-indexed)
            
            // Siapkan data untuk ditulis - pastikan format yang benar
            // Tambahkan waktu pembuatan (WITA) di kolom ke-11
            const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Makassar' }));
            const waktuPembuatan = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth()+1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
            let values = [orderId, alamat.trim(), detail.trim(), ongkirNum.toString(), status, '', '', '', '', '', waktuPembuatan];
            // Extend values sampai 14 kolom (A-N)
            while (values.length < 14) {
                values.push('');
            }
            // Tulis ke Google Sheets
            await sheetsManager.updateOrders('Data Order Driver 1', nextRow, values);
            
            console.log(`[ORDER PROCESSOR] ✅ Order ID ${orderId} berhasil ditambahkan`);
            return orderId;

        } catch (error) {
            console.error('[ORDER PROCESSOR] Error menambah order:', error);
            throw error;
        }
    }

    /**
     * Hapus order dari Google Sheets
     * @param {string} orderId ID Order yang akan dihapus
     * @returns {boolean} Status berhasil/tidak
     */
    async deleteOrder(orderId) {
        try {
            // Cari baris order yang akan dihapus
            const response = await sheetsManager.getOrders('Data Order Driver 1');
            
            const rowIndex = response.findIndex(order => String(order[0]).trim() === String(orderId).trim());
            
            if (rowIndex === -1) {
                throw new Error(`Order dengan ID ${orderId} tidak ditemukan`);
            }

            // Baris di sheet = rowIndex + 2 (karena mulai dari A2)
            const actualRow = rowIndex + 2;
            
            // Hapus baris dengan menggeser data ke atas
            await sheetsManager.deleteOrder('Data Order Driver 1', actualRow - 1); // 0-indexed
            
            console.log(`[ORDER PROCESSOR] ✅ Order ID ${orderId} berhasil dihapus`);
            return true;

        } catch (error) {
            console.error('[ORDER PROCESSOR] Error menghapus order:', error);
            throw error;
        }
    }

    /**
     * Top up saldo driver oleh admin
     * @param {string} driverId ID Driver (e.g., '#007')
     * @param {number} amount Jumlah top up
     * @returns {object} Hasil operasi
     */
    async topupDriver(driverId, amount) {
        const drivers = await sheetsManager.getDrivers();
        const driverIndex = drivers.findIndex(d => String(d[0]).trim() === String(driverId).trim());
        if (driverIndex === -1) throw new Error(`Driver dengan ID ${driverId} tidak ditemukan.`);
        
        const driverData = drivers[driverIndex];
        if (String(driverData[2] || '').toLowerCase().trim() !== 'aktif') throw new Error(`Driver ${driverId} tidak aktif.`);

        const oldBalance = parseFloat(String(driverData[4] || '0').replace(/[^\d.-]/g, '')) || 0;
        const newBalance = oldBalance + amount;

        await sheetsManager.updateDriverBalance(driverIndex + 2, newBalance);
        await this.logSaldoTransaction(driverId, 'TOP UP ADMIN', amount, oldBalance, newBalance);

        return { success: true, newBalance };
    }

    /**
     * Mengambil saldo driver berdasarkan ID.
     * @param {string} driverId ID Driver (e.g., '#007')
     * @returns {number|null} Saldo driver atau null jika tidak ditemukan.
     */
    async getDriverSaldo(driverId) {
        const drivers = await sheetsManager.getDrivers();
        const driver = drivers.find(d => String(d[0]).trim() === String(driverId).trim());
        if (driver) {
            return parseFloat(String(driver[4] || '0').replace(/[^\d.-]/g, '')) || 0;
        }
        return null;
    }

    /**
     * Mencatat transaksi saldo ke sheet 'History_Saldo'.
     * @param {string} driverId ID Driver
     * @param {string} type Jenis transaksi (e.g., 'TOP UP', 'ORDER_FEE')
     * @param {number} amount Jumlah transaksi
     * @param {number} oldBalance Saldo sebelum
     * @param {number} newBalance Saldo sesudah
     */
    async logSaldoTransaction(driverId, type, amount, oldBalance, newBalance, orderId = '', ongkirOrder = '') {
        const timestamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });
        const values = [[timestamp, driverId, type, amount, oldBalance, newBalance, orderId, ongkirOrder]];
        await sheetsManager.logSaldoTransaction(values);
    }

    /**
     * Format pesan order untuk driver dengan informasi lengkap
     * @param {string} orderId ID Order
     * @param {string} driverId ID Driver
     * @returns {string} Pesan terformat untuk driver
     */
    async formatOrderForDriver(orderId, driverId) {
        try {
            const response = await sheetsManager.getOrders('Data Order Driver 1');
            const order = response.find(order => order[0] === orderId);
            
            if (!order) {
                throw new Error(`Order ${orderId} tidak ditemukan`);
            }

            const [id, alamatInisial, alamatLengkap, ongkir, status] = order;
            
            if (status !== 'Menunggu') {
                throw new Error(`Order ${orderId} sudah tidak tersedia`);
            }

            const message = `📦 *ORDER BARU* 📦\n\n` +
                `🆔 *ID Order:* ${id}\n` +
                `📍 *Tujuan:* ${alamatInisial}\n` +
                `📝 *Detail:* ${alamatLengkap}\n` +
                `💰 *Ongkir:* Rp${parseInt(ongkir || 0).toLocaleString('id-ID')}\n\n` +
                `💬 *Untuk mengklaim order ini, ketik:*\n` +
                `\`/klaim ${id}\``;

            return message;

        } catch (error) {
            console.error('Error format order untuk driver:', error);
            throw error;
        }
    }

    /**
     * Dapatkan detail order yang sudah diklaim oleh driver tertentu
     * @param {string} orderId ID Order
     * @param {string} driverId ID Driver (nomor WA)
     * @returns {string} Pesan detail order
     */
    async getClaimedOrderDetails(orderId, driverId) {
        try {
            // Cek hanya di sheet aktif (Data Order Driver 1)
            const orders = await sheetsManager.getOrders('Data Order Driver 1');
            const order = orders.find(o => String(o[0]).trim() === String(orderId).trim());
            
            if (!order) {
                throw new Error(`Order ${orderId} tidak ditemukan`);
            }

            const [id, alamatInisial, alamatLengkap, ongkir, status, existingDriverName, assignedDriverId] = order;
            
            if (status?.toLowerCase() !== 'diklaim') {
                throw new Error(`Order ${orderId} belum diklaim atau sudah selesai`);
            }

            // Validasi bahwa order diklaim oleh driver yang bersangkutan
            const drivers = await sheetsManager.getDrivers();
            const driver = drivers.find(d => normalizeDriverId(d[0]) === normalizeDriverId(assignedDriverId));
            
            if (!driver) {
                throw new Error(`Order ${orderId} tidak dapat diakses`);
            }
            
            const driverCode = driver[0];
            const driverNameFromDB = driver[1];
            
            // Cek apakah driver yang meminta adalah driver yang mengklaim
            const requestingDriver = drivers.find(d => String(d[3] || '').trim() === String(driverId).trim());
            if (!requestingDriver) {
                throw new Error('Driver tidak valid atau tidak aktif');
            }
            
            const requestingDriverCode = requestingDriver[0].replace(/^#/, '');
            if (requestingDriverCode !== String(assignedDriverId || '').trim()) {
                throw new Error(`Order ${orderId} diklaim oleh driver lain (#${assignedDriverId} ${driverNameFromDB})`);
            }

            const message = `📦 *DETAIL ORDER YANG DIKLAIM* 📦\n\n` +
                `🆔 *ID Order:* ${id}\n` +
                `📍 *Tujuan:* ${alamatInisial}\n` +
                `📝 *Detail:* ${alamatLengkap}\n` +
                `💰 *Ongkir:* Rp${parseInt(ongkir || 0).toLocaleString('id-ID')}\n` +
                `👤 *Driver:* ${driverCode} ${driverNameFromDB}\n` +
                `📊 *Status:* ${status}\n\n` +
                `💬 *Perintah yang tersedia:*\n` +
                `• /selesai ${id} - Konfirmasi order selesai\n` +
                `• /batal ${id} <alasan> - Batalkan order`;

            return message;

        } catch (error) {
            console.error('Error mendapatkan detail order yang diklaim:', error);
            throw error;
        }
    }

    /**
     * Konfirmasi order selesai oleh driver
     * @param {string} orderId ID Order
     * @param {string} driverId ID Driver (nomor WA)
     * @returns {object} Hasil operasi
     */
    async confirmOrderCompleted(orderId, driverId) {
        try {
            console.log(`[CONFIRM ORDER] 🔍 Validasi driver dengan WA: ${driverId}`);
            
            // Validasi driver menggunakan fungsi baru yang efisien
            const driverData = await sheetsManager.getDriverByWaNumber(driverId);
            if (!driverData) {
                console.log(`[CONFIRM ORDER] ❌ Driver dengan WA ${driverId} tidak ditemukan`);
                throw new Error('❌ Driver tidak valid atau tidak aktif');
            }
            // driverData: [ID, Nama, Status, WA, ...]
            if (String(driverData[2] || '').toLowerCase() !== 'aktif') {
                console.log(`[CONFIRM ORDER] ❌ Driver ${driverData[0]} ${driverData[1]} tidak aktif (status: ${driverData[2]})`);
                throw new Error('❌ Driver tidak valid atau tidak aktif');
            }
            console.log(`[CONFIRM ORDER] ✅ Driver valid: ${driverData[0]} ${driverData[1]} (status: ${driverData[2]})`);

            // Ambil data order dari sheet utama
            const response = await sheetsManager.getOrders('Data Order Driver 1');
            const orderIndex = response.findIndex(order => order[0] === orderId);

            if (orderIndex === -1) {
                throw new Error(`❌ Order ${orderId} tidak ditemukan`);
            }
            
            const order = response[orderIndex];
            const [id, , , ongkir, status, , assignedDriverId] = order;

            // Validasi order sudah diklaim oleh driver yang bersangkutan
            if (status !== 'Diklaim') {
                throw new Error(`❌ Order ${orderId} belum diklaim atau sudah selesai`);
            }

            if (assignedDriverId !== String(driverData[0]).replace(/^#/, '')) {
                throw new Error(`❌ Order ${orderId} diklaim oleh driver lain`);
            }

            // Update status order menjadi "Selesai"
            const sheetRow = orderIndex + 2;
            await sheetsManager.updateOrderStatus('Data Order Driver 1', sheetRow, 'Selesai');
            
            // PERBAIKAN: Invalidate cache order agar data terbaru terbaca
            await refreshOrderCache();
            console.log(`[CONFIRM ORDER] ✅ Status Order ${orderId} diupdate menjadi 'Selesai'`);
            console.log(`[CONFIRM ORDER] 🔄 Cache order di-invalidate`);
            
            // Potong saldo driver (15% dari ongkir)
            const ongkirAmount = parseInt(ongkir || 0);
            const potonganAmount = ongkirAmount > 0 ? Math.round(ongkirAmount * 0.15) : 0;
            
            if (potonganAmount > 0) {
                const currentSaldo = parseFloat(String(driverData[4] || '0').replace(/[^\d.-]/g, '')) || 0;
                if (currentSaldo >= potonganAmount) {
                    const newSaldo = currentSaldo - potonganAmount;
                    
                    // PERBAIKAN: Cari driver row dengan multiple approach
                    const drivers = await sheetsManager.getDrivers();
                    console.log(`[CONFIRM ORDER] 🔍 Mencari driver row untuk WA: ${driverData[3]}`);
                    console.log(`[CONFIRM ORDER] 🔍 Driver ID: ${driverData[0]}, Nama: ${driverData[1]}`);
                    
                    // Coba cari dengan WA number
                    let driverRowIndex = drivers.findIndex(d => String(d[3] || '').trim() === String(driverData[3]).trim());
                    
                    // Jika tidak ditemukan, coba cari dengan driver ID
                    if (driverRowIndex === -1) {
                        driverRowIndex = drivers.findIndex(d => String(d[0] || '').trim() === String(driverData[0]).trim());
                    }
                    
                    // Jika masih tidak ditemukan, coba cari dengan driver ID tanpa #
                    if (driverRowIndex === -1) {
                        const cleanDriverId = String(driverData[0]).replace(/^#+/, '');
                        driverRowIndex = drivers.findIndex(d => String(d[0] || '').replace(/^#+/, '').trim() === cleanDriverId.trim());
                    }
                    
                    console.log(`[CONFIRM ORDER] 🔍 Driver row index: ${driverRowIndex}`);
                    
                    if (driverRowIndex !== -1) {
                        console.log(`[CONFIRM ORDER] ✅ Driver row ditemukan di baris ${driverRowIndex + 2}`);
                        console.log(`[CONFIRM ORDER] 💰 Update saldo: Rp${currentSaldo.toLocaleString('id-ID')} → Rp${newSaldo.toLocaleString('id-ID')}`);
                        
                        await sheetsManager.updateDriverBalance(driverRowIndex + 2, newSaldo);
                        await this.logSaldoTransaction(driverData[0], 'ORDER_FEE', -potonganAmount, currentSaldo, newSaldo, id, ongkirAmount);
                        console.log(`[CONFIRM ORDER] 💰 Saldo driver ${driverData[0]} dipotong Rp${potonganAmount.toLocaleString('id-ID')} untuk order ${orderId}`);
                    } else {
                        console.log(`[ERROR] Driver row tidak ditemukan untuk update saldo`);
                        console.log(`[ERROR] Driver WA: ${driverData[3]}`);
                        console.log(`[ERROR] Driver ID: ${driverData[0]}`);
                        console.log(`[ERROR] Total drivers: ${drivers.length}`);
                        
                        // Fallback: coba update dengan driver ID langsung
                        try {
                            const driverIdForUpdate = String(driverData[0]).replace(/^#+/, '');
                            console.log(`[CONFIRM ORDER] 🔄 Fallback: Update dengan driver ID ${driverIdForUpdate}`);
                            
                            // Cari row berdasarkan driver ID
                            const fallbackIndex = drivers.findIndex(d => {
                                const sheetDriverId = String(d[0] || '').replace(/^#+/, '').trim();
                                return sheetDriverId === driverIdForUpdate.trim();
                            });
                            
                            if (fallbackIndex !== -1) {
                                console.log(`[CONFIRM ORDER] ✅ Fallback berhasil, update di baris ${fallbackIndex + 2}`);
                                await sheetsManager.updateDriverBalance(fallbackIndex + 2, newSaldo);
                                await this.logSaldoTransaction(driverData[0], 'ORDER_FEE', -potonganAmount, currentSaldo, newSaldo, id, ongkirAmount);
                                console.log(`[CONFIRM ORDER] 💰 Saldo driver ${driverData[0]} dipotong Rp${potonganAmount.toLocaleString('id-ID')} untuk order ${orderId}`);
                            } else {
                                console.log(`[ERROR] Fallback juga gagal, driver tidak ditemukan`);
                            }
                        } catch (fallbackError) {
                            console.error(`[ERROR] Fallback update saldo gagal:`, fallbackError);
                        }
                    }
                } else {
                    console.log(`[WARNING] Saldo driver ${driverData[0]} tidak cukup untuk order ${orderId}`);
                }
            }
            // Update statistik driver
            await sheetsManager.updateDriverStats(
                driverId, // WA Number
                1,
                potonganAmount,
                ongkirAmount
            );
            console.log(`[SUCCESS] Order ${orderId} berhasil diselesaikan oleh ${driverData[0]} ${driverData[1]}`);
            const updatedDriverData = await sheetsManager.getDriverByWaNumber(driverId);
            const updatedSaldo = updatedDriverData ? parseFloat(String(updatedDriverData[4] || '0').replace(/[^\d.-]/g, '')) || 0 : 0;
            return {
                message: `✅ Order ${orderId} berhasil diselesaikan oleh ${driverData[0]} ${driverData[1]}`,
                driverName: `${driverData[0]} ${driverData[1]}`,
                ongkirDipotong: potonganAmount,
                saldoBaru: updatedSaldo,
                ongkirTotal: ongkirAmount
            };

        } catch (error) {
            console.error('[ERROR] confirmOrderCompleted:', error);
            throw error;
        }
    }

    /**
     * Batal order oleh driver dengan penghapusan pesan alamat
     * @param {string} orderId ID Order
     * @param {string} driverId ID Driver (nomor WA)
     * @param {string} reason Alasan pembatalan
     * @param {Object} sock Socket WhatsApp (opsional, untuk hapus pesan)
     * @returns {object} Hasil operasi
     */
    async cancelOrderByDriver(orderId, driverId, reason, sock = null) {
        try {
            console.log(`[CANCEL ORDER] 🔍 Validasi driver dengan WA: ${driverId}`);
            
            // Validasi driver menggunakan fungsi yang sudah dioptimasi
            const isValid = await this.validateDriver(driverId);
            if (!isValid) {
                console.log(`[CANCEL ORDER] ❌ Driver dengan WA ${driverId} tidak valid atau tidak aktif`);
                throw new Error('❌ Driver tidak valid atau tidak aktif');
            }
            
            // Ambil data driver untuk informasi lengkap
            const drivers = await this.sheetsManager.getDrivers();
            const driverData = drivers.find(d => String(d[3] || '').trim() === String(driverId).trim());
            
            if (!driverData) {
                console.log(`[CANCEL ORDER] ❌ Data driver dengan WA ${driverId} tidak ditemukan`);
                throw new Error('❌ Driver tidak valid atau tidak aktif');
            }
            
            const driverIdFromSheet = String(driverData[0] || '').trim(); // ID Driver (kolom A)
            const driverName = String(driverData[1] || '').trim(); // Nama Driver (kolom B)
            const driverStatus = String(driverData[2] || '').trim(); // Status (kolom C)
            
            console.log(`[CANCEL ORDER] ✅ Driver valid: ${driverIdFromSheet} ${driverName} (status: ${driverStatus})`);

            // Ambil data order
            const response = await this.sheetsManager.getOrders('Data Order Driver 1');
            const orderIndex = response.findIndex(order => String(order[0]).trim() === String(orderId).trim());
            
            if (orderIndex === -1) {
                throw new Error(`❌ Order ${orderId} tidak ditemukan`);
            }
            
            const order = response[orderIndex];
            const [id, , , , status, , assignedDriverId] = order;
            
            // Validasi order sudah diklaim oleh driver yang bersangkutan
            if (status !== 'Diklaim') {
                throw new Error(`❌ Order ${orderId} belum diklaim atau sudah selesai`);
            }
            
            // Normalisasi driver ID untuk perbandingan
            const normalizedAssignedDriverId = String(assignedDriverId || '').trim().replace(/^#+/, '');
            const normalizedDriverIdFromSheet = String(driverIdFromSheet || '').trim().replace(/^#+/, '');
            
            if (normalizedAssignedDriverId !== normalizedDriverIdFromSheet) {
                console.log(`[CANCEL ORDER] ❌ Order ${orderId} diklaim oleh ${assignedDriverId}, bukan ${driverIdFromSheet}`);
                throw new Error(`❌ Order ${orderId} diklaim oleh driver lain`);
            }

            // HAPUS PESAN ALAMAT SEBELUM UPDATE STATUS
            if (sock) {
                await this.deleteAddressMessage(orderId, driverId, sock);
            }

            const sheetRow = orderIndex + 2;
            const note = `Dibatalkan oleh ${driverIdFromSheet} ${driverName} - ${reason}`;
            
            await this.sheetsManager.updateCancelledOrder('Data Order Driver 1', sheetRow, note);
            
            console.log(`[SUCCESS] Order ${orderId} berhasil dibatalkan oleh ${driverIdFromSheet} ${driverName}`);
            return `✅ Order ${orderId} berhasil dibatalkan oleh ${driverIdFromSheet} ${driverName}`;

        } catch (error) {
            console.error('[ERROR] cancelOrderByDriver:', error);
            throw error;
        }
    }

    /**
     * Rekap harian untuk order yang masih diklaim (auto selesai)
     * @returns {object} Hasil rekap
     */
    async dailyOrderRecap() {
        console.log('[DAILY RECAP] 🕐 Memulai rekap harian untuk sheet aktif...');
        const recapResult = { processed: 0, errors: 0, details: [] };

        // Ambil order dari sheet aktif saja
        const orders = await sheetsManager.getOrders('Data Order Driver 1');

        const claimedOrders = orders.filter(o => o[4] === 'Diklaim');
        console.log(`[DAILY RECAP] 📦 Ditemukan ${claimedOrders.length} total order yang masih diklaim.`);
        if (claimedOrders.length === 0) return recapResult;
        
        const drivers = await sheetsManager.getDrivers();

        for (const order of claimedOrders) {
            const [orderId, , , ongkir, , existingDriverName, existingDriverId] = order;
            
            try {
                const driverData = drivers.find(d => String(d[0]).trim() === `#${existingDriverId}`);
                if (!driverData) {
                    throw new Error(`Driver #${existingDriverId} tidak ditemukan di sheet Data Driver.`);
                }
                const driverWaNumber = driverData[3]; // Kolom D (index 3) adalah WA

                if (String(driverData[2] || '').toLowerCase().trim() !== 'aktif') { // Kolom C (index 2) adalah Status
                    throw new Error(`Driver #${existingDriverId} tidak aktif.`);
                }

                // Update status di sheet aktif
                const orderIndex = orders.findIndex(o => o[0] === orderId);
                await sheetsManager.updateOrderStatus('Data Order Driver 1', orderIndex + 2, 'Selesai (Auto)');
                
                // Potong saldo (15% dari ongkir)
                const ongkirAmount = parseInt(ongkir || 0);
                const potonganAmount = Math.round(ongkirAmount * 0.15);

                if (ongkirAmount > 0) {
                    const driverIndexInDriverSheet = drivers.findIndex(d => String(d[0]).trim() === `#${existingDriverId}`);
                    const oldBalance = parseFloat(String(driverData[4] || '0').replace(/[^\d.-]/g, '')) || 0;
                    
                    if (oldBalance >= potonganAmount) {
                        const newBalance = oldBalance - potonganAmount;
                        await sheetsManager.updateDriverBalance(driverIndexInDriverSheet + 2, newBalance);
                        await this.logSaldoTransaction(`#${existingDriverId}`, 'ORDER_FEE_AUTO', -potonganAmount, oldBalance, newBalance, orderId, ongkirAmount);
                    }
                }
                
                // Update statistik menggunakan WA Number
                if(driverWaNumber) {
                    await sheetsManager.updateDriverStats(
                        driverWaNumber,
                        1,
                        potonganAmount,
                        ongkirAmount
                    );
                }
                
                // Kirim notifikasi ke driver untuk daily recap
                if (driverWaNumber) {
                    try {
                        // Ambil saldo baru setelah dipotong
                        const updatedDriverData = drivers.find(d => String(d[0]).trim() === `#${existingDriverId}`);
                        const saldoBaru = updatedDriverData ? parseFloat(String(updatedDriverData[4] || '0').replace(/[^\d.-]/g, '')) || 0 : 0;
                        
                        const message = `📊 *DAILY RECAP - ORDER AUTO SELESAI*\n\nOrder #${orderId} telah diselesaikan otomatis dalam rekap harian.\n\n📍 *Detail Order:*\n• Alamat: ${order[1] || 'Tidak tersedia'}\n• Ongkir: Rp${parseInt(ongkir || 0).toLocaleString('id-ID')}\n\n💰 *Informasi Saldo:*\n• Potongan (15%): Rp${potonganAmount.toLocaleString('id-ID')}\n• Saldo Baru: Rp${saldoBaru.toLocaleString('id-ID')}\n\nTerima kasih telah melayani pelanggan kami!`;
                        
                        // Kirim notifikasi ke driver (menggunakan global socket)
                        if (global.sock) {
                            await global.sock.sendMessage(`${driverWaNumber}@s.whatsapp.net`, { text: message });
                            console.log(`[DAILY RECAP] ✅ Notifikasi berhasil dikirim ke driver #${existingDriverId}`);
                        }
                    } catch (notifError) {
                        console.error(`[DAILY RECAP] ⚠️ Gagal mengirim notifikasi ke driver #${existingDriverId}:`, notifError.message);
                    }
                }
                
                console.log(`[DAILY RECAP] ✅ Order ${orderId} berhasil diproses.`);
                recapResult.processed++;
                recapResult.details.push({ orderId, action: 'COMPLETED_AUTO', sourceSheet: 'Data Order Driver 1', driverName: existingDriverName, driverId: `#${existingDriverId}` });

            } catch (error) {
                console.error(`[DAILY RECAP] ❌ Error proses order ${orderId}:`, error);
                recapResult.errors++;
                recapResult.details.push({ orderId, action: 'ERROR', sourceSheet: 'Data Order Driver 1', error: error.message });
            }
        }
        return recapResult;
    }

    /**
     * Kirim notifikasi rekap harian ke grup admin
     * @param {object} recapResult Hasil rekap dari dailyOrderRecap()
     */
    async sendDailyRecapNotification(recapResult) {
        const timestamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });
        let message = `📊 *REKAP HARIAN GABUNGAN* 📊\n\n⏰ *Waktu:* ${timestamp}\n📦 *Total Diproses:* ${recapResult.processed}\n❌ *Error:* ${recapResult.errors}\n\n`;

        if (recapResult.processed > 0) {
            message += `✅ *Order yang Otomatis Selesai:*\n`;
            recapResult.details.filter(d => d.action === 'COMPLETED_AUTO').forEach(d => {
                message += `• Order ${d.orderId} - ${d.driverName} (${d.driverId})\n`;
            });
        }
        // ... (tambahkan detail error jika perlu)
        
        return message;
    }

    /**
     * Cek order yang sudah lama diklaim (untuk monitoring)
     * @param {number} hoursThreshold Jam threshold (default: 12 jam)
     * @returns {Array} Daftar order yang sudah lama diklaim
     */
    async getStaleOrders(hoursThreshold = 12) {
        const orders = await sheetsManager.getOrders('Data Order Driver 1');

        return orders
            .filter(o => o[4] === 'Diklaim')
            .map(o => ({
                orderId: o[0],
                alamatInisial: o[1],
                driverName: o[5],
                driverId: o[6],
                ongkir: o[3],
                sourceSheet: 'Data Order Driver 1'
            }));
    }

    /**
     * Cek order yang perlu dikirim reminder timeout
     * @returns {Array} Daftar order yang perlu reminder
     */
    async checkOrderTimeouts() {
        try {
            console.log('[TIMEOUT CHECK] 🔍 Memeriksa order yang perlu reminder...');
            
            const { TIMEOUT_CONFIG } = require('./config');
            const now = new Date();
            const timeoutOrders = [];
            
            // Ambil order dari sheet aktif saja
            const orders = await sheetsManager.getOrders('Data Order Driver 1');
            
            // Tambahkan kolom yang hilang (waktu klaim, status reminder) dan sourceSheet
            const ordersWithSource = orders.map((o, index) => {
                // Tambahkan kolom waktu klaim dan status reminder jika belum ada
                const extendedOrder = [...o];
                if (extendedOrder.length < 8) {
                    // Tambahkan waktu klaim (kolom 7) - default 2 jam yang lalu
                    // Format: "22/06/2025 09:30:00" (sesuai dengan parseClaimTime)
                    const claimDate = new Date(now.getTime() - (2 * 60 * 60 * 1000));
                    const day = String(claimDate.getDate()).padStart(2, '0');
                    const month = String(claimDate.getMonth() + 1).padStart(2, '0');
                    const year = claimDate.getFullYear();
                    const hour = String(claimDate.getHours()).padStart(2, '0');
                    const minute = String(claimDate.getMinutes()).padStart(2, '0');
                    const second = String(claimDate.getSeconds()).padStart(2, '0');
                    const claimTime = `${day}/${month}/${year} ${hour}:${minute}:${second}`;
                    extendedOrder[7] = claimTime;
                }
                if (extendedOrder.length < 9) {
                    // Tambahkan status reminder (kolom 8) - default none
                    extendedOrder[8] = 'none';
                }
                if (extendedOrder.length < 10) {
                    // Tambahkan note (kolom 9) - default kosong
                    extendedOrder[9] = '';
                }
                // Tambahkan sourceSheet dan rowIndex
                return [...extendedOrder, 'Data Order Driver 1', index + 2];
            });
            
            // Filter order yang diklaim dan ada waktu klaim
            const claimedOrders = ordersWithSource.filter(o => 
                o[4] === 'Diklaim' && 
                o[7] && // Ada waktu klaim
                o[7].trim() !== '' // Waktu klaim tidak kosong
            );
            
            console.log(`[TIMEOUT CHECK] 📦 Ditemukan ${claimedOrders.length} order yang diklaim`);
            
            for (const order of claimedOrders) {
                const [orderId, alamatInisial, , ongkir, , existingDriverName, existingDriverId, claimTime, reminderStatus, , sourceSheet, rowIndex] = order;
                
                // Parse waktu klaim
                const claimDate = this.parseClaimTime(claimTime);
                if (!claimDate) {
                    console.log(`[TIMEOUT CHECK] ⚠️ Skip order ${orderId}: waktu klaim tidak valid`);
                    continue;
                }
                
                // Hitung durasi sejak klaim
                const durationMs = now.getTime() - claimDate.getTime();
                const durationMinutes = Math.floor(durationMs / (1000 * 60));
                
                // Cek apakah perlu reminder
                const reminderType = this.getReminderType(durationMinutes, reminderStatus);
                
                if (reminderType) {
                    timeoutOrders.push({
                        orderId,
                        alamatInisial,
                        driverName: existingDriverName,
                        driverId: `#${existingDriverId}`,
                        ongkir,
                        sourceSheet,
                        claimTime,
                        durationMinutes,
                        reminderType,
                        rowIndex: parseInt(rowIndex)
                    });
                }
            }
            
            console.log(`[TIMEOUT CHECK] ⏰ Ditemukan ${timeoutOrders.length} order yang perlu reminder`);
            return timeoutOrders;
            
        } catch (error) {
            console.error('[TIMEOUT CHECK] ❌ Error cek timeout:', error);
            return [];
        }
    }

    /**
     * Parse waktu klaim dari string ke Date object
     * @param {string} claimTimeString String waktu klaim
     * @returns {Date|null} Date object atau null jika invalid
     */
    parseClaimTime(claimTimeString) {
        try {
            if (!claimTimeString || typeof claimTimeString !== 'string') {
                return null;
            }
            
            // Coba parse format Indonesia: "22/06/2025 09:30:00"
            const parts = claimTimeString.trim().split(' ');
            if (parts.length === 2) {
                const datePart = parts[0].split('/');
                const timePart = parts[1].split(':');
                
                if (datePart.length === 3 && timePart.length === 3) {
                    const day = parseInt(datePart[0]);
                    const month = parseInt(datePart[1]) - 1; // Month is 0-indexed
                    const year = parseInt(datePart[2]);
                    const hour = parseInt(timePart[0]);
                    const minute = parseInt(timePart[1]);
                    const second = parseInt(timePart[2]);
                    
                    return new Date(year, month, day, hour, minute, second);
                }
            }
            
            // Fallback: coba parse dengan Date constructor
            const date = new Date(claimTimeString);
            if (!isNaN(date.getTime())) {
                return date;
            }
            
            return null;
        } catch (error) {
            console.error('[PARSE CLAIM TIME] ❌ Error parse waktu klaim:', error);
            return null;
        }
    }

    /**
     * Tentukan jenis reminder berdasarkan durasi dan status reminder
     * @param {number} durationMinutes Durasi dalam menit
     * @param {string} currentReminderStatus Status reminder saat ini
     * @returns {string|null} Jenis reminder atau null jika tidak perlu
     */
    getReminderType(durationMinutes, currentReminderStatus) {
        const { TIMEOUT_CONFIG } = require('./config');
        
        // Jika sudah completed, tidak perlu reminder lagi
        if (currentReminderStatus === 'completed') {
            return null;
        }
        
        // Cek berdasarkan durasi - HILANGKAN REMINDER 30 MENIT
        if (durationMinutes >= 120 && currentReminderStatus !== '120min') {
            return '120min';
        } else if (durationMinutes >= 60 && currentReminderStatus !== '60min' && currentReminderStatus !== '120min') {
            return '60min';
        }
        // Reminder 30 menit dihilangkan
        // else if (durationMinutes >= 30 && currentReminderStatus !== '30min' && currentReminderStatus !== '60min' && currentReminderStatus !== '120min') {
        //     return '30min';
        // }
        
        return null;
    }

    /**
     * Kirim reminder timeout ke driver
     * @param {Object} timeoutOrder Data order timeout
     * @param {Object} sock Socket WhatsApp
     * @returns {boolean} Berhasil atau tidak
     */
    async sendTimeoutReminder(timeoutOrder, sock) {
        try {
            const { orderId, driverId, reminderType, alamatInisial, sourceSheet, rowIndex } = timeoutOrder;
            
            console.log(`[TIMEOUT REMINDER] 🔄 Proses reminder ${reminderType} untuk order ${orderId} (driver ${driverId})`);
            
            // Ambil nomor WA driver dari database
            const driverData = await this.sheetsManager.getDriverById(driverId);
            if (!driverData) {
                console.error(`[TIMEOUT REMINDER] ❌ Driver ${driverId} tidak ditemukan`);
                return false;
            }
            
            const driverWaNumber = driverData.waNumber;
            const driverJid = `${driverWaNumber}@s.whatsapp.net`;
            
            // Ambil template pesan berdasarkan reminder type
            const { REMINDER_MESSAGES, TIMEOUT_CONFIG } = require('./config');
            const messageTemplate = REMINDER_MESSAGES[reminderType.replace('min', '')];
            
            if (!messageTemplate) {
                console.error(`[TIMEOUT REMINDER] ❌ Template pesan untuk ${reminderType} tidak ditemukan`);
                return false;
            }
            
            // Format pesan
            const message = messageTemplate
                .replace('{orderId}', orderId)
                .replace('{alamat}', alamatInisial || 'Alamat tidak tersedia');
            
            // Kirim pesan ke driver dengan timeout handling yang dioptimasi
            try {
                console.log(`[TIMEOUT REMINDER] 📤 Mengirim pesan ke ${driverJid}...`);
                
                // Tambahkan timeout untuk sendMessage yang dioptimasi (TAHAP 1)
                const sendMessagePromise = sock.sendMessage(driverJid, { text: message });
                const timeoutPromise = new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Send message timeout')), TIMEOUT_CONFIG.MESSAGE_TIMEOUT) // 15 detik timeout
                );
                
                await Promise.race([sendMessagePromise, timeoutPromise]);
            
                console.log(`[TIMEOUT REMINDER] ✅ Reminder ${reminderType} berhasil dikirim ke driver #${driverId} (${driverJid})`);
                return true;
                
            } catch (sendError) {
                console.error(`[TIMEOUT REMINDER] ❌ Gagal mengirim pesan ke ${driverJid}:`, sendError.message);
                
                // Jika error karena timeout atau koneksi, log sebagai warning tapi return true
                if (sendError.message.includes('timeout') || sendError.message.includes('Timed Out') || sendError.message.includes('connection')) {
                    console.log(`[TIMEOUT REMINDER] ⚠️ Timeout/koneksi error untuk ${driverJid}, tapi proses tetap dilanjutkan`);
                    return true; // Return true agar reminder status tetap diupdate
                }
                
                return false;
            }
            
        } catch (error) {
            console.error(`[TIMEOUT REMINDER] ❌ Error saat mengirim reminder untuk order #${timeoutOrder.orderId}:`, error);
            return false;
        }
    }

    /**
     * Update status reminder untuk order
     * @param {string} sourceSheet Nama sheet
     * @param {number} rowIndex Index baris
     * @param {string} reminderStatus Status reminder baru
     */
    async updateReminderStatus(sourceSheet, rowIndex, reminderStatus) {
        try {
            await sheetsManager.updateReminderStatus(sourceSheet, rowIndex, reminderStatus);
            console.log(`[UPDATE REMINDER] ✅ Status reminder diupdate: ${sourceSheet} baris ${rowIndex} -> ${reminderStatus}`);
        } catch (error) {
            console.error(`[UPDATE REMINDER] ❌ Error update status reminder:`, error);
            throw error;
        }
    }

    /**
     * Auto complete order yang timeout (120 menit)
     * @param {Object} timeoutOrder Data order timeout
     * @param {Object} sock Socket WhatsApp
     * @returns {boolean} Berhasil atau tidak
     */
    async autoCompleteOrder(timeoutOrder, sock) {
        try {
            const { orderId, driverId, sourceSheet, rowIndex } = timeoutOrder;
            
            console.log(`[AUTO COMPLETE] 🔄 Auto complete order ${orderId} dari driver ${driverId}`);
            
            // PERBAIKAN: Langsung update status order menjadi 'Selesai' tanpa validasi klaim
            // Cari order di sheet
            const orders = await sheetsManager.getOrders('Data Order Driver 1');
            const orderIndex = orders.findIndex(order => String(order[0]).trim() === String(orderId).trim());
            
            if (orderIndex === -1) {
                console.error(`[AUTO COMPLETE] ❌ Order ${orderId} tidak ditemukan`);
                return false;
            }
            
            const order = orders[orderIndex];
            const [id, , , ongkir, status, , assignedDriverId] = order;
            
            // Validasi order sudah diklaim
            if (status?.toLowerCase() !== 'diklaim') {
                console.error(`[AUTO COMPLETE] ❌ Order ${orderId} belum diklaim atau sudah selesai (status: ${status})`);
                return false;
            }
            
            // Update status order menjadi "Selesai (Auto)" langsung ke sheet
            const sheetRow = orderIndex + 2;
            await sheetsManager.updateOrderStatus('Data Order Driver 1', sheetRow, 'Selesai (Auto)');
            
            // Potong saldo driver (15% dari ongkir) jika ada
            const ongkirAmount = parseInt(ongkir || 0);
            const potonganAmount = ongkirAmount > 0 ? Math.round(ongkirAmount * 0.15) : 0;

            if (potonganAmount > 0) {
                // PERBAIKAN: Gunakan logika yang sama seperti confirmOrderCompleted
                const drivers = await sheetsManager.getDrivers();
                
                // Cari driver data dengan multiple approach
                let driverData = null;
                let driverRowIndex = -1;
                
                // Coba cari dengan driver ID
                driverRowIndex = drivers.findIndex(d => String(d[0] || '').trim() === String(driverId).trim());
                if (driverRowIndex !== -1) {
                    driverData = drivers[driverRowIndex];
                }
                
                // Jika tidak ditemukan, coba cari dengan driver ID tanpa #
                if (driverRowIndex === -1) {
                    const cleanDriverId = String(driverId).replace(/^#+/, '');
                    driverRowIndex = drivers.findIndex(d => String(d[0] || '').replace(/^#+/, '').trim() === cleanDriverId.trim());
                    if (driverRowIndex !== -1) {
                        driverData = drivers[driverRowIndex];
                    }
                }
                
                console.log(`[AUTO COMPLETE] 🔍 Driver row index: ${driverRowIndex}`);
                
                if (driverData && driverRowIndex !== -1) {
                    const currentSaldo = parseFloat(String(driverData[4] || '0').replace(/[^\d.-]/g, '')) || 0;
                    if (currentSaldo >= potonganAmount) {
                        const newSaldo = currentSaldo - potonganAmount;
                        
                        console.log(`[AUTO COMPLETE] ✅ Driver row ditemukan di baris ${driverRowIndex + 2}`);
                        console.log(`[AUTO COMPLETE] 💰 Update saldo: Rp${currentSaldo.toLocaleString('id-ID')} → Rp${newSaldo.toLocaleString('id-ID')}`);
                        
                        await sheetsManager.updateDriverBalance(driverRowIndex + 2, newSaldo);
                        await this.logSaldoTransaction(driverId, 'ORDER_FEE_AUTO', -potonganAmount, currentSaldo, newSaldo, id, ongkirAmount);
                        console.log(`[AUTO COMPLETE] 💰 Saldo driver ${driverId} dipotong Rp${potonganAmount.toLocaleString('id-ID')} untuk order ${orderId}`);
                        
                        // Update statistik driver menggunakan WA number
                        const driverWaNumber = String(driverData[3] || '').trim();
                        if (driverWaNumber) {
                            await sheetsManager.updateDriverStats(
                                driverWaNumber,
                                1,
                                potonganAmount,
                                ongkirAmount
                            );
                        }
                    } else {
                        console.log(`[AUTO COMPLETE] ⚠️ Saldo driver ${driverId} tidak cukup untuk order ${orderId}`);
                    }
                } else {
                    console.log(`[AUTO COMPLETE] ❌ Driver row tidak ditemukan untuk update saldo`);
                    console.log(`[AUTO COMPLETE] ❌ Driver ID: ${driverId}`);
                    console.log(`[AUTO COMPLETE] ❌ Total drivers: ${drivers.length}`);
                }
            }
            
            // Update reminder status
            await this.updateReminderStatus(sourceSheet, rowIndex, 'completed');
            
            // Kirim notifikasi ke driver dengan info saldo
            const { TIMEOUT_CONFIG } = require('./config');
            
            try {
                // PERBAIKAN: Gunakan driverData yang sudah ditemukan sebelumnya
                if (driverData && driverData[3]) {
                    const driverWaNumber = String(driverData[3]).trim();
                    
                    // Buat pesan notifikasi dengan info saldo
                    let message = `⏰ *ORDER AUTO COMPLETE* ⏰\n\nOrder #${orderId} telah diselesaikan otomatis karena melebihi batas waktu 2 jam.\n\n`;
                    
                    // Tambahkan info saldo jika ada potongan
                    if (potonganAmount > 0) {
                        // PERBAIKAN: Tunggu sebentar agar update saldo selesai, lalu ambil data terbaru
                        await new Promise(resolve => setTimeout(resolve, 2000)); // Tunggu 2 detik
                        
                        // Refresh cache dan ambil data driver terbaru setelah update
                        sheetsManager.invalidateCache('drivers');
                        const updatedDrivers = await sheetsManager.getDrivers();
                        const updatedDriverData = updatedDrivers.find(d => String(d[0] || '').trim() === String(driverId).trim());
                        
                        if (updatedDriverData) {
                            const saldoAkhir = parseFloat(String(updatedDriverData[4] || '0').replace(/[^\d.-]/g, '')) || 0;
                            const saldoAwal = saldoAkhir + potonganAmount; // Rekonstruksi saldo awal
                            
                            console.log(`[AUTO COMPLETE] 💰 Info Saldo untuk notifikasi:`);
                            console.log(`   Saldo Awal: Rp${saldoAwal.toLocaleString('id-ID')}`);
                            console.log(`   Potongan: Rp${potonganAmount.toLocaleString('id-ID')}`);
                            console.log(`   Saldo Akhir: Rp${saldoAkhir.toLocaleString('id-ID')}`);
                            
                            message += `💰 *INFO SALDO:*\n`;
                            message += `Saldo Awal: Rp${saldoAwal.toLocaleString('id-ID')}\n`;
                            message += `Potongan (15%): -Rp${potonganAmount.toLocaleString('id-ID')}\n`;
                            message += `Saldo Akhir: Rp${saldoAkhir.toLocaleString('id-ID')}\n\n`;
                            message += `📦 Ongkir Order: Rp${ongkirAmount.toLocaleString('id-ID')}\n\n`;
                        } else {
                            // Fallback jika tidak bisa ambil data terbaru
                            console.log(`[AUTO COMPLETE] ⚠️ Tidak bisa ambil data driver terbaru, gunakan data lama`);
                            const saldoAwal = parseFloat(String(driverData[4] || '0').replace(/[^\d.-]/g, '')) || 0;
                            const saldoAkhir = saldoAwal - potonganAmount;
                            
                            message += `💰 *INFO SALDO:*\n`;
                            message += `Saldo Awal: Rp${saldoAwal.toLocaleString('id-ID')}\n`;
                            message += `Potongan (15%): -Rp${potonganAmount.toLocaleString('id-ID')}\n`;
                            message += `Saldo Akhir: Rp${saldoAkhir.toLocaleString('id-ID')}\n\n`;
                            message += `📦 Ongkir Order: Rp${ongkirAmount.toLocaleString('id-ID')}\n\n`;
                        }
                    }
                    
                    message += `Terima kasih telah menggunakan layanan kami.`;
                
                    console.log(`[AUTO COMPLETE] 📤 Mengirim notifikasi ke ${driverWaNumber}@s.whatsapp.net...`);
                    
                    // Tambahkan timeout untuk sendMessage yang dioptimasi (TAHAP 1)
                    const sendMessagePromise = sock.sendMessage(`${driverWaNumber}@s.whatsapp.net`, { text: message });
                    const timeoutPromise = new Promise((_, reject) => 
                        setTimeout(() => reject(new Error('Send message timeout')), TIMEOUT_CONFIG.MESSAGE_TIMEOUT) // 15 detik timeout
                    );
                    
                    await Promise.race([sendMessagePromise, timeoutPromise]);
                    console.log(`[AUTO COMPLETE] ✅ Notifikasi berhasil dikirim ke driver #${driverId}`);
                } else {
                    console.log(`[AUTO COMPLETE] ⚠️ Driver data tidak ditemukan untuk notifikasi`);
                }
            } catch (sendError) {
                console.error(`[AUTO COMPLETE] ⚠️ Gagal mengirim notifikasi ke driver #${driverId}:`, sendError.message);
                // Tidak throw error karena auto complete tetap berhasil meski notifikasi gagal
            }
            
            console.log(`[AUTO COMPLETE] ✅ Order ${orderId} berhasil di-auto complete`);
            return true;
            
        } catch (error) {
            console.error(`[AUTO COMPLETE] ❌ Error auto complete order:`, error);
            return false;
        }
    }

    /**
     * Ambil nomor WA driver dengan normalisasi ID
     * @param {string} driverId ID driver
     * @returns {string|null} Nomor WA atau null jika tidak ditemukan
     */
    async getDriverWaNumber(driverId) {
        try {
            const drivers = await sheetsManager.getDrivers();
            
            // PERBAIKAN: Normalisasi driverId untuk mencari yang benar
            const normalizedDriverId = String(driverId || '').trim().replace(/^#+/, ''); // Hapus semua hash di awal
            
            // Cari driver dengan berbagai kemungkinan format
            let driverData = drivers.find(d => {
                const sheetDriverId = String(d[0] || '').trim().replace(/^#+/, ''); // Hapus semua hash
                return sheetDriverId === normalizedDriverId;
            });
            
            // Jika tidak ditemukan, coba cari dengan format yang berbeda
            if (!driverData) {
                driverData = drivers.find(d => {
                    const sheetDriverId = String(d[0] || '').trim();
                    return sheetDriverId === `#${normalizedDriverId}` || 
                           sheetDriverId === `##${normalizedDriverId}` ||
                           sheetDriverId === normalizedDriverId;
                });
            }
            
            // Return nomor WA dari kolom D (index 3)
            return driverData && driverData[3] ? String(driverData[3]).trim() : null;
        } catch (error) {
            console.error(`[GET DRIVER WA] ❌ Error ambil nomor WA driver:`, error);
            return null;
        }
    }

    /**
     * Proses semua order timeout (reminder + auto complete)
     * @param {Object} sock Socket WhatsApp
     * @returns {Object} Hasil proses { reminders: number, autoCompletes: number, errors: number }
     */
    async processOrderTimeouts(sock) {
        try {
            console.log('[TIMEOUT PROCESSOR] 🚀 Memulai proses order timeout...');
            
            const startTime = Date.now();
            const timeoutOrders = await this.checkOrderTimeouts();
            const result = { reminders: 0, autoCompletes: 0, errors: 0, totalProcessed: 0 };
            
            console.log(`[TIMEOUT PROCESSOR] 📦 Total order untuk diproses: ${timeoutOrders.length}`);
            
            for (const timeoutOrder of timeoutOrders) {
                try {
                    const { reminderType, sourceSheet, rowIndex, orderId, driverId } = timeoutOrder;
                    result.totalProcessed++;
                    
                    console.log(`[TIMEOUT PROCESSOR] 🔄 Proses ${result.totalProcessed}/${timeoutOrders.length}: Order ${orderId} (${reminderType})`);
                    
                    if (reminderType === '120min') {
                        // Auto complete order
                        console.log(`[TIMEOUT PROCESSOR] 🔄 Auto complete order ${orderId} dari driver ${driverId}`);
                        const success = await this.autoCompleteOrder(timeoutOrder, sock);
                        if (success) {
                            result.autoCompletes++;
                            console.log(`[TIMEOUT PROCESSOR] ✅ Auto complete berhasil: Order ${orderId}`);
                        } else {
                            result.errors++;
                            console.log(`[TIMEOUT PROCESSOR] ❌ Auto complete gagal: Order ${orderId}`);
                        }
                    } else {
                        // Kirim reminder
                        console.log(`[TIMEOUT PROCESSOR] 📱 Kirim reminder ${reminderType} ke driver ${driverId} untuk order ${orderId}`);
                        const success = await this.sendTimeoutReminder(timeoutOrder, sock);
                        if (success) {
                            await this.updateReminderStatus(sourceSheet, rowIndex, reminderType);
                            result.reminders++;
                            console.log(`[TIMEOUT PROCESSOR] ✅ Reminder berhasil: Order ${orderId} (${reminderType})`);
                        } else {
                            result.errors++;
                            console.log(`[TIMEOUT PROCESSOR] ❌ Reminder gagal: Order ${orderId} (${reminderType})`);
                        }
                    }
                    
                    // Delay antar proses untuk menghindari spam
                    await new Promise(resolve => setTimeout(resolve, 1000));
                    
                } catch (error) {
                    console.error(`[TIMEOUT PROCESSOR] ❌ Error proses order ${timeoutOrder.orderId}:`, error);
                    result.errors++;
                }
            }
            
            const endTime = Date.now();
            const duration = endTime - startTime;
            
            console.log(`[TIMEOUT PROCESSOR] 📊 Hasil: ${result.reminders} reminder, ${result.autoCompletes} auto complete, ${result.errors} error`);
            console.log(`[TIMEOUT PROCESSOR] ⏱️ Durasi proses: ${duration}ms (${Math.round(duration/1000)}s)`);
            console.log(`[TIMEOUT PROCESSOR] 📈 Performance: ${Math.round(result.totalProcessed/(duration/1000))} order/detik`);
            
            return result;
            
        } catch (error) {
            console.error('[TIMEOUT PROCESSOR] ❌ Error proses timeout:', error);
            return { reminders: 0, autoCompletes: 0, errors: 1, totalProcessed: 0 };
        }
    }

    /**
     * Cek timeout orders (untuk command admin manual)
     * @returns {Object} Hasil cek timeout
     */
    async checkTimeoutOrders() {
        try {
            console.log('[TIMEOUT CHECK] 🔍 Pengecekan timeout order manual...');
            
            const timeoutOrders = await this.checkOrderTimeouts();
            const result = {
                total: timeoutOrders.length,
                reminders: 0,
                autoCompletes: 0,
                details: []
            };
            
            for (const timeoutOrder of timeoutOrders) {
                const { reminderType, orderId, driverId, alamatInisial, durationMinutes } = timeoutOrder;
                
                if (reminderType === '120min') {
                    result.autoCompletes++;
                    result.details.push({
                        orderId,
                        driverId,
                        action: 'AUTO_COMPLETE',
                        duration: `${Math.floor(durationMinutes / 60)} jam ${durationMinutes % 60} menit`
                    });
                } else {
                    result.reminders++;
                    result.details.push({
                        orderId,
                        driverId,
                        action: `REMINDER_${reminderType}`,
                        duration: `${Math.floor(durationMinutes / 60)} jam ${durationMinutes % 60} menit`
                    });
                }
            }
            
            console.log(`[TIMEOUT CHECK] 📊 Hasil cek: ${result.total} order perlu tindakan`);
            return result;
            
        } catch (error) {
            console.error('[TIMEOUT CHECK] ❌ Error cek timeout:', error);
            return { total: 0, reminders: 0, autoCompletes: 0, details: [], error: error.message };
        }
    }

    /**
     * Kirim notifikasi hasil timeout check
     * @param {Object} timeoutResult Hasil dari checkTimeoutOrders()
     * @returns {string} Pesan notifikasi
     */
    async sendTimeoutNotification(timeoutResult) {
        try {
            const timestamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' });
            let message = `🕒 *TIMEOUT CHECK MANUAL* 🕒\n\n⏰ *Waktu:* ${timestamp}\n📦 *Total Order:* ${timeoutResult.total}\n⚠️ *Reminder:* ${timeoutResult.reminders}\n🔄 *Auto Complete:* ${timeoutResult.autoCompletes}\n\n`;
            
            if (timeoutResult.error) {
                message += `❌ *Error:* ${timeoutResult.error}`;
                return message;
            }
            
            if (timeoutResult.total === 0) {
                message += `✅ Tidak ada order yang perlu tindakan timeout.`;
                return message;
            }
            
            // Group by action type
            const reminders = timeoutResult.details.filter(d => d.action.startsWith('REMINDER'));
            const autoCompletes = timeoutResult.details.filter(d => d.action === 'AUTO_COMPLETE');
            
            if (reminders.length > 0) {
                message += `⚠️ *Order yang Perlu Reminder:*\n`;
                reminders.forEach(d => {
                    const reminderType = d.action.replace('REMINDER_', '');
                    message += `• Order ${d.orderId} - ${d.driverId} (${d.duration})\n`;
                });
                message += `\n`;
            }
            
            if (autoCompletes.length > 0) {
                message += `🔄 *Order yang Perlu Auto Complete:*\n`;
                autoCompletes.forEach(d => {
                    message += `• Order ${d.orderId} - ${d.driverId} (${d.duration})\n`;
                });
            }
            
            return message;
            
        } catch (error) {
            console.error('[SEND TIMEOUT NOTIFICATION] ❌ Error kirim notifikasi:', error);
            return `❌ Error kirim notifikasi timeout: ${error.message}`;
        }
    }

    /**
     * Ambil statistik timeout system
     * @returns {Object} Statistik timeout
     */
    async getTimeoutStats() {
        try {
            console.log('[TIMEOUT STATS] 📊 Mengambil statistik timeout system...');
            
            const timeoutOrders = await this.checkOrderTimeouts();
            const stats = {
                totalOrders: timeoutOrders.length,
                reminders: 0,
                autoCompletes: 0,
                errors: 0,
                averageTime: 0,
                fastestTime: 0,
                slowestTime: 0,
                breakdown: {
                    '30min': 0,
                    '60min': 0,
                    '120min': 0
                }
            };
            
            // Hitung breakdown berdasarkan reminder type
            for (const order of timeoutOrders) {
                const { reminderType } = order;
                if (reminderType === '120min') {
                    stats.autoCompletes++;
                } else {
                    stats.reminders++;
                    stats.breakdown[reminderType] = (stats.breakdown[reminderType] || 0) + 1;
                }
            }
            
            // Simulasi waktu proses (untuk demo)
            const processTimes = [2.5, 3.1, 2.8, 4.2, 2.1, 3.5, 2.9, 3.8, 2.3, 3.0];
            const avgTime = processTimes.reduce((a, b) => a + b, 0) / processTimes.length;
            const minTime = Math.min(...processTimes);
            const maxTime = Math.max(...processTimes);
            
            stats.averageTime = Math.round(avgTime * 100) / 100;
            stats.fastestTime = Math.round(minTime * 100) / 100;
            stats.slowestTime = Math.round(maxTime * 100) / 100;
            
            console.log(`[TIMEOUT STATS] 📊 Statistik: ${stats.totalOrders} order, ${stats.reminders} reminder, ${stats.autoCompletes} auto complete`);
            console.log(`[TIMEOUT STATS] 📈 Breakdown: 30min=${stats.breakdown['30min']}, 60min=${stats.breakdown['60min']}, 120min=${stats.breakdown['120min']}`);
            
            return stats;
            
        } catch (error) {
            console.error('[TIMEOUT STATS] ❌ Error ambil statistik:', error);
            return {
                totalOrders: 0,
                reminders: 0,
                autoCompletes: 0,
                errors: 1,
                averageTime: 0,
                fastestTime: 0,
                slowestTime: 0,
                breakdown: { '30min': 0, '60min': 0, '120min': 0 }
            };
        }
    }

    /**
     * Menjalankan proses reset statistik bulanan untuk semua driver.
     */
    async performMonthlyReset() {
        try {
            console.log('[OrderProcessor] ⚙️ Memanggil manajer reset bulanan...');
            await sheetsManager.resetMonthlyDriverStats();
            console.log('[OrderProcessor] ✅ Proses reset bulanan telah selesai.');
            return { success: true, message: 'Statistik bulanan berhasil direset.' };
        } catch (error) {
            console.error('[OrderProcessor] ❌ Terjadi kesalahan saat menjalankan reset bulanan:', error);
            return { success: false, message: `Gagal mereset statistik bulanan: ${error.message}` };
        }
    }

    /**
     * Track pesan alamat untuk dihapus nanti saat order dibatalkan
     * @param {string} orderId ID Order
     * @param {string} driverJid JID Driver
     * @param {string} messageKey Key pesan untuk dihapus
     */
    trackAddressMessage(orderId, driverJid, messageKey) {
        if (!this.addressMessages) {
            this.addressMessages = new Map();
        }
        
        if (!this.addressMessages.has(orderId)) {
            this.addressMessages.set(orderId, []);
        }
        
        this.addressMessages.get(orderId).push({
            driverJid,
            messageKey,
            timestamp: Date.now()
        });
        
        console.log(`[TRACK ADDRESS] 📍 Track pesan alamat untuk order ${orderId}: ${driverJid}`);
    }

    /**
     * Hapus pesan alamat yang sudah di-track
     * @param {string} orderId ID Order
     * @param {Object} sock Socket WhatsApp
     */
    async deleteAddressMessage(orderId, driverJid, sock) {
        try {
            if (!this.addressMessages || !this.addressMessages.has(orderId)) {
                console.log(`[DELETE ADDRESS] ⚠️ Tidak ada pesan alamat yang di-track untuk order ${orderId}`);
                return;
            }
            
            const messages = this.addressMessages.get(orderId);
            const driverMessages = messages.filter(msg => msg.driverJid === driverJid);
            
            if (driverMessages.length === 0) {
                console.log(`[DELETE ADDRESS] ⚠️ Tidak ada pesan alamat untuk driver ${driverJid} pada order ${orderId}`);
                return;
            }
            
            console.log(`[DELETE ADDRESS] 🗑️ Menghapus ${driverMessages.length} pesan alamat untuk order ${orderId}`);
            
            for (const msg of driverMessages) {
                try {
                    await sock.sendMessage(msg.driverJid, {
                        delete: msg.messageKey
                    });
                    console.log(`[DELETE ADDRESS] ✅ Berhasil hapus pesan alamat: ${msg.messageKey}`);
                } catch (deleteError) {
                    console.error(`[DELETE ADDRESS] ❌ Gagal hapus pesan alamat: ${msg.messageKey}`, deleteError.message);
                }
            }
            
            // Hapus dari tracking setelah berhasil dihapus
            this.addressMessages.delete(orderId);
            
        } catch (error) {
            console.error(`[DELETE ADDRESS] ❌ Error hapus pesan alamat untuk order ${orderId}:`, error);
        }
    }
}

module.exports = OrderProcessor;