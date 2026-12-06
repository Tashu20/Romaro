# Roamora: Travel Booking and Itinerary Management System
Capstone Project 7. React + Node/Express + MongoDB.

## Run it
Needs Node.js 20 or newer and internet on the first run.

    npm run setup     # installs everything and builds the website
    npm start         # open http://localhost:5000

With no MONGO_URI, a local MongoDB is downloaded once and data is saved in `data/`.
If that fails on your computer, create a free MongoDB Atlas cluster, copy `.env.example`
to `.env` and paste the connection string into MONGO_URI.

Admin login (local demo): `admin@roamora.test` / `Admin@12345`. Change it in `.env` before the first start.
Travellers and Travel Partners sign up from the Log in page and choose their account type. Coupons: WELCOME10, TRIP5.

Development: `npm run dev` and, in a second terminal, `npm run client` (http://localhost:5173).
Tests: with the server running, `npm test` (creates test users and bookings).

## Payments (no real money)
- **Demo payment**: simulates success or failure. Works with no account.
- **Razorpay test mode**: create a Razorpay account, switch to Test Mode, generate API keys, put them in `.env`
  and restart. Only `rzp_test_` keys are accepted. Use the test details from Razorpay's documentation.
- **Pay on arrival**: admin marks it paid.
Refunds are recorded in the app. For Razorpay bookings they show "refund pending"; issue the refund in the
Razorpay test dashboard, then press Mark refunded.

## Deploy (for example Render)
Build command `npm run setup`, start command `npm start`. Set NODE_ENV=production, MONGO_URI (Atlas),
JWT_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD. If the build skips the build tools, use
`npm install && npm install --prefix client --include=dev && npm run build`.

## Features
- Visitors: book hotel rooms (dates, guests, rooms) and transport on their own; departure date calendar; India and international packages; activities and popular areas; transport options; hotel pages with photos; search, filter and sort packages; itineraries, hotels, availability; contact form
- Travellers: register/login, profile, password change, saved packages and destinations, create trips with editable day-wise itineraries, booking, coupons, payment,
  voucher printing, cancellation with refund rules, reviews, notifications
- Travel partners: register as a provider, create packages and departure dates, view customer booking requests, confirm or reject bookings.
- Admin: dashboard and CSV report; manage destinations, hotels, packages and itineraries, departures, bookings, users/roles, reviews and messages

## Structure
    server/  config, db, models, middleware, services (price/refund rules), routes, test
    client/  React pages and styles

## Database design
| Collection | Main fields | Links to |
|---|---|---|
| users | name, email, password hash, role (traveller/provider/admin), blocked, favourites, savedDestinations | packages, destinations |
| destinations | name, state, category, description | |
| hotels | name, stars, pricePerNight | destination |
| packages | title, nights, price, inclusions, itinerary[], rating, provider | destination, provider user |
| trips | title, startDate, endDate, travellers, notes, itinerary[] | user, destination |
| departures | date, seats, booked | package |
| bookings | code, travellers[], price, status, payment | user, package, departure, hotel |
| reviews | rating, comment | user, package |
| notifications | message, read | user |
| messages | name, email, message, handled | |

## Main API (all under /api)
| Area | Endpoints |
|---|---|
| Auth | POST auth/register, auth/login, auth/forgot-password, auth/reset-password; GET/PUT auth/me; PUT auth/password; POST auth/favourites/:id, auth/saved-destinations/:id; GET auth/saved-destinations, auth/notifications |
| Trips | GET/POST trips; GET/PUT/DELETE trips/:id; POST trips/:id/itinerary; PUT/DELETE trips/:id/itinerary/:itemId |
| Provider | GET provider/overview; POST provider/packages; PUT provider/packages/:id; POST provider/packages/:id/departures; PUT provider/bookings/:id |
| Catalogue | GET destinations, packages, packages/:id, hotels, hotels/:id; POST packages/:id/reviews, contact |
| Bookings | POST bookings/quote, bookings, bookings/stay, bookings/ride (and /quote for each); GET bookings, bookings/:id; POST bookings/:id/pay/mock, pay/later, pay/razorpay/order, pay/razorpay/verify, cancel |
| Admin | GET admin/stats; CRUD admin/destinations, hotels, packages, departures; manage admin/bookings, users, reviews, messages |

## Workflow
Traveller creates a trip → adds activities to each day → selects a package/departure → enters traveller details → server calculates price and holds seats (15 minutes) → payment → booking confirmation/voucher → optional cancellation (seats released, refund calculated). Travel partners publish packages and departure dates, then review booking requests.

## Viva notes
- **Passwords**: stored as bcrypt hashes. **Login**: signed JWT, valid 7 days.
- **Roles**: `auth`, `admin` and provider checks enforce protected requests and record ownership on the server.
- **Overbooking**: seats are taken with one conditional atomic update.
- **Price tampering**: the browser's price is ignored; the server recalculates it.
- **Razorpay**: the server creates the order and verifies the HMAC-SHA256 signature.
- **Other**: input validation, login rate limiting, security headers, central error handling.

## Limitations and future scope
Password reset email requires Resend credentials. Image upload is not implemented (admin/provider supplies image URLs). Razorpay webhooks are not implemented (a payment finished after the 15-minute hold may need manual reconciliation).
The login token is kept in browser storage; an httpOnly cookie would be stronger.
Hotels have no separate room inventory; availability is counted per departure.


## Password reset email setup

Roamora includes a forgot-password and reset-password flow. To send real reset emails,
configure these variables in your server environment (or local `.env` file):

- `RESEND_API_KEY`: API key from your Resend account.
- `EMAIL_FROM`: sender address verified with Resend (for example, `Roamora <support@yourdomain.com>`).
- `FRONTEND_URL`: public frontend URL used in reset links (locally, `http://localhost:5173`).

The reset token is stored as a SHA-256 hash and expires after 30 minutes. Without the
email settings, the pages load but the server returns a configuration error when a
registered user requests a reset email. Do not commit real API keys to source control.


## Handbook alignment (Project 7)
The implementation covers the Project 7 roles and core workflow: Admin manages catalogue and platform records; Travellers create trips and day-wise itineraries, save destinations, book services, view/cancel bookings and submit reviews; Travel Partners create packages and departures and confirm/reject bookings for their own packages. The backend checks trip ownership and provider package ownership. Mock payment is used for demonstration and no card data is stored.

### Local demo accounts
- Admin: `admin@roamora.test` / `Admin@12345` (change via environment variables before first startup).
- Traveller and Travel Partner: create accounts using the registration form and select the corresponding account type.

### Test the handbook workflow
1. Sign up as a Travel Partner, create a package and add a future departure date.
2. Sign up as a Traveller, create a trip, add activities to multiple days and save a destination.
3. Browse the package, book the departure and complete the mock payment.
4. Sign in as the Travel Partner to review the package's booking requests. The Admin can manage the catalogue and users/roles.
5. As the Traveller, verify the booking, cancel if eligible, and submit a review after a confirmed booking.

### Security / demo notes
- Passwords are bcrypt hashes; sessions use JWT; protected endpoints enforce user, admin or provider authorization.
- Trip records are scoped to their owner; provider package and booking records are scoped to the provider.
- Mock payment is a simulation. Do not enter real card credentials. Never commit `.env` or real API keys.
- Real email delivery for password reset requires `RESEND_API_KEY`, a verified `EMAIL_FROM`, and `FRONTEND_URL`.
