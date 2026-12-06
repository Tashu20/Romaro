import { useSearchParams } from 'react-router-dom';
import { useFetch, Loading } from '../lib.jsx';
import Card from './Card.jsx';
import { categories } from './Home.jsx';

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const get = (k) => params.get(k) || '';
  const set = (k) => (e) => { const next = new URLSearchParams(params); next.set(k, e.target.value); setParams(next, { replace: true }); };
  const { data, error } = useFetch(`/packages?${params}`);
  return (
    <section className="wrap">
      <h1>Holiday packages</h1>
      <div className="filters">
        <input placeholder="Search destination" value={get('q')} onChange={set('q')} aria-label="Search" />
        <select value={get('region')} onChange={set('region')} aria-label="Region"><option value="">India and abroad</option><option value="india">India</option><option value="abroad">International</option></select>
        <select value={get('category')} onChange={set('category')} aria-label="Type"><option value="">All types</option>{categories.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={get('max')} onChange={set('max')} aria-label="Budget"><option value="">Any budget</option><option value="10000">Up to ₹10,000</option><option value="20000">Up to ₹20,000</option><option value="35000">Up to ₹35,000</option><option value="70000">Up to ₹70,000</option><option value="150000">Up to ₹1,50,000</option><option value="200000">Up to ₹2,00,000</option><option value="300000">Up to ₹3,00,000</option><option value="500000">Up to ₹5,00,000</option></select>
        <select value={get('nights')} onChange={set('nights')} aria-label="Duration"><option value="">Any duration</option><option value="short">1 to 3 nights</option><option value="long">4+ nights</option></select>
        <select value={get('sort')} onChange={set('sort')} aria-label="Sort"><option value="popular">Most popular</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="rating">Top rated</option></select>
      </div>
      {!data ? <Loading error={error} /> : data.length
        ? <div className="grid">{data.map((p) => <Card key={p._id} p={p} />)}</div>
        : <p className="empty">No packages match these filters.</p>}
    </section>
  );
}
