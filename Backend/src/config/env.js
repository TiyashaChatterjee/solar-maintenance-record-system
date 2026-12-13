const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/solar_maintenance_db',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_solar_access_secret_change_in_prod_2026',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_solar_refresh_secret_change_in_prod_2026',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '30m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  bootstrapSecret: process.env.BOOTSTRAP_SECRET || 'dev_bootstrap_secret_min_16_chars',
  allowMemoryDbFallback: process.env.ALLOW_MEMORY_DB_FALLBACK === 'true',
};

module.exports = env;
