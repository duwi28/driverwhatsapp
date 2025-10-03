# 📢 Group Notifications Guide

## 🎯 Overview

Sistem notifikasi grup memastikan semua member grup mendapat informasi tentang aktivitas admin dan status bot. Notifikasi dikirim ke grup WhatsApp untuk transparansi dan komunikasi yang lebih baik.

## 📋 Jenis Notifikasi

### **1. 🚀 Startup Notifications**
**Trigger:** Bot berhasil terhubung
**Content:**
```
🤖 **BOT STARTUP**

✅ **Status**: Bot berhasil terhubung
⏰ **Waktu**: 15/12/2023, 14:30:25
📱 **Session**: Tersimpan di auth_info_baileys
📦 **Order System**: Aktif

💡 **Note**: Bot siap menerima dan memproses order.
```

### **2. 🔄 Restart Notifications**
**Trigger:** Bot restart (manual atau otomatis)
**Content:**
```
🔄 **BOT RESTART**

👤 **Admin**: Admin 2855
⏰ **Waktu**: 15/12/2023, 14:30:25
🔄 **Status**: Memulai restart dalam 5 detik

💡 **Note**: Bot akan offline sementara selama proses restart.
```

### **3. ✅ Restart Completion Notifications**
**Trigger:** Bot selesai restart dan terhubung kembali
**Content:**
```
✅ **RESTART SELESAI**

🟢 **Status**: Bot berhasil terhubung kembali
⏰ **Waktu**: 15/12/2023, 14:35:30
📱 **Session**: Menggunakan session yang sama
📦 **Order System**: Aktif kembali

💡 **Note**: Bot siap menerima order kembali.
```

### **4. ⚠️ Status Check Notifications**
**Trigger:** Admin melakukan status check
**Content:**
```
⚠️ **STATUS BOT CHECK**

👤 **Admin**: Admin 2855
⏰ **Waktu**: 15/12/2023, 14:30:25

📊 **Status**:
🟢 **Koneksi**: Terhubung
✅ **Conflict**: Normal

💡 **Note**: Admin sedang melakukan pengecekan status bot.
```

### **5. 🚨 Error Notifications**
**Trigger:** Terjadi error yang memerlukan perhatian
**Content:**
```
🚨 **ERROR DETECTED**

❌ **Error**: Connection timeout
⏰ **Waktu**: 15/12/2023, 14:30:25
🔄 **Action**: Mencoba reconnect otomatis

💡 **Note**: Bot sedang mencoba memperbaiki koneksi.
```

### **6. 📦 Order Notifications**
**Trigger:** Order baru atau update status
**Content:**
```
📦 **ORDER UPDATE**

🆔 **Order ID**: 123
👤 **Driver**: 6282272332855
📋 **Status**: Diklaim
⏰ **Waktu**: 15/12/2023, 14:30:25

💡 **Note**: Order telah diklaim oleh driver.
```

## 🔧 Konfigurasi

### **Group ID Configuration**
```javascript
// config.js
const config = {
  whatsapp: {
    groupId: process.env.WHATSAPP_GROUP_ID
  }
};
```

### **Environment Variable**
```bash
# .env
WHATSAPP_GROUP_ID=123456789@g.us
```

### **Notification Settings**
```javascript
// adminCommands.js
const NOTIFICATION_SETTINGS = {
  enableStartup: true,
  enableRestart: true,
  enableStatusCheck: true,
  enableErrors: true,
  enableOrders: true
};
```

## 📱 Implementation

### **1. Send Notification Function**
```javascript
async function sendGroupNotification(sock, message) {
  try {
    await sock.sendMessage(config.whatsapp.groupId, { text: message });
    console.log('[NOTIFICATION] ✅ Notifikasi terkirim ke grup');
  } catch (error) {
    console.error('[NOTIFICATION] Error kirim notifikasi:', error);
  }
}
```

### **2. Startup Notification**
```javascript
// index.js - connection.open event
if (connection === 'open') {
  const startupMessage = `🤖 **BOT STARTUP**

✅ **Status**: Bot berhasil terhubung
⏰ **Waktu**: ${new Date().toLocaleString('id-ID')}
📱 **Session**: Tersimpan di auth_info_baileys
📦 **Order System**: Aktif

💡 **Note**: Bot siap menerima dan memproses order.`;

  await sendGroupNotification(sock, startupMessage);
}
```

### **3. Restart Notification**
```javascript
// adminCommands.js - handleRestartCommand
const groupNotification = `🔄 **RESTART BOT DIPERINTAHKAN**

👤 **Admin**: ${adminName}
⏰ **Waktu**: ${new Date().toLocaleString('id-ID')}
🔄 **Status**: Memulai restart dalam 5 detik

💡 **Note**: Bot akan offline sementara selama proses restart.`;

await sock.sendMessage(config.whatsapp.groupId, { text: groupNotification });
```

### **4. Status Check Notification**
```javascript
// adminCommands.js - handleStatusCommand
if (!status.connected || status.conflictDetected) {
  const groupStatusNotification = `⚠️ **STATUS BOT CHECK**

👤 **Admin**: ${adminName}
⏰ **Waktu**: ${new Date().toLocaleString('id-ID')}

📊 **Status**:
${!status.connected ? '❌ **Koneksi**: Terputus' : '🟢 **Koneksi**: Terhubung'}
${status.conflictDetected ? '⚠️ **Conflict**: Terdeteksi' : '✅ **Conflict**: Normal'}

💡 **Note**: Admin sedang melakukan pengecekan status bot.`;

  await sock.sendMessage(config.whatsapp.groupId, { text: groupStatusNotification });
}
```

## 🎨 Format & Styling

### **Emoji Usage**
- 🤖 Bot operations
- 🔄 Restart/reboot
- ✅ Success/completion
- ⚠️ Warning/attention
- 🚨 Error/critical
- 📦 Order related
- 👤 User/admin
- ⏰ Time/timestamp
- 💡 Information/note

### **Text Formatting**
- **Bold** untuk judul dan label penting
- `Code` untuk ID dan technical values
- Emoji untuk visual hierarchy
- Line breaks untuk readability

### **Message Structure**
```
🎯 **TITLE**

👤 **User**: Value
⏰ **Time**: Value
📊 **Status**: Value

💡 **Note**: Additional information
```

## ⚙️ Customization

### **1. Custom Notification Messages**
```javascript
const CUSTOM_MESSAGES = {
  startup: "🚀 Bot telah aktif dan siap melayani!",
  restart: "🔄 Bot sedang restart, mohon tunggu...",
  error: "❌ Terjadi masalah, sedang diperbaiki..."
};
```

### **2. Notification Timing**
```javascript
const NOTIFICATION_DELAYS = {
  startup: 2000,    // 2 detik setelah connect
  restart: 5000,    // 5 detik sebelum restart
  completion: 3000  // 3 detik setelah restart
};
```

### **3. Conditional Notifications**
```javascript
// Hanya kirim notifikasi jika ada masalah
if (status.hasError || status.needsAttention) {
  await sendGroupNotification(sock, errorMessage);
}
```

## 🔍 Monitoring & Logs

### **Notification Logs**
```
[NOTIFICATION] ✅ Startup notification sent
[NOTIFICATION] ✅ Restart notification sent
[NOTIFICATION] ❌ Error sending notification: Group not found
```

### **Success Metrics**
- Notification delivery rate
- Response time dari admin
- Error frequency
- User engagement

### **Error Handling**
```javascript
try {
  await sendGroupNotification(sock, message);
} catch (error) {
  console.error('[NOTIFICATION] Error:', error);
  // Fallback: log to file
  fs.appendFileSync('notification-error.log', `${new Date().toISOString()} - ${error.message}\n`);
}
```

## 🚫 Disabling Notifications

### **1. Environment Variable**
```bash
# .env
DISABLE_GROUP_NOTIFICATIONS=true
```

### **2. Code Level**
```javascript
const NOTIFICATIONS_ENABLED = process.env.DISABLE_GROUP_NOTIFICATIONS !== 'true';

if (NOTIFICATIONS_ENABLED) {
  await sendGroupNotification(sock, message);
}
```

### **3. Per Notification Type**
```javascript
const NOTIFICATION_SETTINGS = {
  startup: false,
  restart: true,
  statusCheck: false,
  errors: true
};
```

## 📊 Analytics

### **Notification Statistics**
```javascript
const notificationStats = {
  totalSent: 0,
  successCount: 0,
  errorCount: 0,
  lastSent: null,
  averageResponseTime: 0
};
```

### **Tracking Functions**
```javascript
function trackNotification(type, success, responseTime) {
  notificationStats.totalSent++;
  if (success) {
    notificationStats.successCount++;
  } else {
    notificationStats.errorCount++;
  }
  notificationStats.lastSent = new Date();
  notificationStats.averageResponseTime = 
    (notificationStats.averageResponseTime + responseTime) / 2;
}
```

## 🔧 Troubleshooting

### **Common Issues**

#### **1. Notification Tidak Terkirim**
- **Cek Group ID** - Pastikan ID grup benar
- **Cek Bot Permission** - Pastikan bot bisa kirim pesan
- **Cek Koneksi** - Pastikan bot terhubung
- **Cek Logs** - Lihat error di console

#### **2. Format Pesan Rusak**
- **Cek Emoji** - Pastikan emoji kompatibel
- **Cek Encoding** - Gunakan UTF-8
- **Cek Length** - Jangan terlalu panjang
- **Test Format** - Coba di WhatsApp manual

#### **3. Spam Notifications**
- **Rate Limiting** - Tambah delay antar notifikasi
- **Conditional Logic** - Hanya kirim jika perlu
- **User Preference** - Allow user disable
- **Smart Timing** - Hindari jam sibuk

### **Debug Commands**
```javascript
// Test notification
await sendGroupNotification(sock, "🧪 Test notification");

// Check group status
const groupInfo = await sock.groupMetadata(config.whatsapp.groupId);
console.log('Group info:', groupInfo);

// Check bot permissions
const botParticipant = await sock.groupMetadata(config.whatsapp.groupId);
console.log('Bot permissions:', botParticipant.participants);
```

## 📈 Best Practices

### **1. Content Guidelines**
- **Keep it concise** - Pesan singkat dan jelas
- **Use emojis wisely** - Jangan berlebihan
- **Include timestamps** - Selalu ada waktu
- **Add context** - Jelaskan apa yang terjadi

### **2. Timing Guidelines**
- **Avoid spam** - Jangan kirim terlalu sering
- **Respect timezone** - Gunakan waktu lokal
- **Smart scheduling** - Hindari jam sibuk
- **Batch notifications** - Gabung beberapa notifikasi

### **3. Error Handling**
- **Graceful degradation** - Bot tetap jalan meski notifikasi gagal
- **Retry mechanism** - Coba lagi jika gagal
- **Fallback options** - Log ke file jika perlu
- **User feedback** - Beri tahu user jika ada masalah

## 🔄 Version History

### v1.2.0 - Enhanced Notifications
- ✅ Custom notification messages
- ✅ Conditional notifications
- ✅ Analytics tracking
- ✅ Error handling improvements

### v1.1.0 - Basic Notifications
- ✅ Startup notifications
- ✅ Restart notifications
- ✅ Status check notifications
- ✅ Error notifications

### v1.0.0 - Initial Release
- ✅ Basic group messaging
- ✅ Simple notification format
- ✅ Error logging
- ✅ Configuration options

## 📞 Support

Jika mengalami masalah dengan notifikasi grup:

1. **Cek konfigurasi** - Pastikan Group ID benar
2. **Cek permissions** - Pastikan bot bisa kirim pesan
3. **Cek logs** - Lihat error di console
4. **Test manual** - Coba kirim pesan manual ke grup
5. **Contact developer** - Hubungi developer jika masih bermasalah

---

**Note:** Notifikasi grup adalah fitur penting untuk komunikasi dengan admin dan driver. Pastikan konfigurasi benar dan monitor delivery rate secara berkala. 