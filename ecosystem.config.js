module.exports = {
  apps: [
    {
      name: 'vnr-parking-api',
      script: 'backend/server.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'development',
        PORT: 7000,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 7000,
      },
      max_memory_restart: '512M',
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      merge_logs: true,
      time: true,
    },
  ],
};
