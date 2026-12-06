// Reads settings from environment variables (or a .env file when running locally).
// Never write real passwords or keys in code - put them in .env, which Git ignores.
require('dotenv').config({ quiet: true });

const config = {
  port: Number(process.env.PORT) || 3002,
  databaseUrl: process.env.DATABASE_URL,
  adminKey: process.env.ADMIN_KEY,
  timeZone: process.env.STUDIO_TIMEZONE || 'Asia/Colombo',
};

function checkConfig() {
  const missing = [];
  if (!config.databaseUrl) missing.push('DATABASE_URL');
  if (!config.adminKey) missing.push('ADMIN_KEY');
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}. Copy .env.example to .env and fill them in.`);
  }
}

module.exports = { config, checkConfig };
