# Roamora — Capstone Handbook Compliance (Project 7)

This project is aligned to **Project 7: Travel Planning & Booking Platform** in the Capstone Project Handbook.

## Implemented requirements

| Handbook requirement | Roamora implementation |
|---|---|
| Admin, Traveller and Travel Partner roles | Registration supports Traveller or Travel Partner; Admin is created from environment configuration. Backend middleware checks provider/admin permissions. |
| Registration, login, logout, protected pages | JWT authentication, bcrypt password hashing, protected routes and blocked-account checks. |
| Forgot/reset password | Hashed one-time reset token, 30-minute expiry and Resend email integration (requires environment configuration). |
| Traveller profile and preferences | Profile details, saved travellers, preferred destination categories and budget. |
| Destination discovery | Destination and package catalogues, destination category/search filters, destination detail context on package pages. |
| Trip planner and itinerary | Persistent trips with destination, dates, traveller count and notes; create/edit/delete trips; add/edit/delete day-wise itinerary items and reorder by day/time. |
| Saved destinations | Authenticated save/remove/list endpoints and saved destination display. |
| Packages and services | Admin manages destination/hotel/package/departure records; providers create/edit their own packages and add departure dates. |
| Booking and payment | Server-side quote calculation, seat hold, booking reference, mock payment and optional Razorpay test mode. |
| Booking management | Traveller views/cancels own bookings; travel partner confirms/rejects requests for their own packages; admin manages all bookings. Provider approval is required before payment for provider-owned packages. |
| Reviews and notifications | Review submission after a confirmed booking and notification feed for account/booking events. |
| Admin panel | Dashboard, CSV summary, catalogue CRUD, booking/user/review/message management and role assignment. |
| Database persistence and API | MongoDB/Mongoose models and REST endpoints; owner checks for trips and provider-owned package/booking checks. |
| Validation and error handling | Server-side validation, duplicate email handling, seat availability checks, centralized JSON errors and login rate limiting. |
| Responsive UI | Existing responsive React/Vite layout and mobile navigation retained. |

## Key database entities

- `User`: account, role, password hash, saved packages/destinations, saved travellers and preferences.
- `Destination`: destination profile, category, images, attractions and transport options.
- `Package`: destination, provider owner, pricing, inclusions, package itinerary and rating.
- `Departure`: package date and seat capacity/booked count.
- `Trip`: owner, destination, dates, travellers, notes and embedded day-wise itinerary.
- `Booking`: traveller, package/service, departure, traveller details, price, provider approval, payment and status.
- `Review`, `Notification`, `Hotel`, `Message`: feedback, alerts, accommodation and contact records.

## API groups

- Authentication: `/api/auth/register`, `/login`, `/me`, `/password`, `/forgot-password`, `/reset-password`, `/saved-destinations` and notifications.
- Catalogue: `/api/destinations`, `/packages`, `/hotels`, package reviews and contact.
- Trips: `/api/trips` and `/api/trips/:id/itinerary` CRUD.
- Bookings: `/api/bookings` quote/create/list/detail/payment/cancel operations.
- Travel partner: `/api/provider/overview`, `/packages`, `/packages/:id/departures` and `/bookings/:id`.
- Admin: `/api/admin/stats`, catalogue CRUD, bookings, users, reviews and messages.

## Manual submission checklist

These items depend on the student's accounts/environment and must be completed before final submission:

1. Push the project to the required GitHub repository and maintain meaningful commits.
2. Configure MongoDB Atlas or the supported local database, JWT secret and admin credentials in environment variables.
3. Configure Resend (`RESEND_API_KEY`, verified `EMAIL_FROM`, `FRONTEND_URL`) to demonstrate real password-reset email delivery.
4. Deploy frontend/backend or prepare the local run setup and demonstrate it reliably.
5. Create one Traveller and one Travel Partner demo account; keep demo credentials private to the evaluator/team and do not commit secrets.
6. Import/run the API tests with the server and database running (`npm test`) and demonstrate key requests in Postman.
7. Demonstrate the complete workflow: provider creates package/departure → traveller creates trip/itinerary → traveller books → provider approves → traveller pays → booking appears in My Bookings → review after travel.

## Known limitations

- Resend email delivery is inactive until valid credentials and a verified sender are configured.
- Images are supplied as URLs; direct file upload is not implemented.
- Payment simulation is for demonstration only. Razorpay test mode is optional; live payments are not enabled.
- Razorpay webhook reconciliation and hotel room-level inventory are outside the current scope.
