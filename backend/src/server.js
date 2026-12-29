const app = require('./app');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { seedDatabase } = require('./utils/seed');

async function start() {
  try {
    env.validateProductionEnv();
    await connectDB();
    if (env.seedDemoData) {
      await seedDatabase();
    }

    const server = app.listen(env.port, () => {
      console.log(`[API] Visora backend running on http://localhost:${env.port}/api/v1`);
    });

    const shutdown = async () => {
      console.log('\n[API] Shutting down gracefully...');
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[API] Failed to start server:', err);
    process.exit(1);
  }
}

start();
