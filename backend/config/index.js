
const path = require('path');
const dotenv = require('dotenv');

// Always load the .env file from the backend folder
dotenv.config({
  path: path.join(__dirname, '..', '.env'),
  override: true
});

const nodeEnv = process.env.NODE_ENV;
const MONGODB_URI = process.env.MONGODB_URI;
const CORS_ORIGIN = process.env.CORS_ORIGIN;
const PORT = Number(process.env.PORT || 5000);

// Validate environment variables
if (!nodeEnv) {
  throw new Error('NODE_ENV is required in backend/.env');
}

if (!MONGODB_URI) {
  throw new Error('MONGODB_URI is required in backend/.env');
}

if (!CORS_ORIGIN) {
  throw new Error('CORS_ORIGIN is required in backend/.env');
}

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT must be a valid integer from 1 to 65535');
}

const corsOrigins = CORS_ORIGIN
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

if (corsOrigins.length === 0) {
  throw new Error('CORS_ORIGIN must contain at least one valid origin');
}

module.exports = {
  PORT,
  MONGODB_URI,
  CORS_ORIGIN: corsOrigins,
  NODE_ENV: nodeEnv
};
