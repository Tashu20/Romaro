import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const opts = { timestamps: true };

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^\S+@\S+\.\S+$/ },
  password: { type: String, required: true, select: false },
  resetPasswordToken: { type: String, select: false },
  resetPasswordExpires: { type: Date, select: false },
  phone: { type: String, default: '', maxlength: 15 },
  role: { type: String, enum: ['user', 'provider', 'admin'], default: 'user' },
  blocked: { type: Boolean, default: false },
  favourites: [{ type: Schema.Types.ObjectId, ref: 'Package' }],
  savedDestinations: [{ type: Schema.Types.ObjectId, ref: 'Destination' }],
  savedTravellers: [{ name: { type: String, trim: true, maxlength: 60 }, age: { type: Number, min: 1, max: 110 } }],
  preferences: { categories: [{ type: String }], budget: { type: Number, min: 0, default: 0 } },
}, opts));

export const Destination = model('Destination', new Schema({
  name: { type: String, required: true, trim: true },
  state: { type: String, required: true },
  country: { type: String, default: 'India', trim: true },
  category: { type: String, enum: ['Beach', 'Mountains', 'Heritage', 'Desert', 'Backwaters', 'Island', 'City'], required: true },
  description: { type: String, required: true },
  bestTime: String,
  activities: [String], // older versions stored plain names; kept so old databases still load
  attractions: [{ name: String, area: String, price: { type: Number, min: 0, default: 0 }, image: String, _id: false }],
  transport: [{ mode: { type: String, required: true }, price: { type: Number, required: true, min: 0 }, _id: false }],
  imageUrl: { type: String, default: '' },
}, opts));

export const Hotel = model('Hotel', new Schema({
  destination: ref('Destination'),
  name: { type: String, required: true },
  stars: { type: Number, min: 1, max: 5, default: 3 },
  // Extra charge per room per night on top of the package's standard stay.
  pricePerNight: { type: Number, required: true, min: 0 },
  amenities: [String],
  description: { type: String, default: '' },
  images: [String],
  roomRate: { type: Number, default: 0, min: 0 }, // full price per room per night; 0 = calculated
  checkIn: { type: String, default: '2:00 PM' },
  checkOut: { type: String, default: '11:00 AM' },
}, opts));

export const Package = model('Package', new Schema({
  destination: ref('Destination'),
  provider: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  title: { type: String, required: true, trim: true },
  summary: { type: String, required: true },
  nights: { type: Number, required: true, min: 1, max: 30 },
  price: { type: Number, required: true, min: 1 }, // per traveller, INR
  inclusions: [String],
  itinerary: [{ day: Number, title: String, details: String, _id: false }],
  active: { type: Boolean, default: true },
  rating: { type: Number, default: 0 },
  reviewCount: { type: Number, default: 0 },
}, opts));

export const Departure = model('Departure', new Schema({
  package: ref('Package'),
  date: { type: Date, required: true },
  seats: { type: Number, required: true, min: 1, max: 500 },
  booked: { type: Number, default: 0, min: 0 },
}, opts));

export const Booking = model('Booking', new Schema({
  code: { type: String, unique: true },
  user: ref('User'),
  kind: { type: String, enum: ['package', 'hotel', 'transport'], default: 'package' },
  package: { type: Schema.Types.ObjectId, ref: 'Package' },
  departure: { type: Schema.Types.ObjectId, ref: 'Departure' },
  hotel: { type: Schema.Types.ObjectId, ref: 'Hotel' },
  destination: { type: Schema.Types.ObjectId, ref: 'Destination' },
  stay: { checkIn: Date, checkOut: Date, nights: Number, rooms: Number },
  origin: String,
  travelDate: Date,
  travellers: [{ name: String, age: Number, _id: false }],
  contactPhone: String,
  coupon: String,
  transport: String,
  price: { base: Number, hotel: Number, transport: Number, discount: Number, tax: Number, total: Number },
  status: { type: String, enum: ['pending', 'confirmed', 'cancelled', 'expired'], default: 'pending' },
  providerStatus: { type: String, enum: ['not_required', 'pending', 'confirmed', 'rejected'], default: 'not_required' },
  payment: {
    method: { type: String, enum: ['razorpay', 'mock', 'pay_later', 'cod'] },
    channel: String,
    status: { type: String, enum: ['unpaid', 'paid', 'due', 'refunded', 'refund_pending'], default: 'unpaid' },
    orderId: String,
    txnId: String,
    paidAt: Date,
    refund: Number,
  },
  expiresAt: Date,
}, opts));


export const Trip = model('Trip', new Schema({
  user: ref('User'),
  destination: ref('Destination'),
  title: { type: String, required: true, trim: true, maxlength: 100 },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  travellers: { type: Number, required: true, min: 1, max: 20, default: 1 },
  notes: { type: String, default: '', maxlength: 1500 },
  itinerary: [{
    dayNumber: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, default: '', maxlength: 160 },
    time: { type: String, default: '' },
    notes: { type: String, default: '', maxlength: 600 },
  }],
}, opts));

const reviewSchema = new Schema({
  user: ref('User'),
  package: ref('Package'),
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, maxlength: 600 },
}, opts);
reviewSchema.index({ user: 1, package: 1 }, { unique: true });
export const Review = model('Review', reviewSchema);

export const Notification = model('Notification', new Schema({
  user: ref('User'),
  message: String,
  read: { type: Boolean, default: false },
}, opts));

export const Message = model('Message', new Schema({
  name: { type: String, required: true, maxlength: 60 },
  email: { type: String, required: true, match: /^\S+@\S+\.\S+$/ },
  message: { type: String, required: true, maxlength: 1000 },
  handled: { type: Boolean, default: false },
}, opts));
