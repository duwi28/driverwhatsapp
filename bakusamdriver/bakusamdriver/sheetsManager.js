const { google } = require('googleapis');
const config = require('./config');
const path = require('path');
const fs = require('fs');
const { normalizeDriverId } = require('./utils');

/**
 * Kelas ini bertanggung jawab untuk semua interaksi langsung
 * dengan Google Sheets API.
 * Tujuannya adalah untuk memisahkan logika akses data (get/update/append)
 * dari logika bisnis di OrderProcessor.
 */
class SheetsManager {
    constructor() {
        this.sheets = null;
        // Cache untuk mengurangi API calls
        this._driversCache = null;
        this._driversCacheTime = 0;
        this._ordersCache = null;
        this._ordersCacheTime = 0;
        // Inisialisasi dilakukan secara implisit oleh Baileys/library utama
        // Jika file ini dijalankan secara terpisah, perlu metode inisialisasi eksplisit
    }

    /**
     * Mengatur instance API Google Sheets yang sudah di-autentikasi.
     * @param {google.sheets} sheetsInstance
     */
    setSheetsInstance(sheetsInstance) {
        if (!this.sheets) {
            this.sheets = sheetsInstance;
            console.log('[SheetsManager] ✅ Instance Google Sheets berhasil diatur.');
        } else {
            console.log('[SheetsManager] ⚠️ Instance sudah ada, tidak di-overwrite');
        }
    }

    /**
     * Mendapatkan ID spreadsheet yang aktif berdasarkan konfigurasi
     * @returns {string} ID spreadsheet yang aktif
     */
    getActiveSpreadsheetId() {
        const activeSheetId = config.googleSheet.useNewSheet 
            ? config.googleSheet.newSheetId 
            : config.googleSheet.sheetId;
        
        console.log(`[SheetsManager] Menggunakan spreadsheet: ${config.googleSheet.useNewSheet ? 'BARU' : 'LAMA'} (${activeSheetId})`);
        return activeSheetId;
    }

    /**
     * Mengambil semua order dari sheet yang ditentukan dengan caching untuk optimasi.
     * @param {string} sheetName Nama sheet, e.g., 'Data Order Driver 1'
     * @returns {Promise<Array>} Array of orders
     */
    async getOrders(sheetName) {
        // OPTIMASI: Kurangi cache TTL untuk response lebih cepat (dari 10 detik ke 3 detik)
        const cacheKey = `${sheetName}_cache`;
        if (this._ordersCache && this._ordersCache[cacheKey] && 
            Date.now() - this._ordersCache[cacheKey].time < 3000) {
            return this._ordersCache[cacheKey].data;
        }
        
        try {
            const range = `${sheetName}!A2:J`; // Baca sampai kolom J (Waktu Klaim, Status Reminder)
            const response = await this.sheets.spreadsheets.values.get({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range,
            });
            
            const data = response.data.values || [];
            
            // Update cache
            if (!this._ordersCache) this._ordersCache = {};
            this._ordersCache[cacheKey] = {
                data: data,
                time: Date.now()
            };
            
            return data;
        } catch (error) {
            console.error(`[SheetsManager] Gagal mengambil order dari ${sheetName}:`, error);
            // Kembalikan array kosong jika sheet tidak ada atau error
            return [];
        }
    }

    /**
     * Mengambil semua data driver dengan caching untuk optimasi.
     * @returns {Promise<Array>} Array of drivers
     */
    async getDrivers() {
        // OPTIMASI: Kurangi cache TTL untuk response lebih cepat (dari 30 detik ke 15 detik)
        if (this._driversCache && Date.now() - this._driversCacheTime < 15000) {
            return this._driversCache;
        }
        
        const range = 'Data Driver!A2:M'; // Diperluas ke kolom M untuk Total Pendapatan
        const response = await this.sheets.spreadsheets.values.get({
            spreadsheetId: this.getActiveSpreadsheetId(),
            range,
        });
        
        // Update cache
        this._driversCache = response.data.values || [];
        this._driversCacheTime = Date.now();
        
        return this._driversCache;
    }

    /**
     * Mengambil data driver spesifik berdasarkan nomor WhatsApp.
     * @param {string} waNumber Nomor WhatsApp tanpa @s.whatsapp.net
     * @returns {Promise<object|null>} Objek data driver atau null
     */
    async getDriverByWaNumber(waNumber) {
        try {
            const drivers = await this.getDrivers();
            const target = String(waNumber).trim().toLowerCase();
            // Cari driver dengan nomor WhatsApp yang sudah di-trim dan lowercase
            const driverRow = drivers.find(row => normalizeDriverId(row[3]) === normalizeDriverId(target));
            if (driverRow) {
                return driverRow; // Kembalikan array driverRow agar kompatibel dengan hybrid system
            }
            return null;
        } catch (error) {
            console.error(`[SheetsManager] Gagal mengambil driver dengan WA ${waNumber}:`, error);
            return null;
        }
    }

    /**
     * Mengambil data driver berdasarkan ID driver.
     * @param {string} driverId ID driver (dengan atau tanpa #)
     * @returns {Promise<object|null>} Objek data driver atau null
     */
    async getDriverById(driverId) {
        try {
            const drivers = await this.getDrivers();
            
            // Normalisasi driverId untuk mencari yang benar
            const normalizedDriverId = String(driverId || '').trim().replace(/^#+/, ''); // Hapus semua hash di awal
            
            // Cari driver dengan berbagai kemungkinan format
            let driverData = drivers.find(d => {
                const sheetDriverId = normalizeDriverId(String(d[0] || '').trim());
                return sheetDriverId === normalizedDriverId;
            });
            
            // Jika tidak ditemukan, coba cari dengan format yang berbeda
            if (!driverData) {
                driverData = drivers.find(d => {
                    const sheetDriverId = normalizeDriverId(String(d[0] || '').trim());
                    return sheetDriverId === `#${normalizedDriverId}` || 
                           sheetDriverId === `##${normalizedDriverId}` ||
                           sheetDriverId === normalizedDriverId;
                });
            }
            
            if (!driverData) {
                console.log(`[SheetsManager] Driver dengan ID #${driverId} (normalized: ${normalizedDriverId}) tidak ditemukan`);
                return null;
            }
            
            // Return dalam format yang konsisten
            return {
                id: driverData[0],           // ID Driver
                name: driverData[1],         // Nama Driver
                waNumber: driverData[3],     // Nomor WA
                balance: driverData[4],      // Saldo
                status: driverData[2],       // Status
                rawData: driverData          // Data mentah untuk kompatibilitas
            };
            
        } catch (error) {
            console.error(`[SheetsManager] Gagal mengambil driver dengan ID ${driverId}:`, error);
            return null;
        }
    }

    /**
     * Mengambil semua data dari sheet History_Saldo.
     * @returns {Promise<Array>} Array of saldo history
     */
    async getSaldoHistory() {
        try {
            const range = 'History_Saldo!A2:H';
            const response = await this.sheets.spreadsheets.values.get({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range,
            });
            return response.data.values || [];
        } catch (error) {
            console.error(`[SheetsManager] Gagal mengambil History_Saldo:`, error);
            return [];
        }
    }

    /**
     * Mengupdate status order di baris tertentu pada sheet tertentu.
     * @param {string} sheetName Nama sheet
     * @param {number} row Nomor baris (1-indexed)
     * @param {string} status Status baru
     * @param {string} driverName Nama driver (opsional)
     * @param {string} driverCode ID driver (opsional)
     * @param {string} note Catatan (opsional)
     */
    async updateOrderStatus(sheetName, row, status, driverName = '', driverCode = '', note = '') {
        if (status === 'Dibatalkan') {
            // Gunakan fungsi khusus untuk order yang dibatalkan
            return this.updateCancelledOrder(sheetName, row, note);
        } else if (status === 'Diklaim' && driverName && driverCode) {
            // Gunakan fungsi khusus untuk order yang diklaim
            return this.updateClaimedOrder(sheetName, row, status, driverName, driverCode);
        } else {
            // Update status saja
            const range = `${sheetName}!E${row}`;
            await this.sheets.spreadsheets.values.update({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range,
                valueInputOption: 'RAW',
                resource: {
                    values: [[status]],
                },
            });
        }
    }

    /**
     * Mengupdate order yang diklaim dengan status, driver, dan waktu klaim.
     * @param {string} sheetName
     * @param {number} row
     * @param {string} status
     * @param {string} driverName
     * @param {string} driverCode
     */
    async updateClaimedOrder(sheetName, row, status, driverName, driverCode) {
        // Format waktu klaim sesuai dengan parseClaimTime: "22/06/2025 09:30:00"
        // GUNAKAN WITA (Asia/Makassar)!
        const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Makassar' }));
        const day = String(now.getDate()).padStart(2, '0');
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const year = now.getFullYear();
        const hour = String(now.getHours()).padStart(2, '0');
        const minute = String(now.getMinutes()).padStart(2, '0');
        const second = String(now.getSeconds()).padStart(2, '0');
        const timestamp = `${day}/${month}/${year} ${hour}:${minute}:${second}`;
        
        const range = `${sheetName}!E${row}:I${row}`; // E=Status, F=DriverName, G=DriverCode, H=WaktuKlaim, I=StatusReminder
        await this.sheets.spreadsheets.values.update({
            spreadsheetId: this.getActiveSpreadsheetId(),
            range,
            valueInputOption: 'RAW',
            resource: {
                values: [[status, driverName, driverCode, timestamp, 'none']], // Reset status reminder ke 'none'
            },
        });
        
        // Invalidate cache orders karena ada perubahan
        this.invalidateCache('orders');
        
        console.log(`[SheetsManager] ✅ Order diklaim dengan waktu (WITA): ${timestamp}`);
    }

    /**
     * Mengupdate order yang dibatalkan. Status diubah kembali menjadi "Menunggu"
     * agar bisa diproses ulang oleh sistem.
     * @param {string} sheetName Nama sheet
     * @param {number} row Nomor baris
     * @param {string} note Catatan pembatalan
     */
    async updateCancelledOrder(sheetName, row, note) {
        // Kolom E: Status, F: Nama Driver, G: ID Driver, H: Waktu Klaim, I: Status Reminder, J: Note
        const range = `${sheetName}!E${row}:J${row}`;
        await this.sheets.spreadsheets.values.update({
            spreadsheetId: this.getActiveSpreadsheetId(),
            range,
            valueInputOption: 'RAW',
            resource: {
                // Set status ke "Menunggu", kosongkan info driver, dan tambahkan note
                values: [['Menunggu', '', '', '', 'none', note]],
            },
        });
        console.log(`[SheetsManager] ✅ Order di baris ${row} dikembalikan ke "Menunggu" dengan catatan: ${note}`);
    }
    
    /**
     * Menambah order baru ke sheet.
     * @param {string} sheetName
     * @param {Array} values
     */
    async addOrder(sheetName, values) {
        // Cari baris kosong terakhir untuk sheet spesifik
        const response = await this.sheets.spreadsheets.values.get({
            spreadsheetId: this.getActiveSpreadsheetId(),
            range: `${sheetName}!A:A`,
        });
        const nextRow = (response.data.values || []).length + 1;
        
        // Pastikan values memiliki 14 kolom (A-N)
        const extendedValues = [...values];
        while (extendedValues.length < 14) {
            extendedValues.push(''); // Tambah kolom kosong jika kurang
        }
        
        await this.sheets.spreadsheets.values.update({
            spreadsheetId: this.getActiveSpreadsheetId(),
            range: `${sheetName}!A${nextRow}:N${nextRow}`, // Update sampai kolom N
            valueInputOption: 'RAW',
            resource: {
                values: [extendedValues],
            },
        });
    }

    /**
     * Update order di baris tertentu (alias untuk addOrder dengan baris spesifik)
     * @param {string} sheetName
     * @param {number} row
     * @param {Array} values
     */
    async updateOrders(sheetName, row, values) {
        // Pastikan values adalah array of arrays
        let extendedValues;
        if (Array.isArray(values[0])) {
            // Jika sudah array of arrays, gunakan yang pertama
            extendedValues = [...values[0]];
        } else {
            // Jika array tunggal, gunakan langsung
            extendedValues = [...values];
        }
        
        // Pastikan values memiliki 14 kolom (A-N)
        while (extendedValues.length < 14) {
            extendedValues.push(''); // Tambah kolom kosong jika kurang
        }
        
        await this.sheets.spreadsheets.values.update({
            spreadsheetId: this.getActiveSpreadsheetId(),
            range: `${sheetName}!A${row}:N${row}`, // Update sampai kolom N
            valueInputOption: 'RAW',
            resource: {
                values: [extendedValues],
            },
        });
    }

    /**
     * Menghapus order dari sheet.
     * @param {string} sheetName
     * @param {number} rowIndex 0-indexed row index
     */
    async deleteOrder(sheetName, rowIndex) {
        return this.deleteRow(sheetName, rowIndex);
    }

    /**
     * Mengupdate saldo dan timestamp driver.
     * @param {number} row
     * @param {number} newBalance
     */
    async updateDriverBalance(row, newBalance) {
        const range = `Data Driver!E${row}:F${row}`;
        await this.sheets.spreadsheets.values.update({
            spreadsheetId: this.getActiveSpreadsheetId(),
            range,
            valueInputOption: 'USER_ENTERED', // Agar format angka benar
            resource: {
                values: [[newBalance, new Date().toLocaleString('id-ID', { timeZone: 'Asia/Makassar' })]],
            },
        });
        
        // Invalidate cache drivers karena ada perubahan saldo
        this.invalidateCache('drivers');
        console.log(`[SheetsManager] ✅ Saldo driver berhasil diupdate ke Rp${newBalance.toLocaleString('id-ID')}`);
    }

    /**
     * Mengupdate statistik order bulanan dan total untuk driver.
     * @param {string} waNumber Nomor WA driver
     * @param {number} orderIncrement Jumlah order baru (biasanya 1)
     * @param {number} commissionIncrement Jumlah komisi baru
     * @param {number} pendapatanIncrement Jumlah pendapatan baru
     */
    async updateDriverStats(waNumber, orderIncrement, commissionIncrement, pendapatanIncrement) {
        try {
            console.log(`[SheetsManager] 📊 Update stats untuk driver ${waNumber}: +${orderIncrement} order, +${commissionIncrement} komisi, +${pendapatanIncrement} pendapatan`);
            
            const drivers = await this.getDrivers();
            // PERBAIKAN: Cari berdasarkan kolom D (index 3) yang berisi nomor WA
            const driverIndex = drivers.findIndex(row => normalizeDriverId(row[3]) === normalizeDriverId(waNumber));

            if (driverIndex === -1) {
                console.error(`[SheetsManager] Driver dengan WA ${waNumber} tidak ditemukan untuk update stats.`);
                return;
            }

            const driverRowData = drivers[driverIndex];
            const rowIndex = driverIndex + 2; // +2 karena 0-indexed dan header

            // Ambil nilai saat ini dari data yang sudah dibaca dengan parsing yang lebih robust
            const currentMonthOrders = parseInt(String(driverRowData[6] || '0').replace(/[^\d]/g, ''), 10) || 0;
            const currentMonthKomisi = parseFloat(String(driverRowData[7] || '0').replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;
            const currentTotalOrders = parseInt(String(driverRowData[11] || '0').replace(/[^\d]/g, ''), 10) || 0;
            const currentMonthPendapatan = parseFloat(String(driverRowData[12] || '0').replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;

            // Hitung nilai baru
            const newMonthOrders = currentMonthOrders + orderIncrement;
            const newMonthKomisi = currentMonthKomisi + commissionIncrement;
            const newTotalOrders = currentTotalOrders + orderIncrement;
            const newMonthPendapatan = currentMonthPendapatan + pendapatanIncrement;
            
            console.log(`[SheetsManager] 📈 Current: ${currentMonthOrders} orders, ${currentMonthKomisi} komisi, ${currentTotalOrders} total, ${currentMonthPendapatan} pendapatan`);
            console.log(`[SheetsManager] 📈 New: ${newMonthOrders} orders, ${newMonthKomisi} komisi, ${newTotalOrders} total, ${newMonthPendapatan} pendapatan`);
            
            // Kolom yang akan diupdate adalah G (Order Bulan Ini), H (Komisi Bulan Ini), L (Total Order), M (Pendapatan)
            const rangeG = `Data Driver!G${rowIndex}`;
            const rangeH = `Data Driver!H${rowIndex}`;
            const rangeL = `Data Driver!L${rowIndex}`;
            const rangeM = `Data Driver!M${rowIndex}`;

            // Update G, H, L, M secara terpisah untuk menghindari penimpaan kolom di antaranya
            // PERBAIKAN: Gunakan RAW value input option untuk angka
            await this.sheets.spreadsheets.values.batchUpdate({
                spreadsheetId: this.getActiveSpreadsheetId(),
                resource: {
                    valueInputOption: 'RAW', // Gunakan RAW untuk angka
                    data: [
                        { range: rangeG, values: [[newMonthOrders]] },
                        { range: rangeH, values: [[newMonthKomisi]] },
                        { range: rangeL, values: [[newTotalOrders]] },
                        { range: rangeM, values: [[newMonthPendapatan]] }
                    ]
                }
            });

            // Invalidate cache drivers karena ada perubahan
            this.invalidateCache('drivers');

            console.log(`[SheetsManager] ✅ Statistik driver ${waNumber} berhasil diperbarui.`);
            console.log(`[SheetsManager] ✅ Order bulan ini: ${currentMonthOrders} → ${newMonthOrders}`);
            console.log(`[SheetsManager] ✅ Komisi bulan ini: ${currentMonthKomisi} → ${newMonthKomisi}`);
            console.log(`[SheetsManager] ✅ Total order: ${currentTotalOrders} → ${newTotalOrders}`);
            console.log(`[SheetsManager] ✅ Pendapatan bulan ini: ${currentMonthPendapatan} → ${newMonthPendapatan}`);

        } catch (error) {
            console.error(`[SheetsManager] ❌ Gagal update statistik driver ${waNumber}:`, error);
            throw error;
        }
    }

    /**
     * Mencatat transaksi ke History_Saldo.
     * @param {Array<any>} values Data transaksi dalam array tunggal
     */
    async logSaldoTransaction(values) {
        await this.sheets.spreadsheets.values.append({
            spreadsheetId: this.getActiveSpreadsheetId(),
            range: 'History_Saldo!A:H', // Diperluas hingga kolom H
            valueInputOption: 'USER_ENTERED',
            insertDataOption: 'INSERT_ROWS',
            resource: {
                values,
            },
        });
    }

    /**
     * Menghapus baris dari sheet.
     * @param {string} sheetTitle
     * @param {number} rowIndex 0-indexed row index
     */
    async deleteRow(sheetTitle, rowIndex) {
         const spreadsheet = await this.sheets.spreadsheets.get({
            spreadsheetId: this.getActiveSpreadsheetId()
        });
        
        const sheet = spreadsheet.data.sheets.find(s => s.properties.title === sheetTitle);
        if (!sheet) {
            throw new Error(`Sheet "${sheetTitle}" tidak ditemukan`);
        }
        
        const sheetId = sheet.properties.sheetId;

        await this.sheets.spreadsheets.batchUpdate({
            spreadsheetId: this.getActiveSpreadsheetId(),
            resource: {
                requests: [{
                    deleteDimension: {
                        range: {
                            sheetId: sheetId,
                            dimension: 'ROWS',
                            startIndex: rowIndex,
                            endIndex: rowIndex + 1
                        }
                    }
                }]
            }
        });
    }

    /**
     * Mengambil order yang sudah diklaim dengan informasi waktu klaim
     * @param {string} sheetName Nama sheet
     * @returns {Promise<Array>} Array of claimed orders with timestamp
     */
    async getClaimedOrdersWithTime(sheetName) {
        try {
            const orders = await this.getOrders(sheetName);
            return orders.filter(order => order[4] === 'Diklaim' && order[7]); // Status = Diklaim dan ada waktu klaim
        } catch (error) {
            console.error(`[SheetsManager] Gagal mengambil claimed orders dari ${sheetName}:`, error);
            return [];
        }
    }

    /**
     * Mengupdate waktu klaim saat order diklaim
     * @param {string} sheetName Nama sheet
     * @param {number} row Nomor baris (1-indexed)
     * @param {string} timestamp Timestamp waktu klaim
     */
    async updateClaimTime(sheetName, row, timestamp) {
        try {
            const range = `${sheetName}!H${row}`; // Kolom H = Waktu Klaim
            await this.sheets.spreadsheets.values.update({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range,
                valueInputOption: 'RAW',
                resource: {
                    values: [[timestamp]],
                },
            });
            console.log(`[SheetsManager] ✅ Waktu klaim berhasil diupdate untuk ${sheetName} baris ${row}`);
        } catch (error) {
            console.error(`[SheetsManager] ❌ Gagal update waktu klaim untuk ${sheetName} baris ${row}:`, error);
            throw error;
        }
    }

    /**
     * Mengupdate status reminder untuk order
     * @param {string} sheetName Nama sheet
     * @param {number} row Nomor baris (1-indexed)
     * @param {string} reminderStatus Status reminder (30min, 60min, 120min, completed)
     */
    async updateReminderStatus(sheetName, row, reminderStatus) {
        try {
            const range = `${sheetName}!I${row}`; // Kolom I = Status Reminder
            await this.sheets.spreadsheets.values.update({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range,
                valueInputOption: 'RAW',
                resource: {
                    values: [[reminderStatus]],
                },
            });
            console.log(`[SheetsManager] ✅ Status reminder berhasil diupdate untuk ${sheetName} baris ${row}: ${reminderStatus}`);
        } catch (error) {
            console.error(`[SheetsManager] ❌ Gagal update status reminder untuk ${sheetName} baris ${row}:`, error);
            throw error;
        }
    }

    /**
     * Reset status reminder untuk order (saat order selesai/dibatalkan)
     * @param {string} sheetName Nama sheet
     * @param {number} row Nomor baris (1-indexed)
     */
    async resetReminderStatus(sheetName, row) {
        try {
            const range = `${sheetName}!H${row}:I${row}`; // Reset Waktu Klaim dan Status Reminder
            await this.sheets.spreadsheets.values.update({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range,
                valueInputOption: 'RAW',
                resource: {
                    values: [['', '']], // Kosongkan waktu klaim dan status reminder
                },
            });
            console.log(`[SheetsManager] ✅ Status reminder berhasil direset untuk ${sheetName} baris ${row}`);
        } catch (error) {
            console.error(`[SheetsManager] ❌ Gagal reset status reminder untuk ${sheetName} baris ${row}:`, error);
            throw error;
        }
    }

    /**
     * Mereset statistik bulanan semua driver ke 0.
     * Kolom yang direset: G (Order Bulan Ini), H (Komisi Bulan Ini), M (Pendapatan Bulan Ini).
     */
    async resetMonthlyDriverStats() {
        try {
            console.log('[SheetsManager] 🔄 Memulai proses reset statistik bulanan...');
            const drivers = await this.getDrivers();
            if (drivers.length === 0) {
                console.log('[SheetsManager] 🤷 Tidak ada data driver untuk direset.');
                return;
            }

            const range = `Data Driver!G2:M${drivers.length + 1}`;
            
            // Siapkan data baru, di mana kolom bulanan di-nol-kan
            const newValues = drivers.map(driver => [
                0, // G: Order Bulan Ini
                0, // H: Komisi Bulan Ini
                driver[8] || 'N/A', // I: Rating (tidak berubah)
                driver[9] || 'Aman',  // J: Status Pelanggaran (tidak berubah)
                driver[10] || 'Aktif',// K: Status (tidak berubah)
                driver[11] || 0,    // L: Jumlah Order Total (tidak berubah)
                0  // M: Total Pendapatan Bulan Ini
            ]);

            await this.sheets.spreadsheets.values.update({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range,
                valueInputOption: 'USER_ENTERED',
                resource: {
                    values: newValues,
                },
            });

            console.log(`[SheetsManager] ✅ Berhasil mereset statistik bulanan untuk ${drivers.length} driver.`);
        } catch (error)
        {
            console.error('[SheetsManager] ❌ Gagal total saat mereset statistik bulanan:', error);
            throw error;
        }
    }

    /**
     * Mencatat statistik harian ke sheet "Statistik Harian Bulanan".
     * @param {string} tanggal Tanggal dalam format DD/MM/YYYY
     * @param {object} stats Objek statistik harian
     */
    async logDailyStats(tanggal, stats) {
        try {
            // Cek apakah data untuk tanggal ini sudah ada
            const existingStats = await this.getDailyStats(tanggal);
            if (existingStats.length > 0) {
                console.log(`[SheetsManager] 🟡 Statistik untuk tanggal ${tanggal} sudah ada, tidak ditambahkan lagi.`);
                return;
            }

            const values = [[
                tanggal,
                stats.totalOrders || 0,
                stats.completedOrders || 0,
                stats.cancelledOrders || 0,
                stats.totalPendapatan || 0,
                stats.totalKomisi || 0,
                stats.activeDrivers || 0,
                stats.avgOrderValue || 0,
                stats.notes || ''
            ]];

            await this.sheets.spreadsheets.values.append({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range: 'Statistik Harian Bulanan!A:I',
                valueInputOption: 'USER_ENTERED',
                insertDataOption: 'INSERT_ROWS',
                resource: { values },
            });

            console.log(`[SheetsManager] ✅ Statistik harian ${tanggal} berhasil dicatat.`);
        } catch (error) {
            console.error(`[SheetsManager] ❌ Gagal mencatat statistik harian ${tanggal}:`, error);
        }
    }

    /**
     * Mengambil statistik harian dari sheet "Statistik Harian Bulanan".
     * @param {string} tanggal Tanggal dalam format DD/MM/YYYY (opsional)
     * @returns {Promise<Array>} Array statistik harian
     */
    async getDailyStats(tanggal = null) {
        try {
            const range = 'Statistik Harian Bulanan!A2:I';
            const response = await this.sheets.spreadsheets.values.get({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range,
            });

            const stats = response.data.values || [];
            if (!tanggal) {
                return stats;
            }
            
            return stats.filter(stat => stat && stat[0] === tanggal);

        } catch (error) {
            console.error('[SheetsManager] ❌ Gagal mengambil statistik harian:', error);
            return [];
        }
    }

    /**
     * Menghitung statistik bulanan berdasarkan data harian yang tersimpan.
     * @param {number} bulan Bulan (1-12)
     * @param {number} tahun Tahun
     * @returns {Promise<object|null>} Objek statistik bulanan
     */
    async getMonthlyStats(bulan, tahun) {
        try {
            const dailyStats = await this.getDailyStats();
            
            const monthlyData = dailyStats.filter(stat => {
                if (!stat || !stat[0]) return false;
                const dateParts = stat[0].split('/');
                if (dateParts.length !== 3) return false;
                const statMonth = parseInt(dateParts[1], 10);
                const statYear = parseInt(dateParts[2], 10);
                return statMonth === bulan && statYear === tahun;
            });

            if (monthlyData.length === 0) return null;

            const totals = monthlyData.reduce((acc, stat) => {
                acc.completedOrders += parseInt(stat[2] || '0', 10);
                acc.totalPendapatan += parseInt(stat[4] || '0', 10);
                acc.totalKomisi += parseInt(stat[5] || '0', 10);
                if ((parseInt(stat[6] || '0', 10)) > acc.activeDrivers) {
                    acc.activeDrivers = parseInt(stat[6] || '0', 10);
                }
                return acc;
            }, {
                completedOrders: 0,
                totalPendapatan: 0,
                totalKomisi: 0,
                activeDrivers: 0
            });

            return {
                bulan: bulan,
                tahun: tahun,
                totalHari: monthlyData.length,
                completedOrders: totals.completedOrders,
                totalPendapatan: totals.totalPendapatan,
                totalKomisi: totals.totalKomisi,
                avgOrderValue: totals.completedOrders > 0 ? Math.round(totals.totalPendapatan / totals.completedOrders) : 0,
                activeDrivers: totals.activeDrivers,
            };

        } catch (error) {
            console.error('[SheetsManager] ❌ Gagal menghitung statistik bulanan:', error);
            return null;
        }
    }

    /**
     * Membuat sheet baru di spreadsheet
     * @param {string} sheetName - Nama sheet yang akan dibuat
     */
    async createSheet(sheetName) {
        try {
            const request = {
                addSheet: {
                    properties: {
                        title: sheetName
                    }
                }
            };

            await this.sheets.batchUpdate({
                spreadsheetId: this.getActiveSpreadsheetId(),
                requestBody: {
                    requests: [request]
                }
            });

            console.log(`[SheetsManager] ✅ Sheet "${sheetName}" berhasil dibuat`);
        } catch (error) {
            console.error(`[SheetsManager] ❌ Error membuat sheet "${sheetName}":`, error);
            throw error;
        }
    }

    /**
     * Menulis data ke sheet tertentu
     * @param {string} sheetName - Nama sheet
     * @param {Array} data - Data yang akan ditulis
     */
    async writeToSheet(sheetName, data) {
        try {
            await this.sheets.spreadsheets.values.update({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range: `${sheetName}!A1`,
                valueInputOption: 'RAW',
                resource: {
                    values: data
                }
            });

            console.log(`[SheetsManager] ✅ Data berhasil ditulis ke sheet "${sheetName}"`);
        } catch (error) {
            console.error(`[SheetsManager] ❌ Error menulis ke sheet "${sheetName}":`, error);
            throw error;
        }
    }

    /**
     * Mengosongkan sheet "Data Order Driver 1"
     */
    async clearSheet(sheetName) {
        try {
            await this.sheets.spreadsheets.values.clear({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range: `${sheetName}!A:Z`
            });

            console.log(`[SheetsManager] ✅ Sheet "${sheetName}" berhasil dikosongkan`);
        } catch (error) {
            console.error(`[SheetsManager] ❌ Error mengosongkan sheet "${sheetName}":`, error);
            throw error;
        }
    }

    /**
     * Reset ID counter ke 1
     */
    async resetOrderId() {
        try {
            // Reset ID counter di sheet konfigurasi atau file lokal
            // Untuk sementara, kita set ID counter ke 1
            this.currentOrderId = 1;
            
            console.log('[SheetsManager] ✅ ID counter berhasil direset ke 1');
        } catch (error) {
            console.error('[SheetsManager] ❌ Error reset ID counter:', error);
            throw error;
        }
    }

    /**
     * Menambahkan data ke sheet arsip (append, tidak overwrite)
     * @param {string} sheetName - Nama sheet
     * @param {Array} data - Data yang akan ditambahkan
     */
    async appendToSheet(sheetName, data) {
        try {
            if (!this.sheets) {
                throw new Error('Google Sheets API belum diinisialisasi. Panggil setSheetsInstance() sebelum appendToSheet.');
            }
            if (!sheetName || !Array.isArray(data) || data.length === 0) {
                throw new Error(`Parameter tidak valid: sheetName="${sheetName}", data.length=${data ? data.length : 0}`);
            }
            await this.sheets.spreadsheets.values.append({
                spreadsheetId: this.getActiveSpreadsheetId(),
                range: `${sheetName}!A1`,
                valueInputOption: 'RAW',
                insertDataOption: 'INSERT_ROWS',
                resource: { values: data }
            });
            console.log(`[SheetsManager] ✅ Data berhasil ditambahkan ke sheet "${sheetName}"`);
        } catch (error) {
            console.error(`[SheetsManager] ❌ Error menambahkan ke sheet "${sheetName}":`, error);
            throw error;
        }
    }

    /**
     * Invalidate cache untuk memaksa refresh data
     * @param {string} type Jenis cache yang di-invalidate ('drivers', 'orders', atau 'all')
     */
    invalidateCache(type = 'all') {
        if (type === 'all' || type === 'drivers') {
            this._driversCache = null;
            this._driversCacheTime = 0;
        }
        if (type === 'all' || type === 'orders') {
            this._ordersCache = null;
        }
        console.log(`[SheetsManager] Cache ${type} di-invalidate`);
    }
}

// Export class agar bisa diinstansiasi di file lain
module.exports = SheetsManager;