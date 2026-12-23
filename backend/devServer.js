const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('./server');

async function startMemoryServer() {
  const mongoServer = await MongoMemoryServer.create({
    binary: { version: '7.0.14' },
    instance: { launchTimeout: 60000 },
  });
  console.warn('Using temporary in-memory MongoDB. Data is deleted when this process stops.');

  const server = await app.startServer(mongoServer.getUri());
  if (!server) {
    await mongoServer.stop();
    return;
  }

  let stopping = false;
  const shutdown = () => {
    if (stopping) {
      return;
    }
    stopping = true;
    server.close(async (error) => {
      try {
        await mongoose.disconnect();
        await mongoServer.stop();
        if (error) {
          console.error('Failed to close the API server:', error);
          process.exitCode = 1;
        }
      } catch (shutdownError) {
        console.error('Failed to stop the in-memory database:', shutdownError);
        process.exitCode = 1;
      }
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

startMemoryServer().catch((error) => {
  console.error('Unable to start the in-memory development database:', error);
  process.exitCode = 1;
});
