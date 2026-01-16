module.exports = {
  apps: [{
    name: 'recipe-labs-agent-api',
    script: './src/index.js',
    instances: 2,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 5000,
      FRONTEND_URL: 'http://72.61.72.94:3001'
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    autorestart: true,
    max_memory_restart: '1G',
    watch: false
  }, {
    name: 'recipe-labs-agent-frontend',
    script: 'server.js',
    cwd: '/var/www/recipe-labs-agent/frontend/.next/standalone',
    env: {
      NODE_ENV: 'production',
      PORT: 3001,
      HOSTNAME: '0.0.0.0'
    },
    error_file: '/var/www/recipe-labs-agent/logs/frontend-err.log',
    out_file: '/var/www/recipe-labs-agent/logs/frontend-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    autorestart: true,
    watch: false
  }]
};
