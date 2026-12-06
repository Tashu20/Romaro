import { Router } from 'express';
import crypto from 'crypto';
import config from '../config.js';
import { Booking, Departure, Destination, Hotel, Package } from '../models/index.js';
import { auth, wrap, fail } from '../middleware.js';
import { quote, simpleQuote, roomRate, refundPercent, releaseSeats, expireStale, notify, COUPONS } from '../services.js';

const r = Router();
r.use(auth);

const populate = (query) => query
  .populate({ path: 'package', populate: { path: 'destination' } })
  .populate('hotel')
  .populate('destination');

async function prepare(body) {
  const departure = await Departure.findById(body.departureId);
  if (!departure || departure.date <= new Date()) fail(400, 'Choose an upcoming departure date');
  const pkg = await Package.findOne({ _id: departure.package, active: true });
  if (!pkg) fail(400, 'This package is no longer available');
  let hotel = null;
  if (body.hotelId) {
    hotel = await Hotel.findOne({ _id: body.hotelId, destination: pkg.destination });
    if (!hotel) fail(400, 'Invalid hotel choice');
  }
  const coupon = String(body.coupon || '').trim().toUpperCase();
  if (coupon && !COUPONS[coupon]) fail(400, 'Invalid coupon code');
  let transport = null;
  if (body.transport) {
    const destination = await Destination.findById(pkg.destination);
    transport = destination.transport.find((t) => t.mode === body.transport);
    if (!transport) fail(400, 'That transport option is not available');
  }
  return { departure, pkg, hotel, coupon, transport };
}

r.post('/quote', wrap(async (req, res) => {
  const { pkg, hotel, coupon, transport } = await prepare(req.body);
  const count = Math.min(Math.max(parseInt(req.body.count, 10) || 1, 1), 8);
  res.json(quote(pkg, hotel, count, coupon, transport));
}));

r.post('/', wrap(async (req, res) => {
  await expireStale();
  const { departure, pkg, hotel, coupon, transport } = await prepare(req.body);
  const travellers = Array.isArray(req.body.travellers) ? req.body.travellers : [];
  if (travellers.length < 1 || travellers.length > 8) fail(400, 'Add 1 to 8 travellers');
  const clean = travellers.map((t) => ({ name: String(t?.name || '').trim().slice(0, 60), age: Number(t?.age) }));
  if (clean.some((t) => !t.name || !Number.isInteger(t.age) || t.age < 1 || t.age > 100)) fail(400, 'Each traveller needs a name and a valid age');
  const phone = String(req.body.contactPhone || '').trim();
  if (!/^\+?\d{10,13}$/.test(phone)) fail(400, 'Enter a valid phone number');

  // Atomic update: seats are taken only if enough remain, so two people cannot overbook.
  const held = await Departure.findOneAndUpdate(
    { _id: departure._id, booked: { $lte: departure.seats - clean.length } },
    { $inc: { booked: clean.length } },
    { new: true },
  );
  if (!held) fail(409, 'Not enough seats left on this date');
  try {
    const booking = await Booking.create({
      code: `RM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      user: req.user._id, package: pkg._id, departure: departure._id, hotel: hotel?._id, providerStatus: pkg.provider ? 'pending' : 'not_required',
      travelDate: departure.date, travellers: clean, contactPhone: phone, coupon, transport: transport?.mode,
      price: quote(pkg, hotel, clean.length, coupon, transport),
      payment: { status: 'unpaid' },
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });
    if (pkg.provider) await notify(pkg.provider, `New booking request ${booking.code} for ${pkg.title}.`);
    res.status(201).json(booking);
  } catch (err) {
    await releaseSeats(departure._id, clean.length);
    throw err;
  }
}));

// ---- Stand-alone hotel stays and transport -------------------------------
const newCode = () => `RM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
const holdFor15 = () => new Date(Date.now() + 15 * 60 * 1000);

function parseDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) fail(400, 'Choose valid dates');
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) fail(400, 'Choose valid dates');
  if (date <= new Date()) fail(400, 'Dates must be from tomorrow onwards');
  if (date > new Date(Date.now() + 365 * 86400000)) fail(400, 'Bookings open up to one year ahead');
  return date;
}

function cleanPeople(list, noun) {
  const people = Array.isArray(list) ? list : [];
  if (people.length < 1 || people.length > 8) fail(400, `Add 1 to 8 ${noun}s`);
  const clean = people.map((t) => ({ name: String(t?.name || '').trim().slice(0, 60), age: Number(t?.age) }));
  if (clean.some((t) => !t.name || !Number.isInteger(t.age) || t.age < 1 || t.age > 100)) fail(400, `Each ${noun} needs a name and a valid age`);
  return clean;
}

function cleanPhone(value) {
  const phone = String(value || '').trim();
  if (!/^\+?\d{10,13}$/.test(phone)) fail(400, 'Enter a valid phone number');
  return phone;
}

async function prepareStay(body, guests) {
  const hotel = await Hotel.findById(body.hotelId).populate('destination');
  if (!hotel) fail(404, 'Hotel not found');
  const checkIn = parseDay(body.checkIn), checkOut = parseDay(body.checkOut);
  const nights = Math.round((checkOut - checkIn) / 86400000);
  if (nights < 1 || nights > 30) fail(400, 'Stay must be 1 to 30 nights');
  const rooms = parseInt(body.rooms, 10) || 1;
  const least = Math.ceil(guests / 3);
  if (rooms < least || rooms > guests) fail(400, `Each room fits up to 3 guests. For ${guests} guest(s) choose ${least} to ${guests} room(s).`);
  const coupon = String(body.coupon || '').trim().toUpperCase();
  if (coupon && !COUPONS[coupon]) fail(400, 'Invalid coupon code');
  return { hotel, checkIn, checkOut, nights, rooms, coupon, price: simpleQuote(roomRate(hotel) * rooms * nights, coupon) };
}

async function prepareRide(body, count) {
  const destination = await Destination.findById(body.destinationId);
  if (!destination) fail(404, 'Destination not found');
  const option = destination.transport.find((t) => t.mode === body.mode);
  if (!option) fail(400, 'That transport option is not available');
  const date = parseDay(body.date);
  return { destination, option, date, price: simpleQuote(option.price * count) };
}

const countOf = (body) => Math.min(Math.max(parseInt(body.count, 10) || 1, 1), 8);

r.post('/stay/quote', wrap(async (req, res) => res.json((await prepareStay(req.body, countOf(req.body))).price)));
r.post('/ride/quote', wrap(async (req, res) => res.json((await prepareRide(req.body, countOf(req.body))).price)));

r.post('/stay', wrap(async (req, res) => {
  const guests = cleanPeople(req.body.travellers, 'guest');
  const phone = cleanPhone(req.body.contactPhone);
  const s = await prepareStay(req.body, guests.length);
  res.status(201).json(await Booking.create({
    code: newCode(), kind: 'hotel', user: req.user._id, hotel: s.hotel._id, destination: s.hotel.destination._id,
    travelDate: s.checkIn, stay: { checkIn: s.checkIn, checkOut: s.checkOut, nights: s.nights, rooms: s.rooms },
    travellers: guests, contactPhone: phone, coupon: s.coupon, price: s.price,
    payment: { status: 'unpaid' }, expiresAt: holdFor15(),
  }));
}));

r.post('/ride', wrap(async (req, res) => {
  const passengers = cleanPeople(req.body.travellers, 'passenger');
  const phone = cleanPhone(req.body.contactPhone);
  const t = await prepareRide(req.body, passengers.length);
  res.status(201).json(await Booking.create({
    code: newCode(), kind: 'transport', user: req.user._id, destination: t.destination._id, transport: t.option.mode,
    origin: String(req.body.origin || '').trim().slice(0, 60), travelDate: t.date,
    travellers: passengers, contactPhone: phone, price: t.price,
    payment: { status: 'unpaid' }, expiresAt: holdFor15(),
  }));
}));

r.get('/', wrap(async (req, res) => {
  await expireStale();
  res.json(await populate(Booking.find({ user: req.user._id }).sort('-createdAt')));
}));

async function own(req) {
  const booking = await Booking.findById(req.params.id);
  if (!booking || String(booking.user) !== req.user.id) fail(404, 'Booking not found');
  return booking;
}

r.get('/:id', wrap(async (req, res) => {
  await expireStale();
  await own(req);
  res.json(await populate(Booking.findById(req.params.id)));
}));

async function confirm(booking, payment) {
  // The status condition stops a booking from being paid twice.
  const done = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending' },
    { status: 'confirmed', payment, $unset: { expiresAt: 1 } },
    { new: true },
  );
  if (!done) fail(409, 'This booking can no longer be paid');
  await notify(done.user, `Booking ${done.code} is confirmed.`);
  return done;
}

async function pending(req) {
  await expireStale();
  const booking = await own(req);
  if (booking.status !== 'pending') fail(409, `Booking is already ${booking.status}`);
  if (booking.providerStatus === 'pending') fail(409, 'Waiting for travel partner approval before payment');
  if (booking.providerStatus === 'rejected') fail(409, 'This booking request was rejected');
  return booking;
}

// Demo gateway: no card details are collected at all.
r.post('/:id/pay/mock', wrap(async (req, res) => {
  const booking = await pending(req);
  if (req.body.outcome === 'failure') fail(402, 'Demo payment declined. You can try again.');
  res.json(await confirm(booking, {
    method: 'mock', channel: String(req.body.channel || 'Demo payment').slice(0, 60), status: 'paid', paidAt: new Date(),
    txnId: `DEMO-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
  }));
}));

// Cash on delivery: confirmed now, cash is collected when the voucher is delivered. Admin marks it paid.
const COD_LIMIT = 50000;
r.post('/:id/pay/cod', wrap(async (req, res) => {
  const booking = await pending(req);
  if (booking.price.total > COD_LIMIT) fail(400, `Cash on delivery is available for bookings up to Rs ${COD_LIMIT.toLocaleString('en-IN')}`);
  res.json(await confirm(booking, { method: 'cod', status: 'due' }));
}));

r.post('/:id/pay/later', wrap(async (req, res) => {
  const booking = await pending(req);
  res.json(await confirm(booking, { method: 'pay_later', status: 'due' }));
}));

r.post('/:id/pay/razorpay/order', wrap(async (req, res) => {
  if (!config.razorpay) fail(400, 'Razorpay test keys are not configured');
  const booking = await pending(req);
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64')}`,
    },
    body: JSON.stringify({ amount: booking.price.total * 100, currency: 'INR', receipt: booking.code }),
  });
  if (!response.ok) fail(502, 'Razorpay could not create the order. Check your test keys.');
  const order = await response.json();
  booking.payment.orderId = order.id;
  await booking.save();
  res.json({ orderId: order.id, amount: order.amount, keyId: config.razorpay.keyId });
}));

r.post('/:id/pay/razorpay/verify', wrap(async (req, res) => {
  if (!config.razorpay) fail(400, 'Razorpay test keys are not configured');
  const booking = await pending(req);
  const { razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  const orderId = booking.payment.orderId;
  if (!orderId) fail(400, 'No payment order for this booking');
  const expected = crypto.createHmac('sha256', config.razorpay.keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(signature || ''));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) fail(400, 'Payment verification failed');
  res.json(await confirm(booking, { method: 'razorpay', status: 'paid', orderId, txnId: paymentId, paidAt: new Date() }));
}));

r.post('/:id/cancel', wrap(async (req, res) => {
  const booking = await own(req);
  if (!['pending', 'confirmed'].includes(booking.status)) fail(409, `Booking is already ${booking.status}`);
  if (booking.travelDate <= new Date()) fail(409, 'The trip has already started');
  const paid = booking.payment.status === 'paid';
  const refund = paid ? Math.round((booking.price.total * refundPercent(booking.travelDate)) / 100) : 0;
  const status = !paid || !refund ? booking.payment.status : booking.payment.method === 'mock' ? 'refunded' : 'refund_pending';
  const done = await Booking.findOneAndUpdate(
    { _id: booking._id, status: booking.status },
    { status: 'cancelled', 'payment.status': status, 'payment.refund': refund, $unset: { expiresAt: 1 } },
    { new: true },
  );
  if (!done) fail(409, 'Booking changed, please refresh');
  if ((done.kind || 'package') === 'package') await releaseSeats(done.departure, done.travellers.length);
  await notify(done.user, `Booking ${done.code} was cancelled. Refund: Rs ${refund}.`);
  res.json(done);
}));

export default r;
