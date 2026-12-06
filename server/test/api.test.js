// End-to-end API test. Start the server first, then: npm test
import assert from 'assert/strict';
import 'dotenv/config';

const BASE = process.env.API_URL || 'http://localhost:5000/api';
async function call(method, url, body, token) {
  const res = await fetch(BASE + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}
let passed = 0;
const check = (name, actual, expected) => { assert.equal(actual, expected, name); passed++; console.log('PASS', name); };

const email = `test${Date.now()}@example.com`;
const tomorrow = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
check('weak password rejected', (await call('POST', '/auth/register', { name: 'T', email, password: '123' })).status, 400);
const reg = await call('POST', '/auth/register', { name: 'Test User', email, password: 'Secret123' });
check('register', reg.status, 201);
const token = reg.data.token;
check('duplicate email rejected', (await call('POST', '/auth/register', { name: 'T', email, password: 'Secret123' })).status, 409);
check('wrong password rejected', (await call('POST', '/auth/login', { email, password: 'nope' })).status, 401);
check('booking needs login', (await call('GET', '/bookings')).status, 401);
check('user blocked from admin', (await call('GET', '/admin/stats', null, token)).status, 403);

const list = await call('GET', '/packages?q=goa');
check('search works', list.data[0].destination.name, 'Goa');
const id = list.data[0]._id;

// Handbook Project 7: persistent trip planning and saved destinations.
const destinationId = list.data[0].destination._id;
const trip = await call('POST', '/trips', { title: 'Test Goa Trip', destination: destinationId, startDate: tomorrow(60), endDate: tomorrow(62), travellers: 2 }, token);
check('trip planner creates trip', trip.status, 201);
const tripItem = await call('POST', `/trips/${trip.data._id}/itinerary`, { dayNumber: 1, title: 'Beach visit', location: 'Baga Beach', time: '10:00', notes: 'Morning visit' }, token);
check('trip planner saves day itinerary', tripItem.status, 201);
check('trip planner lists saved trips', (await call('GET', '/trips', null, token)).data.length, 1);
check('save destination', (await call('POST', `/auth/saved-destinations/${destinationId}`, {}, token)).data.savedDestinations.length, 1);
check('saved destination list', (await call('GET', '/auth/saved-destinations', null, token)).data.length, 1);

// Handbook Project 7: provider onboarding, own-package creation and booking approval.
const providerEmail = `provider${Date.now()}@example.com`;
const providerReg = await call('POST', '/auth/register', { name: 'Test Partner', email: providerEmail, password: 'Secret123', role: 'provider' });
check('provider registration role', providerReg.data.user.role, 'provider');
const providerToken = providerReg.data.token;
check('provider dashboard protected', (await call('GET', '/provider/overview', null, providerToken)).status, 200);
check('traveller blocked from provider dashboard', (await call('GET', '/provider/overview', null, token)).status, 403);
const providerPackage = await call('POST', '/provider/packages', { destination: destinationId, title: 'Partner Test Tour', summary: 'A partner-managed test tour', nights: 2, price: 5000, inclusions: ['Stay'], itinerary: [{ day: 1, title: 'Arrival', details: 'Check in' }] }, providerToken);
check('provider creates package', providerPackage.status, 201);
const providerDeparture = await call('POST', `/provider/packages/${providerPackage.data._id}/departures`, { date: tomorrow(90), seats: 5 }, providerToken);
check('provider adds departure', providerDeparture.status, 201);
const partnerBooking = await call('POST', '/bookings', { departureId: providerDeparture.data._id, travellers: [{ name: 'Test Traveller', age: 25 }], contactPhone: '9876543210' }, token);
check('provider package booking needs approval', partnerBooking.data.providerStatus, 'pending');
check('payment blocked before provider approval', (await call('POST', `/bookings/${partnerBooking.data._id}/pay/mock`, {}, token)).status, 409);
const partnerApproved = await call('PUT', `/provider/bookings/${partnerBooking.data._id}`, { action: 'confirm' }, providerToken);
check('provider approves booking request', partnerApproved.data.providerStatus, 'confirmed');
check('traveller can pay after approval', (await call('POST', `/bookings/${partnerBooking.data._id}/pay/mock`, {}, token)).data.status, 'confirmed');

const detail = (await call('GET', `/packages/${id}`)).data;
const dep = detail.departures[1];
const left = dep.seats - dep.booked;
check('international filter', (await call('GET', '/packages?region=abroad')).data.length, 14);
check('India filter', (await call('GET', '/packages?region=india')).data.length, 12);
const hotel = await call('GET', `/hotels/${detail.hotels[0]._id}`);
check('hotel details', hotel.status, 200);
check('hotel has photos', hotel.data.hotel.images.length, 3);
const fare = list.data[0].destination.transport[0];
const q = { departureId: dep._id, count: 2, transport: fare.mode };
check('transport added to price', (await call('POST', '/bookings/quote', q, token)).data.transport, fare.price * 2);
check('unknown transport rejected', (await call('POST', '/bookings/quote', { ...q, transport: 'Rocket' }, token)).status, 400);
check('hotel list', (await call('GET', '/hotels')).data.length > 0, true);
const stayBody = { hotelId: detail.hotels[0]._id, checkIn: tomorrow(30), checkOut: tomorrow(32), count: 3, rooms: 1 };
check('hotel stay price', (await call('POST', '/bookings/stay/quote', stayBody, token)).data.total, 6930);
check('too few rooms rejected', (await call('POST', '/bookings/stay/quote', { ...stayBody, count: 4 }, token)).status, 400);
check('bad dates rejected', (await call('POST', '/bookings/stay/quote', { ...stayBody, checkOut: stayBody.checkIn }, token)).status, 400);
const people = [1, 2, 3].map((n) => ({ name: 'G' + n, age: 30 }));
const stay = await call('POST', '/bookings/stay', { ...stayBody, travellers: people, contactPhone: '9876543210' }, token);
check('hotel booking created', stay.status, 201);
check('hotel booking paid', (await call('POST', `/bookings/${stay.data._id}/pay/mock`, {}, token)).data.status, 'confirmed');
check('hotel booking cancelled', (await call('POST', `/bookings/${stay.data._id}/cancel`, {}, token)).data.status, 'cancelled');
const rideBody = { destinationId: list.data[0].destination._id, mode: fare.mode, date: tomorrow(20), count: 2 };
check('transport price', (await call('POST', '/bookings/ride/quote', rideBody, token)).data.total, Math.round(fare.price * 2 * 1.05));
const ride = await call('POST', '/bookings/ride', { ...rideBody, origin: 'Delhi', travellers: people.slice(0, 2), contactPhone: '9876543210' }, token);
check('transport booking created', ride.status, 201);
check('transport booking paid', (await call('POST', `/bookings/${ride.data._id}/pay/later`, {}, token)).data.status, 'confirmed');
check('activities have photos and prices', list.data[0].destination.attractions.every((a) => a.image && a.price >= 0 && a.area), true);
check('five activities', list.data[0].destination.attractions.length, 5);
const paris = (await call('GET', '/packages?q=paris')).data[0];
const parisDate = (await call('GET', `/packages/${paris._id}`)).data.departures[0];
const big = await call('POST', '/bookings', { departureId: parisDate._id, travellers: [{ name: 'P', age: 30 }], contactPhone: '9876543210' }, token);
check('big booking created', big.status, 201);
check('cash on delivery limit', (await call('POST', `/bookings/${big.data._id}/pay/cod`, {}, token)).status, 400);
const upi = await call('POST', `/bookings/${big.data._id}/pay/mock`, { channel: 'UPI' }, token);
check('UPI demo payment', upi.data.payment.channel, 'UPI');
await call('POST', `/bookings/${big.data._id}/cancel`, {}, token);
const small = await call('POST', '/bookings', { departureId: dep._id, travellers: [{ name: 'C', age: 30 }], contactPhone: '9876543210' }, token);
const cod = await call('POST', `/bookings/${small.data._id}/pay/cod`, {}, token);
check('cash on delivery confirms', cod.data.status, 'confirmed');
check('cash on delivery is due', cod.data.payment.status, 'due');
await call('POST', `/bookings/${small.data._id}/cancel`, {}, token);
check('review needs booking', (await call('POST', `/packages/${id}/reviews`, { rating: 5, comment: 'x' }, token)).status, 403);

const body = { departureId: dep._id, travellers: [{ name: 'A', age: 22 }, { name: 'B', age: 24 }], contactPhone: '9876543210', coupon: 'WELCOME10', price: { total: 1 } };
const made = await call('POST', '/bookings', body, token);
check('booking created', made.status, 201);
const base = list.data[0].price * 2;
check('price computed on server', made.data.price.total, Math.round(base * 0.9 * 1.05));
const seats = async () => { const d = (await call('GET', `/packages/${id}`)).data.departures.find((x) => x._id === dep._id); return d.seats - d.booked; };
check('seats held', await seats(), left - 2);
const bid = made.data._id;
check('declined payment', (await call('POST', `/bookings/${bid}/pay/mock`, { outcome: 'failure' }, token)).status, 402);
const paid = await call('POST', `/bookings/${bid}/pay/mock`, {}, token);
check('payment confirms booking', paid.data.status, 'confirmed');
check('no double payment', (await call('POST', `/bookings/${bid}/pay/mock`, {}, token)).status, 409);
check('review after booking', (await call('POST', `/packages/${id}/reviews`, { rating: 5, comment: 'Great trip' }, token)).status, 201);

const other = (await call('POST', '/auth/register', { name: 'Other', email: 'o' + email, password: 'Secret123' })).data.token;
check('cannot read others booking', (await call('GET', `/bookings/${bid}`, null, other)).status, 404);
check('cannot read another traveller trip', (await call('GET', `/trips/${trip.data._id}`, null, other)).status, 404);

const cancelled = await call('POST', `/bookings/${bid}/cancel`, {}, token);
check('cancel booking', cancelled.data.status, 'cancelled');
check('refund recorded', cancelled.data.payment.status, 'refunded');
check('seats released', await seats(), left);

const adm = await call('POST', '/auth/login', { email: process.env.ADMIN_EMAIL || 'admin@roamora.test', password: process.env.ADMIN_PASSWORD || 'Admin@12345' });
check('admin login', adm.data.user.role, 'admin');
const at = adm.data.token;
check('admin stats', (await call('GET', '/admin/stats', null, at)).status, 200);
const dest = await call('POST', '/admin/destinations', { name: 'Testville', state: 'X', category: 'Beach', description: 'd' }, at);
check('admin create', dest.status, 201);
check('admin update', (await call('PUT', `/admin/destinations/${dest.data._id}`, { state: 'Y' }, at)).data.state, 'Y');
check('admin delete', (await call('DELETE', `/admin/destinations/${dest.data._id}`, null, at)).status, 200);
check('protected delete', (await call('DELETE', `/admin/packages/${id}`, null, at)).status, 409);
check('contact form', (await call('POST', '/contact', { name: 'n', email: 'a@b.co', message: 'hi' })).status, 201);
console.log(`\nAll ${passed} checks passed`);
