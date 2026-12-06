import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const prod = process.env.NODE_ENV === 'production';
if (prod && !process.env.JWT_SECRET) throw new Error('JWT_SECRET is required in production');
if (prod && !process.env.MONGO_URI) throw new Error('MONGO_URI is required in production');
if (prod && !process.env.ADMIN_PASSWORD) throw new Error('ADMIN_PASSWORD is required in production');

const keyId = process.env.RAZORPAY_KEY_ID || '';
const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

function localSecret() {
  const file = path.resolve('data', '.jwt-secret');
  try { return fs.readFileSync(file, 'utf8').trim(); } catch { /* first run */ }
  const secret = crypto.randomBytes(32).toString('hex');
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, secret); } catch { /* read-only disk: secret lasts until restart */ }
  return secret;
}

export default {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI || '',
  // Without JWT_SECRET, a random secret is created once and kept in ./data so logins survive restarts.
  jwtSecret: process.env.JWT_SECRET || localSecret(),
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@roamora.test').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@12345',
  // Test mode only: live keys are ignored so no real money can ever be charged.
  razorpay: keyId.startsWith('rzp_test_') && keySecret ? { keyId, keySecret } : null,
};
