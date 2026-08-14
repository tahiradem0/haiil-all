import { useState } from 'react';

export default function MarketPlace({ navigate, gyms, favorites, toggleFav, Icons }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const categories = ['All', 'Haiil Integrated', 'Powerlifting', 'Cardio', 'Wellness', '24/7'];

  const filtered = gyms.filter(g => {
    const matchCat = activeCategory === 'All' || g.tags.some(t => t.toLowerCase().includes(activeCategory.toLowerCase())) || (activeCategory === 'Haiil Integrated' && g.haiilIntegrated);
    const matchSearch = !searchQuery || g.name.toLowerCase().includes(searchQuery.toLowerCase()) || g.location.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <>
      <div className="page-hero" style={{ paddingBottom: 24 }}>
        <h1 className="page-hero-title">Discover Gyms</h1>
        <p className="page-hero-sub">Find, compare, and subscribe to the best fitness facilities near you.</p>
        {/* Search */}
        <div style={{ maxWidth: 440, margin: '24px auto 0', position: 'relative' }}>
          <Icons.Search width={18} height={18} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
          <input className="form-input" placeholder="Search gyms, locations..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            style={{ paddingLeft: 44, borderRadius: 'var(--radius-full)', background: 'var(--gray-50)' }} />
        </div>
      </div>

      {/* Categories */}
      <div className="cat-scroll">
        {categories.map(c => (
          <button key={c} className={`cat-pill ${activeCategory === c ? 'active' : ''}`} onClick={() => setActiveCategory(c)}>{c}</button>
        ))}
      </div>

      {/* Results */}
      <div className="container" style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--gray-400)', padding: '0 4px' }}>
          {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
        </div>
      </div>

      <div className="gym-grid" style={{ marginBottom: 40 }}>
        {filtered.map((gym, i) => (
          <div className="gym-card fade-up" key={gym.id} style={{ animationDelay: `${i * 0.06}s` }} onClick={() => navigate('gymDetail', gym)}>
            <div style={{ position: 'relative' }}>
              <img src={gym.images[0]} alt={gym.name} className="gym-card-img" />
              <div style={{
                position: 'absolute', top: 12, left: 12,
                padding: '6px 12px', borderRadius: 'var(--radius-full)',
                background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(8px)',
                fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6,
                boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
              }}>
                <div style={{ width: 8, height: 8, borderRadius: 4, background: gym.capacity > 70 ? 'var(--red)' : 'var(--green)' }} />
                {gym.capacity}% Full
              </div>
              {/* Haiil badge */}
              {gym.haiilIntegrated && (
                <div style={{
                  position: 'absolute', top: 12, right: 12,
                  padding: '6px 12px', borderRadius: 'var(--radius-full)',
                  background: 'var(--purple)', color: 'white',
                  fontSize: 11, fontWeight: 700,
                }}>
                  ⚡ Haiil Integrated
                </div>
              )}
            </div>

            <div className="gym-card-body">
              <div className="gym-card-top">
                <img src={gym.logo} alt="" className="gym-card-avatar" />
                <div>
                  <div className="gym-card-name">{gym.name}</div>
                  <div className="gym-card-badge">
                    <Icons.Star width={12} height={12} style={{ color: '#F59E0B' }} /> {gym.rating ? gym.rating.toFixed(1) : '0.0'} / 10 · Rated by Haiil
                  </div>
                </div>
              </div>
              <div className="gym-card-stats">
                <span><Icons.MapPin width={14} height={14} /> {gym.distance}</span>
                <span><Icons.Activity width={14} height={14} /> {gym.tags[0]}</span>
                <span><Icons.Clock width={14} height={14} /> {gym.openHours}</span>
              </div>
            </div>

            <div className="gym-card-footer">
              <div className="gym-card-price">
                {gym.plans && gym.plans.length > 0 ? gym.plans[0].price.toLocaleString() : 'N/A'} ETB <small>/mo</small>
              </div>
              <button className="btn btn-primary btn-sm" onClick={(e) => { e.stopPropagation(); navigate('gymDetail', gym); }}>
                Explore <Icons.ArrowRight width={14} height={14} />
              </button>
            </div>
          </div>
        ))}
        
        {/* Ad Campaign Card */}
        <div className="gym-card fade-up" style={{ animationDelay: '0.5s', gridColumn: '1 / -1', background: 'linear-gradient(135deg, var(--black) 0%, var(--purple) 100%)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '32px 40px', color: 'white' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.5, opacity: 0.8, marginBottom: 8 }}>Sponsored</div>
            <h3 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8 }}>Upgrade Your Gym with Haiil OS</h3>
            <p style={{ opacity: 0.8, maxWidth: 400, fontSize: 15, lineHeight: 1.6 }}>Get the ultimate management system. Hardware, software, and member app included.</p>
          </div>
          <button className="btn btn-white" onClick={() => navigate('pricing')}>Get Started <Icons.ArrowRight width={16} height={16}/></button>
        </div>
        
        <style>{`
          @media(max-width: 768px) {
            .gym-card[style*="gridColumn"] { flex-direction: column; text-align: center; gap: 24px; padding: 32px 24px !important; }
            .gym-card[style*="gridColumn"] button { width: 100%; justify-content: center; }
          }
        `}</style>
      </div>
    </>
  );
}
