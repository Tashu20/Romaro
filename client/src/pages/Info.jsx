import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib.jsx';

export const About = () => (
  <section className="wrap narrow">
    <h1>About Roamora</h1>
    <p>Roamora is a travel booking and itinerary management system built as a final-year capstone project. Travellers can search destinations, compare itineraries, book seats, pay in test mode and manage their trips. Administrators manage destinations, hotels, packages, departure dates and bookings.</p>
  </section>
);

export function Contact() {
  const empty = { name: '', email: '', message: '' };
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState('');
  const bind = (k) => ({ required: true, value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  const submit = async (e) => {
    e.preventDefault();
    try { setStatus((await api('/contact', { method: 'POST', body: form })).message); setForm(empty); } catch (err) { setStatus(err.message); }
  };
  return (
    <section className="wrap narrow">
      <h1>Contact and help</h1>
      <form className="panel" onSubmit={submit}>
        <label>Name<input {...bind('name')} /></label>
        <label>Email<input type="email" {...bind('email')} /></label>
        <label>Message<textarea rows={5} maxLength={1000} {...bind('message')} /></label>
        <button className="btn">Send message</button>
        {status && <p className="notice">{status}</p>}
      </form>
      <h2>Common questions</h2>
      <details><summary>How long are seats held?</summary><p>15 minutes. Unpaid bookings then expire.</p></details>
      <details><summary>Where is my voucher?</summary><p>Open the booking under My trips and choose Print voucher.</p></details>
    </section>
  );
}

export const Policies = () => (
  <section className="wrap narrow">
    <h1>Cancellation and privacy</h1>
    <h2>Payment methods</h2>
    <ul>
      <li>UPI, card, net banking and wallet: simulated, so no money moves and no card or UPI details are collected</li>
      <li>Cash on delivery: for bookings up to ₹50,000. Booking is confirmed now and cash is collected when the voucher is delivered</li>
      <li>Pay at tour desk: confirm now and pay at our desk before you travel</li>
      <li>Razorpay test mode: available when the site owner adds test keys</li>
    </ul>
    <h2>Refunds</h2>
    <ul><li>15 days or more before travel: 90% refund</li><li>7 to 14 days: 50% refund</li><li>Less than 7 days: no refund</li><li>Trips cancelled by us: full refund</li></ul>
    <h2>Photo credits</h2>
    <p>Photos from <a href="https://unsplash.com">Unsplash</a> by Ishvani Hans, Naman Jaswani, Nikunj Mundra, Jacopo Marello, Abhishek Prasad, tatonomusic, Aditya Rao, Lens Fables, Amol Valimbe, and other Unsplash photographers for international, hotel, activity and home page images.</p>
    <h2>Privacy</h2>
    <p>We store your name, email, phone and booking details to run the service. Passwords are stored only as hashes. We never collect or store card details.</p>
  </section>
);

export const NotFound = () => <section className="wrap center"><h1>Page not found</h1><Link to="/" className="btn">Go home</Link></section>;
