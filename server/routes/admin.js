import { Router } from 'express';
import { User, Destination, Hotel, Package, Departure, Booking, Message, Review } from '../models/index.js';
import { auth, admin, wrap, fail } from '../middleware.js';
import { expireStale, notify, releaseSeats } from '../services.js';
import { updateRating } from './catalog.js';

const r = Router();
r.use(auth, admin);

r.get('/stats', wrap(async (req, res) => {
  await expireStale();
  const [users, packages, bookings, openMessages] = await Promise.all([
    User.countDocuments({ role: { $in: ['user', 'provider'] } }),
    Package.countDocuments({ active: true }),
    Booking.find().populate('package', 'title').lean(),
    Message.countDocuments({ handled: false }),
  ]);
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const collected = bookings.reduce((sum, b) => {
    if (!['paid', 'refunded', 'refund_pending'].includes(b.payment?.status)) return sum;
    return sum + b.price.total - (b.payment.refund || 0);
  }, 0);
  const byStatus = {}, byPackage = {}, byMonth = {};
  for (const b of bookings) byStatus[b.status] = (byStatus[b.status] || 0) + 1;
  for (const b of confirmed) {
    const title = b.package?.title || (b.kind === 'hotel' ? 'Hotel stays' : b.kind === 'transport' ? 'Transport' : 'Removed package');
    byPackage[title] = (byPackage[title] || 0) + b.price.total;
    const month = new Date(b.createdAt).toISOString().slice(0, 7);
    byMonth[month] = (byMonth[month] || 0) + b.price.total;
  }
  res.json({
    users, packages, openMessages, collected, confirmed: confirmed.length, byStatus,
    topPackages: Object.entries(byPackage).sort((a, b) => b[1] - a[1]).slice(0, 5),
    byMonth: Object.entries(byMonth).sort(),
  });
}));

// Generic create / read / update / delete for the content collections.
const resources = {
  destinations: { Model: Destination, fields: ['name', 'state', 'country', 'category', 'description', 'bestTime', 'imageUrl', 'attractions', 'transport'] },
  hotels: { Model: Hotel, fields: ['destination', 'name', 'stars', 'pricePerNight', 'roomRate', 'amenities', 'description', 'images', 'checkIn', 'checkOut'], populate: 'destination' },
  packages: { Model: Package, fields: ['destination', 'title', 'summary', 'nights', 'price', 'inclusions', 'itinerary', 'active'], populate: 'destination' },
  departures: { Model: Departure, fields: ['package', 'date', 'seats'], populate: 'package' },
};
const pick = (body, fields) => Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

const inUse = {
  destinations: async (id) => (await Package.exists({ destination: id })) || (await Hotel.exists({ destination: id })),
  hotels: (id) => Booking.exists({ hotel: id }),
  packages: async (id) => (await Booking.exists({ package: id })) || (await Departure.exists({ package: id })),
  departures: (id) => Booking.exists({ departure: id }),
};

for (const [name, { Model, fields, populate }] of Object.entries(resources)) {
  r.get(`/${name}`, wrap(async (req, res) => {
    const query = Model.find().sort(name === 'departures' ? 'date' : '-createdAt');
    res.json(await (populate ? query.populate(populate) : query));
  }));
  r.post(`/${name}`, wrap(async (req, res) => res.status(201).json(await Model.create(pick(req.body, fields)))));
  r.put(`/${name}/:id`, wrap(async (req, res) => {
    const doc = await Model.findById(req.params.id);
    if (!doc) fail(404, 'Not found');
    doc.set(pick(req.body, fields));
    if (name === 'departures' && doc.seats < doc.booked) fail(400, `${doc.booked} seats are already booked`);
    res.json(await doc.save());
  }));
  r.delete(`/${name}/:id`, wrap(async (req, res) => {
    if (await inUse[name](req.params.id)) fail(409, 'Cannot delete: other records depend on this (packages can be set inactive)');
    await Model.deleteOne({ _id: req.params.id });
    res.json({ ok: true });
  }));
}

r.get('/bookings', wrap(async (req, res) => {
  await expireStale();
  res.json(await Booking.find().sort('-createdAt').populate('user', 'name email').populate('package', 'title').populate('hotel', 'name').populate('destination', 'name'));
}));

r.put('/bookings/:id', wrap(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) fail(404, 'Booking not found');
  const { action } = req.body;
  if (action === 'mark_paid' && booking.status === 'confirmed' && booking.payment.status === 'due') {
    booking.payment.status = 'paid';
    booking.payment.paidAt = new Date();
  } else if (action === 'mark_refunded' && booking.payment.status === 'refund_pending') {
    booking.payment.status = 'refunded';
  } else if (action === 'cancel' && ['pending', 'confirmed'].includes(booking.status)) {
    // Cancelled by the company: full refund.
    if (booking.payment.status === 'paid') {
      booking.payment.refund = booking.price.total;
      booking.payment.status = booking.payment.method === 'mock' ? 'refunded' : 'refund_pending';
    }
    booking.status = 'cancelled';
    if ((booking.kind || 'package') === 'package') await releaseSeats(booking.departure, booking.travellers.length);
  } else fail(400, 'Action not allowed for this booking');
  await booking.save();
  await notify(booking.user, `Booking ${booking.code} was updated: ${action.replace('_', ' ')}.`);
  res.json(booking);
}));

r.get('/users', wrap(async (req, res) => res.json(await User.find().sort('-createdAt'))));
r.put('/users/:id', wrap(async (req, res) => {
  if (req.params.id === req.user.id) fail(400, 'You cannot modify your own admin account');
  const update = {};
  if (req.body.blocked !== undefined) update.blocked = Boolean(req.body.blocked);
  if (req.body.role !== undefined) { if (!['user', 'provider'].includes(req.body.role)) fail(400, 'Role must be traveller or provider'); update.role = req.body.role; }
  res.json(await User.findByIdAndUpdate(req.params.id, update, { new: true }));
}));

r.get('/messages', wrap(async (req, res) => res.json(await Message.find().sort('-createdAt'))));
r.put('/messages/:id', wrap(async (req, res) => res.json(await Message.findByIdAndUpdate(req.params.id, { handled: true }, { new: true }))));

r.get('/reviews', wrap(async (req, res) => res.json(await Review.find().sort('-createdAt').populate('user', 'name').populate('package', 'title'))));
r.delete('/reviews/:id', wrap(async (req, res) => {
  const review = await Review.findByIdAndDelete(req.params.id);
  if (review) await updateRating(review.package);
  res.json({ ok: true });
}));

export default r;
