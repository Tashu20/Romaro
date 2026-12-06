import { Link, useNavigate } from 'react-router-dom';
import { api, inr, Scene, useAuth } from '../lib.jsx';

export default function Card({ p }) {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const saved = user?.favourites.includes(p._id);
  const toggle = async () => {
    if (!user) return navigate('/login');
    setUser(await api(`/auth/favourites/${p._id}`, { method: 'POST' }));
  };
  return (
    <article className="card">
      <button className={`heart ${saved ? 'on' : ''}`} onClick={toggle} aria-label={saved ? 'Remove from saved' : 'Save package'}>{saved ? '♥' : '♡'}</button>
      <Link to={`/packages/${p._id}`}>
        <Scene d={p.destination} />
        <div className="body">
          <small>{p.destination.name}, {p.destination.state}</small>
          <h3>{p.title}</h3>
          <div className="between"><span className="muted">{p.nights}N / {p.nights + 1}D</span><span>★ {p.rating || 'New'} <span className="muted">({p.reviewCount})</span></span></div>
          <div className="between"><strong className="price">{inr(p.price)}</strong><span className="muted">per person</span></div>
        </div>
      </Link>
    </article>
  );
}
