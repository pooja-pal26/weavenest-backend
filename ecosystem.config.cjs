module.exports = {
  apps: [
    {
      name: "weavenest-backend",
      cwd: "/var/www/weavenest/backend",
      script: "server.js",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_restarts: 10,
      min_uptime: "10s",
      restart_delay: 4000,
      kill_timeout: 5000,
      max_memory_restart: "512M",
      node_args: "--max-old-space-size=768",
      env_production: {
        NODE_ENV: "production",
        HOST: "127.0.0.1",
        PORT: 3000,
      },
      error_file: "/var/log/pm2/weavenest-backend-error.log",
      out_file: "/var/log/pm2/weavenest-backend-out.log",
      merge_logs: true,
      time: true,
    },
  ],
};
