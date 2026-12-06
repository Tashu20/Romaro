import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import config from './config.js';

export async function connectDB() {
  let uri = config.mongoUri;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.resolve('data');
    fs.mkdirSync(dbPath, { recursive: true });
    console.log('Starting built-in database (first run downloads MongoDB, please wait)...');
    const server = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
    uri = server.getUri('roamora');
    const stop = async () => { await mongoose.disconnect(); await server.stop({ doCleanup: false }); process.exit(0); };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  }
  await mongoose.connect(uri);
  console.log('Database connected');
}
