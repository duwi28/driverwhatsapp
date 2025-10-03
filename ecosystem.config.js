module.exports = {
  apps: [{
    name: "whatsapp-bot",
    script: "index.js",
    watch: true,
    ignore_watch: ["node_modules", "auth_info_baileys", "*.log", "logs"],
    watch_options: {
      followSymlinks: false
    },
    env: {
      NODE_ENV: "production",
    },
    error_file: "logs/error.log",
    out_file: "logs/output.log",
    log_file: "logs/combined.log",
    time: true,
    max_memory_restart: "2G",
    exp_backoff_restart_delay: 100,
    autorestart: true,
    restart_delay: 10000,
    max_restarts: 50,
    min_uptime: "30s",
    kill_timeout: 5000,
    listen_timeout: 8000,
    // Cron untuk restart harian jam 2 pagi (opsional)
    cron_restart: "0 2 * * *",
    // Log rotation
    log_date_format: "YYYY-MM-DD HH:mm:ss Z",
    merge_logs: true,
    // Memory monitoring
    node_args: "--max-old-space-size=2048"
  }]
} 