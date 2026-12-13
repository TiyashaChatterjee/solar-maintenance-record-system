const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const app = require('./app');
const { seedDatabase } = require('./seeds/seedData');

async function startServer() {
  const { usingMemoryFallback } = await connectDB();

  if (usingMemoryFallback) {
    await seedDatabase({ silent: false, onlyIfEmpty: true });
  }

  const server = app.listen(env.port, () => {
    console.log(`Solar Maintenance API listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    console.log('Shutting down server...');
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
