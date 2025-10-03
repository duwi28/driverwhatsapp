#!/bin/bash

# Fungsi untuk menampilkan menu
show_menu() {
    echo "=== WhatsApp Bot Manager ==="
    echo "1. Start Bot"
    echo "2. Stop Bot"
    echo "3. Restart Bot"
    echo "4. Show Bot Status"
    echo "5. Show Bot Logs"
    echo "6. Clear Logs"
    echo "7. Exit"
    echo "=========================="
}

# Fungsi untuk memastikan PM2 terinstall
check_pm2() {
    if ! command -v pm2 &> /dev/null; then
        echo "PM2 belum terinstall. Menginstall PM2..."
        npm install -g pm2
    fi
}

# Fungsi untuk memastikan direktori log ada
check_logs_dir() {
    if [ ! -d "logs" ]; then
        mkdir -p logs
    fi
}

# Fungsi untuk start bot
start_bot() {
    echo "Starting WhatsApp Bot..."
    pm2 start ecosystem.config.js
    echo "Bot started successfully!"
}

# Fungsi untuk stop bot
stop_bot() {
    echo "Stopping WhatsApp Bot..."
    pm2 stop whatsapp-bot
    echo "Bot stopped successfully!"
}

# Fungsi untuk restart bot
restart_bot() {
    echo "Restarting WhatsApp Bot..."
    pm2 restart whatsapp-bot
    echo "Bot restarted successfully!"
}

# Fungsi untuk menampilkan status bot
show_status() {
    echo "Bot Status:"
    pm2 show whatsapp-bot
}

# Fungsi untuk menampilkan logs
show_logs() {
    echo "Bot Logs:"
    pm2 logs whatsapp-bot --lines 100
}

# Fungsi untuk membersihkan logs
clear_logs() {
    echo "Clearing logs..."
    pm2 flush whatsapp-bot
    rm -f logs/*
    echo "Logs cleared successfully!"
}

# Main program
check_pm2
check_logs_dir

while true; do
    show_menu
    read -p "Pilih menu (1-7): " choice

    case $choice in
        1)
            start_bot
            ;;
        2)
            stop_bot
            ;;
        3)
            restart_bot
            ;;
        4)
            show_status
            ;;
        5)
            show_logs
            ;;
        6)
            clear_logs
            ;;
        7)
            echo "Exiting..."
            exit 0
            ;;
        *)
            echo "Pilihan tidak valid!"
            ;;
    esac

    echo
    read -p "Tekan Enter untuk melanjutkan..."
    clear
done 