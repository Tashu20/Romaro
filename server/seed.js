// Adds the starting data if the database is empty: npm run seed
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { seed } from './seedData.js';

await connectDB();
await seed();
await mongoose.disconnect();
process.exit(0);
