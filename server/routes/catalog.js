import { Router } from 'express';
import { Destination, Package, Departure, Hotel, Review, Booking, Message } from '../models/index.js';
import { auth, wrap, fail } from '../middleware.js';
import { expireStale, roomRate } from '../services.js';

const withRate = (h) => ({ ...h.toObject(), rate: roomRate(h) });

const r = Router();

r.get('/destinations', wrap(async (req, res) => res.json(await Destination.find().sort('name'))));

r.get('/packages', wrap(async (req, res) => {
  const { q = '', category = '', region = '', max, nights, sort = 'popular' } = req.query;
  const all = await Package.find({ active: true }).populate('destination').lean();
  const needle = String(q).toLowerCase();
  const list = all.filter((p) => p.destination
    && (!needle || `${p.title} ${p.destination.name} ${p.destination.state} ${p.destination.country || 'India'}`.toLowerCase().includes(needle))
    && (!category || p.destination.category === category)
    && (!region || ((p.destination.country || 'India') === 'India') === (region === 'india'))
    && (!max || p.price <= Number(max))
    && (!nights || (nights === 'short' ? p.nights <= 3 : p.nights > 3)));
  const sorters = {
    popular: (a, b) => b.reviewCount - a.reviewCount || b.rating - a.rating,
    low: (a, b) => a.price - b.price,
    high: (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
  };
  res.json(list.sort(sorters[sort] || sorters.popular));
}));

r.get('/packages/:id', wrap(async (req, res) => {
  await expireStale();
  const pkg = await Package.findOne({ _id: req.params.id, active: true }).populate('destination');
  if (!pkg) fail(404, 'Package not found');
  const [departures, hotels, reviews] = await Promise.all([
    Departure.find({ package: pkg._id, date: { $gt: new Date() } }).sort('date'),
    Hotel.find({ destination: pkg.destination._id }).sort('pricePerNight'),
    Review.find({ package: pkg._id }).populate('user', 'name').sort('-createdAt'),
  ]);
  res.json({ package: pkg, departures, hotels, reviews });
}));

r.get('/hotels', wrap(async (req, res) => {
  const hotels = await Hotel.find().populate('destination').sort('name');
  res.json(hotels.filter((h) => h.destination).map(withRate));
}));

r.get('/hotels/:id', wrap(async (req, res) => {
  const hotel = await Hotel.findById(req.params.id).populate('destination');
  if (!hotel) fail(404, 'Hotel not found');
  const packages = await Package.find({ destination: hotel.destination._id, active: true });
  res.json({ hotel: withRate(hotel), packages });
}));

r.post('/packages/:id/reviews', auth, wrap(async (req, res) => {
  const booked = await Booking.findOne({ user: req.user._id, package: req.params.id, status: 'confirmed' });
  if (!booked) fail(403, 'Only travellers with a confirmed booking can review');
  const { rating, comment } = req.body;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(400, 'Rating must be 1 to 5');
  if (typeof comment !== 'string' || !comment.trim()) fail(400, 'Write a short comment');
  await Review.findOneAndUpdate(
    { user: req.user._id, package: req.params.id },
    { rating, comment: comment.trim().slice(0, 600) },
    { upsert: true, runValidators: true },
  );
  await updateRating(req.params.id);
  res.status(201).json({ ok: true });
}));

export async function updateRating(packageId) {
  const reviews = await Review.find({ package: packageId });
  const avg = reviews.length ? reviews.reduce((s, x) => s + x.rating, 0) / reviews.length : 0;
  await Package.updateOne({ _id: packageId }, { rating: Math.round(avg * 10) / 10, reviewCount: reviews.length });
}

r.post('/contact', wrap(async (req, res) => {
  const { name, email, message } = req.body;
  await Message.create({ name, email, message });
  res.status(201).json({ message: 'Thanks! Our team will get back to you.' });
}));

export default r;
