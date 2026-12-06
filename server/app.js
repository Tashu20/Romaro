import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import config from './config.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import bookingRoutes from './routes/bookings.js';
import adminRoutes from './routes/admin.js';
import tripRoutes from './routes/trips.js';
import providerRoutes from './routes/provider.js';
import { errorHandler } from './middleware.js';

const app = express();
// CSP is off so that Razorpay checkout, web fonts and admin-supplied image URLs can load.
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false, crossOriginOpenerPolicy: false }));
if (process.env.NODE_ENV !== 'production') app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => { req.body ||= {}; next(); });

app.get('/api/config', (req, res) => res.json({ razorpay: Boolean(config.razorpay) }));
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/provider', providerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', catalogRoutes);
app.use('/api', (req, res) => res.status(404).json({ message: 'API route not found' }));

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res, next) => (req.method === 'GET' ? res.sendFile(path.join(dist, 'index.html')) : next()));
}
app.use(errorHandler);

export default app;
