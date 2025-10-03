#!/bin/bash

# Script untuk restart WhatsApp Bot dan mengatasi session error
# Author: Assistant
# Date: 2025-06-23

echo "🔄 WhatsApp Bot Restart Script"
echo "================================"
echo ""

# Fungsi untuk backup session
backup_session() {
    if [ -f "/root/bakusam-bot1/session.json" ]; then
        timestamp=$(date +%Y%m%d_%H%M%S)
        backup_file="/root/bakusam-bot1/session_backup_${timestamp}.json"
        cp /root/bakusam-bot1/session.json "$backup_file"
        echo "✅ Session backed up to: $backup_file"
    else
        echo "⚠️ No session.json found to backup"
    fi
}

# Fungsi untuk clear session
clear_session() {
    echo "🧹 Clearing session files..."
    
    if [ -f "/root/bakusam-bot1/session.json" ]; then
        rm -f /root/bakusam-bot1/session.json
        echo "✅ session.json removed"
    fi
    
    if [ -f "/root/bakusam-bot1/store.json" ]; then
        rm -f /root/bakusam-bot1/store.json
        echo "✅ store.json removed"
    fi
    
    if [ -d "/root/bakusam-bot1/session" ]; then
        rm -rf /root/bakusam-bot1/session
        echo "✅ session directory removed"
    fi
}

# Fungsi untuk restart bot
restart_bot() {
    echo "🛑 Stopping WhatsApp Bot..."
    pm2 stop whatsapp-bot
    
    echo "⏳ Waiting 3 seconds..."
    sleep 3
    
    echo "🚀 Starting WhatsApp Bot..."
    pm2 start whatsapp-bot
    
    echo "⏳ Waiting 5 seconds for bot to initialize..."
    sleep 5
    
    # Cek status bot
    if pm2 list | grep -q "whatsapp-bot.*online"; then
        echo "✅ Bot started successfully!"
    else
        echo "❌ Bot failed to start properly"
        echo "📋 Check logs with: pm2 logs whatsapp-bot"
    fi
}

# Fungsi untuk cek log error
check_logs() {
    echo "📊 Checking recent logs..."
    echo "Last 10 lines of bot logs:"
    pm2 logs whatsapp-bot --lines 10 --nostream
}

# Main script
echo "🔍 Detecting session errors..."

# Cek apakah ada session error di log
if pm2 logs whatsapp-bot --nostream | grep -q "Bad MAC\|SessionError\|failed to decrypt"; then
    echo "🚨 Session errors detected!"
    echo ""
    
    # Backup session sebelum clear
    backup_session
    echo ""
    
    # Clear session
    clear_session
    echo ""
    
    # Restart bot
    restart_bot
    echo ""
    
    # Cek logs setelah restart
    check_logs
    echo ""
    
    echo "📱 NEXT STEPS:"
    echo "1. Check bot status: pm2 status whatsapp-bot"
    echo "2. Monitor logs: pm2 logs whatsapp-bot"
    echo "3. Scan QR code if needed"
    echo "4. Test bot functionality"
    
else
    echo "✅ No session errors detected in recent logs"
    echo ""
    echo "🤔 Do you want to restart anyway? (y/n)"
    read -r response
    
    if [[ "$response" =~ ^[Yy]$ ]]; then
        echo ""
        backup_session
        echo ""
        clear_session
        echo ""
        restart_bot
        echo ""
        check_logs
    else
        echo "❌ Restart cancelled"
    fi
fi

echo ""
echo "🎯 Script completed!"
echo "📞 Contact support if issues persist" 

echo "🔄 Restarting WhatsApp Bot..."
echo "📝 Menerapkan perbaikan error handleAdminInput..."

# Stop PM2 process
pm2 stop whatsapp-bot

# Wait a moment
sleep 2

# Start PM2 process
pm2 start whatsapp-bot

# Show status
pm2 status

echo "✅ Bot berhasil restart!"
echo "🔍 Perbaikan yang diterapkan:"
echo "   - Fixed handleAdminInput parameter mismatch"
echo "   - Fixed message.key.remoteJid undefined error"
echo "   - Updated daily stats time to 22:30 WITA" 