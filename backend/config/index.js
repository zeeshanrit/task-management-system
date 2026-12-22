// config/index.js
// Loads environment variables from .env file into process.env

require('dotenv').config();

const config = {
  PORT: process.env.PORT || 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/taskmanager',
};

module.exports = config;
