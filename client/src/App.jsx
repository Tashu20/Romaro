import { useEffect, useState } from 'react';
import { Routes, Route, Link, NavLink, Navigate, useLocation } from 'react-router-dom';
import { api, AuthContext, useAuth, Loading } from './lib.jsx';
import Home from './pages/Home.jsx';
import Explore from './pages/Explore.jsx';
import PackagePage from './pages/Package.jsx';
import { Stay, Ride } from './pages/Book.jsx';
import { Hotels, Activities, Transport } from './pages/Browse.jsx';
import HotelPage from './pages/Hotel.jsx';
import Checkout from './pages/Checkout.jsx';
import { MyBookings, BookingPage } from './pages/Bookings.jsx';
import { Login, Profile } from './pages/Account.jsx';
import { ForgotPassword, ResetPassword } from './pages/ForgotPassword.jsx';
import TripPlanner from './pages/TripPlanner.jsx';
import Provider from './pages/Provider.jsx';
import Admin from './pages/Admin.jsx';
import { About, Contact, Policies, NotFound } from './pages/Info.jsx';

function Guard({ adminOnly, providerOnly, children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;
  if (providerOnly && user.role !== 'provider') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!localStorage.getItem('token'));
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    if (!ready) api('/auth/me').then(setUser).catch(() => localStorage.removeItem('token')).finally(() => setReady(true));
  }, [ready]);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);

  const login = ({ token, user }) => { localStorage.setItem('token', token); setUser(user); };
  const logout = () => { localStorage.removeItem('token'); setUser(null); };
  if (!ready) return <Loading />;

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout }}>
      <header className="nav">
        <div className="wrap">
          <Link to="/" className="logo">Roam<span>ora</span></Link>
          <button className="menu" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
          <nav className={open ? 'open' : ''}>
            <NavLink to="/explore">Packages</NavLink>
            <NavLink to="/hotels">Hotels</NavLink>
            <NavLink to="/activities">Activities</NavLink>
            <NavLink to="/transport">Transport</NavLink>
            <NavLink to="/contact">Contact</NavLink>
            {user && <NavLink to="/bookings">My bookings</NavLink>}
            {user && user.role !== 'admin' && <NavLink to="/trip-planner">Trip planner</NavLink>}
            {user?.role === 'provider' && <NavLink to="/provider">Partner dashboard</NavLink>}
            {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
            {user
              ? <><NavLink to="/profile">{user.name.split(' ')[0]}</NavLink><button className="btn ghost" onClick={logout}>Log out</button></>
              : <NavLink to="/login" className="btn">Log in</NavLink>}
          </nav>
        </div>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/packages/:id" element={<PackagePage />} />
          <Route path="/hotels" element={<Hotels />} />
          <Route path="/activities" element={<Activities />} />
          <Route path="/transport" element={<Transport />} />
          <Route path="/stay/:id" element={<Guard><Stay /></Guard>} />
          <Route path="/ride/:id" element={<Guard><Ride /></Guard>} />
          <Route path="/hotels/:id" element={<HotelPage />} />
          <Route path="/checkout/:id" element={<Guard><Checkout /></Guard>} />
          <Route path="/bookings" element={<Guard><MyBookings /></Guard>} />
          <Route path="/trip-planner" element={<Guard><TripPlanner /></Guard>} />
          <Route path="/provider" element={<Guard providerOnly><Provider /></Guard>} />
          <Route path="/bookings/:id" element={<Guard><BookingPage /></Guard>} />
          <Route path="/profile" element={<Guard><Profile /></Guard>} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/admin" element={<Guard adminOnly><Admin /></Guard>} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/policies" element={<Policies />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer>
        <div className="wrap">
          <div><div className="logo">Roam<span>ora</span></div></div>
          <div><Link to="/explore">All packages</Link><Link to="/about">About</Link><Link to="/policies">Cancellation and privacy</Link><Link to="/contact">Help</Link></div>
        </div>
      </footer>
    </AuthContext.Provider>
  );
}
