import { Booking, Departure, Notification } from './models/index.js';

export const notify = (user, message) => Notification.create({ user, message });
export const COUPONS = { WELCOME10: 10, TRIP5: 5 }; // percent off
export const GST = 0.05;

// All prices are calculated on the server; the browser's numbers are never trusted.
export function quote(pkg, hotel, travellers, coupon, transport) {
  const base = pkg.price * travellers;
  const hotelCost = hotel ? hotel.pricePerNight * pkg.nights * Math.ceil(travellers / 2) : 0;
  // Return fare per traveller; coupons do not apply to travel fares.
  const fare = transport ? transport.price * travellers : 0;
  const percent = COUPONS[coupon] || 0;
  const discount = Math.round(((base + hotelCost) * percent) / 100);
  const tax = Math.round((base + hotelCost + fare - discount) * GST);
  return { base, hotel: hotelCost, transport: fare, discount, tax, total: base + hotelCost + fare - discount + tax };
}

// Full nightly room price. Admin can set roomRate; otherwise it is estimated from the hotel's add-on price.
export const roomRate = (hotel) => hotel.roomRate
  || Math.round((2500 + hotel.pricePerNight) * (hotel.destination?.country && hotel.destination.country !== 'India' ? 3 : 1));

// Price for a single item (hotel stay or transport): base, optional coupon, GST.
export function simpleQuote(base, coupon) {
  const discount = Math.round((base * (COUPONS[coupon] || 0)) / 100);
  const tax = Math.round((base - discount) * GST);
  return { base, hotel: 0, transport: 0, discount, tax, total: base - discount + tax };
}

export function refundPercent(travelDate, now = new Date()) {
  const days = (new Date(travelDate) - now) / 86400000;
  if (days >= 15) return 90;
  if (days >= 7) return 50;
  return 0;
}

export const releaseSeats = (departureId, count) =>
  Departure.updateOne({ _id: departureId }, { $inc: { booked: -count } });

// Unpaid bookings hold seats for 15 minutes only.
export async function expireStale() {
  const stale = await Booking.find({ status: 'pending', expiresAt: { $lt: new Date() } });
  for (const b of stale) {
    const changed = await Booking.updateOne({ _id: b._id, status: 'pending' }, { status: 'expired' });
    if (changed.modifiedCount && (b.kind || 'package') === 'package') await releaseSeats(b.departure, b.travellers.length);
  }
}
