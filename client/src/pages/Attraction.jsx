import { Photo, inr } from '../lib.jsx';

export default function Attraction({ a, destination }) {
  return (
    <article className="card">
      <Photo src={a.image} alt={a.name} />
      <div className="body">
        <small>{a.area}</small>
        <h3>{a.name}</h3>
        <strong>{a.price > 0 ? inr(a.price) : 'Free'} {a.price > 0 && <span className="muted">per person</span>}</strong>

      </div>
    </article>
  );
}
