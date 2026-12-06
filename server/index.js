import app from './app.js';
import config from './config.js';
import { connectDB } from './db.js';
import { seed } from './seedData.js';

try {
  await connectDB();
  await seed();
  app.listen(config.port, () => console.log(`Roamora running at http://localhost:${config.port}`));
} catch (err) {
  console.error('Could not start:', err.message);
  process.exit(1);
}
