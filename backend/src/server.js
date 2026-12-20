import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

async function startServer() {
  try {
    await connectDB(env.mongodbUri);
    console.log(`[DB] Connected to MongoDB: ${env.mongodbUri}`);

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`[API] OpsPulse server listening on http://localhost:${env.port}`);
    });

    const shutdown = async (signal) => {
      console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[StartupError] Failed to initialize server:', err.message);
    process.exit(1);
  }
}

startServer();
