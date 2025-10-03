# 📁 File Structure Guide

Panduan lengkap struktur file dan fungsi setiap komponen dalam proyek WhatsApp Bot Admin.

## 🏗️ Struktur Utama

```
Whatsapp Bot Admin 1 Driver/
├── 📄 index.js                 # Entry point utama
├── 📄 config.js                # Konfigurasi aplikasi
├── 📄 package.json             # Dependensi dan script
├── 📄 .env                     # Environment variables
├── 📄 ecosystem.config.js      # Konfigurasi PM2
├── 📄 README.md                # Dokumentasi utama
│
├── 🔧 Core Modules/
│   ├── 📄 orderProcessor.js    # Prosesor order dari Google Sheets
│   ├── 📄 orderManager.js      # Manajer pengiriman order
│   ├── 📄 sessionManager.js    # Manajer session WhatsApp
│   └── 📄 adminCommands.js     # Sistem perintah admin
│
├── 🧪 Testing & Debug/
│   ├── 📄 test-rolling-system.js
│   ├── 📄 debug-order.js
│   ├── 📄 test-format-order.js
│   ├── 📄 test-sequential-id.js
│   ├── 📄 test-single-order.js
│   ├── 📄 debug-sheet.js
│   ├── 📄 debug-rolling.js
│   ├── 📄 debug-group.js
│   └── 📄 simple-debug.js
│
├── 🛠️ Utilities/
│   ├── 📄 fix-conflict.js      # Perbaikan conflict session
│   ├── 📄 check-interval.js    # Pengecekan interval
│   ├── 📄 bot-manager.sh       # Script manajemen bot
│   ├── 📄 clean-logs.sh        # Pembersihan log
│   └── 📄 setup-vps.sh         # Setup VPS
│
└── 📚 Documentation/
    ├── 📄 ADMIN_COMMANDS_GUIDE.md
    ├── 📄 ADMIN_ORDER_COMMANDS.md
    ├── 📄 GROUP_NOTIFICATIONS_GUIDE.md
    ├── 📄 FILE_STRUCTURE_GUIDE.md
    ├── 📄 CONFLICT_RESOLUTION_GUIDE.md
    └── 📄 ROLLING_SYSTEM_FIX.md
```

## 📋 Detail File Utama

### **1. 🚀 `index.js` (Main Entry Point)**
```javascript
// Import dependencies
const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const config = require('./config');
const orderProcessor = require('./orderProcessor');
const sessionManager = require('./sessionManager');
const orderManager = require('./orderManager');
const adminCommands = require('./adminCommands');

// Main functions
async function connectToWhatsApp() { ... }
```

**Fungsi:**
- Entry point utama aplikasi
- Setup koneksi WhatsApp
- Handle connection events
- Integrasi semua modul

### **2. ⚙️ `config.js` (Configuration)**
```javascript
const config = {
  googleSheet: {
    sheetId: process.env.GOOGLE_SHEET_ID
  },
  whatsapp: {
    groupId: process.env.WHATSAPP_GROUP_ID,
    sessionPath: './whatsapp-session'
  }
};
```

**Fungsi:**
- Centralized configuration
- Environment variables management
- Google Sheets & WhatsApp settings

### **3. 📦 `orderProcessor.js` (Order Processing)**
```javascript
// Order processing functions
async function readOrdersFromSheet() { ... }
async function validateDriver(driverId) { ... }
async function updateOrderStatus(orderId, driverId, status) { ... }
```

**Fungsi:**
- Baca data dari Google Sheets
- Validasi driver
- Update status order
- Format pesan order

### **4. 🔄 `orderManager.js` (Order Management)**
```javascript
// Order management variables
let orderSendingInterval = null;
let isOrderSendingActive = false;

// Order management functions
function setupOrderSendingInterval(sock, isInitial = false) { ... }
function clearOrderSendingInterval() { ... }
```

**Fungsi:**
- Manajemen interval pengiriman order
- Rolling system untuk order
- Status tracking order sending

### **5. 👨‍💼 `adminCommands.js` (Admin Commands)**
```javascript
// Admin configuration
const ADMIN_NUMBERS = ['6282272332855', '6282252662511'];
const ADMIN_COMMANDS = {
  '!restart': 'Restart bot via PM2',
  '!status': 'Cek status bot',
  '!logs': 'Cek log terbaru',
  '!health': 'Cek kesehatan sistem'
};

// Admin command handlers
async function handleAdminCommand(sock, sender, command, globalState) { ... }
```

**Fungsi:**
- Handle admin commands via WhatsApp
- PM2 restart functionality
- Status monitoring
- Health checks

### **6. 🔐 `sessionManager.js` (Session Management)**
```javascript
// Session management variables
let connectionStatus = {
  isConnected: false,
  conflictDetected: false,
  conflictRetryCount: 0
};

// Session management functions
function setConnectionStatus(status) { ... }
function handleSessionConflict() { ... }
```

**Fungsi:**
- Manajemen status koneksi
- Conflict detection & resolution
- Session cleanup
- Reconnection logic

## 🧪 Testing & Debug Files

### **Testing Files:**
- `test-rolling-system.js` - Test sistem rolling order
- `test-format-order.js` - Test format pesan order
- `test-sequential-id.js` - Test ID sequential
- `test-single-order.js` - Test single order processing

### **Debug Files:**
- `debug-order.js` - Debug order processing
- `debug-sheet.js` - Debug Google Sheets integration
- `debug-rolling.js` - Debug rolling system
- `debug-group.js` - Debug grup notifications
- `simple-debug.js` - Debug sederhana

## 🛠️ Utility Files

### **Scripts:**
- `fix-conflict.js` - Perbaikan session conflict
- `check-interval.js` - Pengecekan interval
- `bot-manager.sh` - Script manajemen bot
- `clean-logs.sh` - Pembersihan log
- `setup-vps.sh` - Setup VPS Ubuntu

## 📚 Documentation Files

### **Guides:**
- `ADMIN_COMMANDS_GUIDE.md` - Panduan perintah admin
- `ADMIN_ORDER_COMMANDS.md` - Panduan order admin
- `GROUP_NOTIFICATIONS_GUIDE.md` - Panduan notifikasi grup
- `CONFLICT_RESOLUTION_GUIDE.md` - Panduan resolusi conflict
- `ROLLING_SYSTEM_FIX.md` - Perbaikan sistem rolling

## 🔧 Setup & Installation

### **1. Initial Setup**
```bash
# Clone repository
git clone <repository-url>
cd whatsapp-bot-admin

# Install dependencies
npm install

# Setup environment
cp .env.example .env
# Edit .env dengan kredensial Anda
```

### **2. Configuration**
```bash
# Edit config.js atau .env
GOOGLE_SHEET_ID=your_sheet_id
GOOGLE_SERVICE_ACCOUNT_EMAIL=your_service_account
GOOGLE_PRIVATE_KEY=your_private_key
WHATSAPP_GROUP_ID=your_group_id
```

### **3. Running**
```bash
# Development
npm start

# Production dengan PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

## 🔍 Troubleshooting

### **Common Issues:**
1. **Session Conflict** - Gunakan `fix-conflict.js`
2. **Google Sheets Error** - Cek kredensial dan permissions
3. **Admin Commands Not Working** - Cek nomor admin di `adminCommands.js`

### **Debug Commands:**
```bash
# Test rolling system
node test-rolling-system.js

# Debug order processing
node debug-order.js

# Check intervals
node check-interval.js
```

## 📊 Monitoring

### **Log Files:**
- Console logs untuk real-time monitoring
- PM2 logs untuk production monitoring
- Admin command logs untuk audit

### **Health Checks:**
- `!status` - Cek status bot
- `!health` - Cek kesehatan sistem
- `!logs` - Cek log terbaru

## 🔄 Version Control

### **Git Structure:**
```
main/
├── feature/admin-commands
├── feature/order-management
├── feature/session-management
└── hotfix/conflict-resolution
```

### **Deployment:**
```bash
# Production deployment
git pull origin main
npm install
pm2 restart whatsapp-bot
```

## 📝 Notes

- Semua file JavaScript menggunakan ES6+ syntax
- Menggunakan async/await untuk operasi asynchronous
- Error handling yang komprehensif
- Logging yang detail untuk debugging
- Modular architecture untuk maintainability 