import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import config from '../config.js';
import { User, Notification, Destination } from '../models/index.js';
import { auth, wrap, fail } from '../middleware.js';
import { notify } from '../services.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, message: { message: 'Too many attempts, try again later' } });
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const strong = (p) => typeof p === 'string' && p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, favourites: u.favourites, savedDestinations: u.savedDestinations || [], savedTravellers: u.savedTravellers || [], preferences: u.preferences || { categories: [], budget: 0 } });
const session = (u) => ({ token: jwt.sign({ id: u.id }, config.jwtSecret, { expiresIn: '7d' }), user: publicUser(u) });

r.post('/register', limiter, wrap(async (req, res) => {
  const name = str(req.body.name), email = str(req.body.email).toLowerCase(), { password } = req.body;
  if (!name || !email) fail(400, 'Name and email are required');
  if (!strong(password)) fail(400, 'Password needs 8+ characters with letters and numbers');
  if (await User.findOne({ email })) fail(409, 'Email is already registered');
  const requestedRole = req.body.role === 'provider' ? 'provider' : 'user';
  const user = await User.create({ name, email, phone: str(req.body.phone), role: requestedRole, password: await bcrypt.hash(password, 10) });
  await notify(user._id, `Welcome to Roamora, ${name}! Use code WELCOME10 for 10% off.`);
  res.status(201).json(session(user));
}));

r.post('/login', limiter, wrap(async (req, res) => {
  const user = await User.findOne({ email: str(req.body.email).toLowerCase() }).select('+password');
  if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.password))) fail(401, 'Wrong email or password');
  if (user.blocked) fail(403, 'This account has been blocked');
  res.json(session(user));
}));


// Password reset tokens are random, stored only as hashes, and expire after 30 minutes.
r.post('/forgot-password', limiter, wrap(async (req, res) => {
  const email = str(req.body.email).toLowerCase();
  const genericMessage = 'If an account exists for that email, a password reset link will be sent.';
  if (!email) fail(400, 'Email is required');

  const user = await User.findOne({ email });
  // Do not reveal whether an email address is registered.
  if (!user) return res.json({ message: genericMessage });

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    fail(503, 'Password reset email is not configured yet. Add RESEND_API_KEY and EMAIL_FROM to your server environment.');
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [user.email],
      subject: 'Reset your Roamora password',
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#14233b"><h2>Reset your Roamora password</h2><p>Hello ${String(user.name).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])},</p><p>Click the button below to choose a new password. This link expires in 30 minutes.</p><p><a href="${resetUrl}" style="display:inline-block;background:#0f766e;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Reset password</a></p><p>If you did not request this, you can ignore this email.</p></div>`,
      text: `Reset your Roamora password using this link (expires in 30 minutes): ${resetUrl}`,
    }),
  });

  if (!response.ok) {
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();
    const details = await response.json().catch(() => ({}));
    console.error('Password reset email failed:', details.message || response.status);
    fail(502, 'Could not send the reset email. Please try again later.');
  }
  res.json({ message: genericMessage });
}));

r.post('/reset-password', limiter, wrap(async (req, res) => {
  const token = str(req.body.token);
  const password = req.body.password;
  if (!token) fail(400, 'Reset token is required');
  if (!strong(password)) fail(400, 'Password needs 8+ characters with letters and numbers');

  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+password +resetPasswordToken +resetPasswordExpires');

  if (!user) fail(400, 'This reset link is invalid or has expired. Please request a new one.');

  user.password = await bcrypt.hash(password, 10);
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();
  res.json({ message: 'Your password has been reset. You can now log in.' });
}));

r.get('/me', auth, (req, res) => res.json(publicUser(req.user)));

r.put('/me', auth, wrap(async (req, res) => {
  if (str(req.body.name)) req.user.name = str(req.body.name);
  req.user.phone = str(req.body.phone);
  if (Array.isArray(req.body.savedTravellers)) {
    if (req.body.savedTravellers.length > 12) fail(400, 'Save up to 12 travellers');
    req.user.savedTravellers = req.body.savedTravellers.map((t) => ({ name: str(t.name).slice(0, 60), age: Number(t.age) })).filter((t) => t.name && Number.isInteger(t.age) && t.age >= 1 && t.age <= 110);
  }
  if (req.body.preferences && typeof req.body.preferences === 'object') {
    req.user.preferences = { categories: Array.isArray(req.body.preferences.categories) ? req.body.preferences.categories.filter((x) => typeof x === 'string').slice(0, 10) : [], budget: Math.max(0, Number(req.body.preferences.budget) || 0) };
  }
  await req.user.save();
  res.json(publicUser(req.user));
}));

r.put('/password', auth, limiter, wrap(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await bcrypt.compare(String(req.body.current || ''), user.password))) fail(400, 'Current password is wrong');
  if (!strong(req.body.next)) fail(400, 'New password needs 8+ characters with letters and numbers');
  user.password = await bcrypt.hash(req.body.next, 10);
  await user.save();
  res.json({ message: 'Password changed' });
}));

r.post('/favourites/:id', auth, wrap(async (req, res) => {
  const has = req.user.favourites.some((f) => String(f) === req.params.id);
  if (has) req.user.favourites.pull(req.params.id); else req.user.favourites.push(req.params.id);
  await req.user.save();
  res.json(publicUser(req.user));
}));

r.post('/saved-destinations/:id', auth, wrap(async (req, res) => {
  const destination = await Destination.findById(req.params.id);
  if (!destination) fail(404, 'Destination not found');
  const has = (req.user.savedDestinations || []).some((id) => String(id) === req.params.id);
  if (has) req.user.savedDestinations.pull(req.params.id); else req.user.savedDestinations.push(req.params.id);
  await req.user.save();
  res.json(publicUser(req.user));
}));

r.get('/saved-destinations', auth, wrap(async (req, res) => {
  const user = await User.findById(req.user._id).populate('savedDestinations');
  res.json(user.savedDestinations || []);
}));

r.get('/notifications', auth, wrap(async (req, res) => {
  res.json(await Notification.find({ user: req.user._id }).sort('-createdAt').limit(30));
}));

r.put('/notifications/read', auth, wrap(async (req, res) => {
  await Notification.updateMany({ user: req.user._id }, { read: true });
  res.json({ ok: true });
}));

export default r;
