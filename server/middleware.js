import jwt from 'jsonwebtoken';
import config from './config.js';
import { User } from './models/index.js';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };

// Forwards errors from async handlers to the error handler.
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const auth = wrap(async (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token) fail(401, 'Please log in to continue');
  let payload;
  try { payload = jwt.verify(token, config.jwtSecret); } catch { fail(401, 'Session expired, please log in again'); }
  const user = await User.findById(payload.id);
  if (!user || user.blocked) fail(401, 'Account not available');
  req.user = user;
  next();
});

export const admin = (req, res, next) =>
  next(req.user.role === 'admin' ? undefined : new HttpError(403, 'Admin access only'));

export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;
  if (err.name === 'ValidationError' || err.name === 'CastError') status = 400;
  if (err.code === 11000) { status = 409; message = 'That record already exists'; }
  if (status === 500) { console.error(err); message = 'Something went wrong on the server'; }
  res.status(status).json({ message });
}
