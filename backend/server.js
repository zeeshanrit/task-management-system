
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const dns = require('node:dns');

const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');
const config = require('./config/index');

// Use Google DNS for MongoDB Atlas SRV resolution
dns.setServers(['8.8.8.8', '8.8.4.4']);

const app = express();

// Security middleware
app.disable('x-powered-by');
app.use(helmet());

app.use(cors({
  origin(origin, callback) {
    if (!origin || config.CORS_ORIGIN.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error('Origin is not allowed by CORS'));
  },
  credentials: true
}));

// Parse JSON requests
app.use(express.json({ limit: '16kb' }));

// Validate API request origins
app.use('/api', (req, res, next) => {
  const origin = req.get('origin');

  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    origin &&
    !config.CORS_ORIGIN.includes(origin)
  ) {
    return res.status(403).json({
      message: 'Request origin is not allowed.'
    });
  }

  next();
});

// API routes
app.use('/api/auth', authRoutes);

app.get('/api/health', (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  return res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'unavailable',
    database: databaseConnected ? 'connected' : 'disconnected'
  });
});

app.use('/api/tasks', taskRoutes);

// Unknown routes
app.use((req, res) => {
  res.status(404).json({
    message: `Route ${req.method} ${req.originalUrl} not found`
  });
});

// Error handler
app.use((error, req, res, next) => {
  if (
    error instanceof SyntaxError &&
    error.status === 400 &&
    'body' in error
  ) {
    return res.status(400).json({
      message: 'Invalid JSON request body'
    });
  }

  if (error.message === 'Origin is not allowed by CORS') {
    return res.status(403).json({
      message: error.message
    });
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      message: 'Request body is too large'
    });
  }

  console.error('Unhandled server error:', error);

  return res.status(500).json({
    message: 'Internal server error'
  });
});

// MongoDB connection
async function startServer() {
  try {
    console.log(
      'MongoDB host:',
      new URL(config.MONGODB_URI).hostname
    );

    await mongoose.connect(config.MONGODB_URI);

    console.log('Connected to MongoDB');

    const server = app.listen(config.PORT, () => {
      console.log(`Server running on port ${config.PORT}`);
    });

    return server;

  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    process.exitCode = 1;
    return null;
  }
}

// Start application
if (require.main === module) {
  startServer();
}

module.exports = app;
module.exports.startServer = startServer;
