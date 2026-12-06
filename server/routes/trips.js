import { Router } from 'express';
import { Trip, Destination } from '../models/index.js';
import { auth, wrap, fail } from '../middleware.js';

const r = Router();
r.use(auth);
const clean = (v, max = 600) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const ownTrip = async (req) => {
  const trip = await Trip.findOne({ _id: req.params.id, user: req.user._id }).populate('destination');
  if (!trip) fail(404, 'Trip not found');
  return trip;
};
const validateDates = (start, end) => {
  const a = new Date(start), b = new Date(end);
  if (!start || !end || Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b < a) fail(400, 'Choose valid trip dates');
  if ((b - a) / 86400000 > 59) fail(400, 'A trip can be up to 60 days');
  return { a, b };
};

r.get('/', wrap(async (req, res) => {
  res.json(await Trip.find({ user: req.user._id }).populate('destination').sort('-createdAt'));
}));

r.post('/', wrap(async (req, res) => {
  const title = clean(req.body.title, 100);
  if (!title) fail(400, 'Trip title is required');
  const { a, b } = validateDates(req.body.startDate, req.body.endDate);
  const destination = await Destination.findById(req.body.destination);
  if (!destination) fail(404, 'Choose a valid destination');
  const travellers = Number(req.body.travellers || 1);
  if (!Number.isInteger(travellers) || travellers < 1 || travellers > 20) fail(400, 'Travellers must be between 1 and 20');
  const trip = await Trip.create({ user: req.user._id, destination: destination._id, title, startDate: a, endDate: b, travellers, notes: clean(req.body.notes, 1500) });
  res.status(201).json(await trip.populate('destination'));
}));

r.get('/:id', wrap(async (req, res) => res.json(await ownTrip(req))));

r.put('/:id', wrap(async (req, res) => {
  const trip = await ownTrip(req);
  if (req.body.title !== undefined) trip.title = clean(req.body.title, 100);
  if (req.body.destination !== undefined) {
    const destination = await Destination.findById(req.body.destination);
    if (!destination) fail(404, 'Destination not found');
    trip.destination = destination._id;
  }
  if (req.body.startDate !== undefined || req.body.endDate !== undefined) {
    const { a, b } = validateDates(req.body.startDate ?? trip.startDate, req.body.endDate ?? trip.endDate);
    trip.startDate = a; trip.endDate = b;
  }
  if (req.body.travellers !== undefined) {
    const n = Number(req.body.travellers);
    if (!Number.isInteger(n) || n < 1 || n > 20) fail(400, 'Travellers must be between 1 and 20');
    trip.travellers = n;
  }
  if (req.body.notes !== undefined) trip.notes = clean(req.body.notes, 1500);
  await trip.save();
  res.json(await trip.populate('destination'));
}));

r.delete('/:id', wrap(async (req, res) => {
  const trip = await ownTrip(req);
  await trip.deleteOne();
  res.json({ ok: true });
}));

r.post('/:id/itinerary', wrap(async (req, res) => {
  const trip = await ownTrip(req);
  const title = clean(req.body.title, 120);
  const dayNumber = Number(req.body.dayNumber);
  const totalDays = Math.floor((new Date(trip.endDate) - new Date(trip.startDate)) / 86400000) + 1;
  if (!title) fail(400, 'Activity title is required');
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > totalDays) fail(400, `Day must be between 1 and ${totalDays}`);
  trip.itinerary.push({ dayNumber, title, location: clean(req.body.location, 160), time: clean(req.body.time, 30), notes: clean(req.body.notes, 600) });
  trip.itinerary.sort((a, b) => a.dayNumber - b.dayNumber || a.time.localeCompare(b.time));
  await trip.save();
  res.status(201).json(trip);
}));

r.put('/:id/itinerary/:itemId', wrap(async (req, res) => {
  const trip = await ownTrip(req);
  const item = trip.itinerary.id(req.params.itemId);
  if (!item) fail(404, 'Itinerary item not found');
  const dayNumber = Number(req.body.dayNumber ?? item.dayNumber);
  const totalDays = Math.floor((new Date(trip.endDate) - new Date(trip.startDate)) / 86400000) + 1;
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > totalDays) fail(400, `Day must be between 1 and ${totalDays}`);
  if (req.body.title !== undefined) item.title = clean(req.body.title, 120);
  if (req.body.location !== undefined) item.location = clean(req.body.location, 160);
  if (req.body.time !== undefined) item.time = clean(req.body.time, 30);
  if (req.body.notes !== undefined) item.notes = clean(req.body.notes, 600);
  item.dayNumber = dayNumber;
  trip.itinerary.sort((a, b) => a.dayNumber - b.dayNumber || a.time.localeCompare(b.time));
  await trip.save();
  res.json(trip);
}));

r.delete('/:id/itinerary/:itemId', wrap(async (req, res) => {
  const trip = await ownTrip(req);
  const item = trip.itinerary.id(req.params.itemId);
  if (!item) fail(404, 'Itinerary item not found');
  item.deleteOne();
  await trip.save();
  res.json(trip);
}));

export default r;
