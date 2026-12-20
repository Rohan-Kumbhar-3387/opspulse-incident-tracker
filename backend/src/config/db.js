import mongoose from 'mongoose';

/**
 * Connect to MongoDB with sensible timeout defaults so startup failures surface quickly.
 * @param {string} uri MongoDB connection URI
 */
export async function connectDB(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });
  return mongoose.connection;
}

/**
 * Gracefully close the active Mongoose connection.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
