import { Router } from 'express';
import { Booking, Package, Destination, Departure } from '../models/index.js';
import { auth, wrap, fail } from '../middleware.js';
import { notify, releaseSeats } from '../services.js';

const r = Router();
r.use(auth, (req, res, next) => req.user.role === 'provider' ? next() : next(Object.assign(new Error('Travel partner access only'), { status: 403 })));
const fields = ['destination', 'title', 'summary', 'nights', 'price', 'inclusions', 'itinerary', 'active'];
const pick = (body) => Object.fromEntries(fields.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));
const ownPackage = async (req) => {
  const pkg = await Package.findOne({ _id: req.params.id, provider: req.user._id });
  if (!pkg) fail(404, 'Package not found');
  return pkg;
};

r.get('/overview', wrap(async (req, res) => {
  const packages = await Package.find({ provider: req.user._id }).populate('destination').sort('-createdAt');
  const ids = packages.map((p) => p._id);
  const bookings = await Booking.find({ package: { $in: ids } }).sort('-createdAt').populate('user', 'name email').populate('package', 'title').populate('departure');
  res.json({ packages, bookings });
}));

r.post('/packages', wrap(async (req, res) => {
  const body = pick(req.body);
  const destination = await Destination.findById(body.destination);
  if (!destination) fail(404, 'Destination not found');
  if (!body.title || !body.summary || !Number.isFinite(Number(body.price)) || Number(body.price) < 1 || !Number.isInteger(Number(body.nights)) || Number(body.nights) < 1) fail(400, 'Enter a title, summary, valid price and number of nights');
  body.provider = req.user._id;
  body.price = Number(body.price); body.nights = Number(body.nights); body.active = body.active !== false;
  res.status(201).json(await Package.create(body));
}));

r.put('/packages/:id', wrap(async (req, res) => {
  const pkg = await ownPackage(req);
  const body = pick(req.body);
  if (body.destination && !(await Destination.exists({ _id: body.destination }))) fail(404, 'Destination not found');
  delete body.provider;
  pkg.set(body);
  res.json(await pkg.save());
}));

r.post('/packages/:id/departures', wrap(async (req, res) => {
  const pkg = await ownPackage(req);
  const date = new Date(req.body.date);
  const seats = Number(req.body.seats);
  if (Number.isNaN(date.getTime()) || date <= new Date()) fail(400, 'Choose a future departure date');
  if (!Number.isInteger(seats) || seats < 1 || seats > 500) fail(400, 'Seats must be between 1 and 500');
  res.status(201).json(await Departure.create({ package: pkg._id, date, seats }));
}));

r.put('/bookings/:id', wrap(async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('package');
  if (!booking || !booking.package || String(booking.package.provider) !== req.user.id) fail(404, 'Booking not found');
  const action = req.body.action;
  if (action === 'confirm' && booking.status === 'pending' && booking.providerStatus === 'pending') booking.providerStatus = 'confirmed';
  else if (action === 'reject' && booking.status === 'pending' && booking.providerStatus === 'pending') {
    if (booking.payment?.status === 'paid') {
      booking.payment.refund = booking.price.total;
      booking.payment.status = booking.payment.method === 'mock' ? 'refunded' : 'refund_pending';
    }
    booking.status = 'cancelled';
    if (booking.departure) await releaseSeats(booking.departure, booking.travellers.length);
  } else fail(400, 'This booking cannot be updated with that action');
  await booking.save();
  await notify(booking.user, action === 'confirm' ? `Your booking ${booking.code} was approved by the travel partner. You can now complete payment.` : `Your booking ${booking.code} was rejected by the travel partner.`);
  res.json(booking);
}));

export default r;
