import { useState } from 'react';

export default function ShopPage({ navigate, products, favorites, toggleFav, addToCart, Icons }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const uniqueCategories = Array.from(new Set(products.map(p => p.category)));
  const categories = ['All', ...uniqueCategories];

  const filtered = products.filter(p => {
    const matchCategory = activeCategory === 'All' || p.category === activeCategory;
    const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCategory && matchSearch;
  });

  return (
    <>
      <div className="page-hero" style={{ paddingBottom: 24 }}>
        <h1 className="page-hero-title">Haiil Store</h1>
        <p className="page-hero-sub">Smart hardware, gym equipment, and premium fitness gear.</p>
        <div style={{ marginTop: 24, position: 'relative', maxWidth: 500, margin: '24px auto 0' }}>
          <Icons.Search style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} width={20} height={20} />
          <input 
            type="text" 
            placeholder="Search products..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: '100%', padding: '14px 16px 14px 44px', borderRadius: 100, border: '1px solid var(--gray-200)', fontSize: 15, outline: 'none', background: 'var(--white)' }}
          />
        </div>
      </div>

      <div className="cat-scroll">
        {categories.map(c => (
          <button key={c} className={`cat-pill ${activeCategory === c ? 'active' : ''}`} onClick={() => setActiveCategory(c)}>{c}</button>
        ))}
      </div>

      <div className="container" style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--gray-400)' }}>
          {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
        </div>
      </div>

      <div className="product-grid" style={{ marginBottom: 40 }}>
        {filtered.map((p, i) => (
          <div className="product-card fade-up" key={p.id} style={{ animationDelay: `${i * 0.06}s` }} onClick={() => navigate('productDetail', p)}>
            <button className={`product-fav ${favorites.includes(p.id) ? 'liked' : ''}`}
              onClick={(e) => { e.stopPropagation(); toggleFav(p.id); }}>
              <Icons.Heart width={16} height={16} style={favorites.includes(p.id) ? { fill: 'var(--red)', color: 'var(--red)' } : {}} />
            </button>
            <img src={p.image} alt={p.name} className="product-card-img" />
            <div className="product-card-body">
              <div className="product-card-cat">{p.category}</div>
              <div className="product-card-name">{p.name}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 8, fontSize: 13 }}>
                <Icons.Star width={12} height={12} style={{ color: '#F59E0B' }} />
                <span style={{ fontWeight: 600 }}>{p.rating}</span>
                <span style={{ color: 'var(--gray-400)' }}>· {p.sold.toLocaleString()} sold</span>
              </div>
              <div className="product-card-bottom">
                <div className="product-card-price">{p.price.toLocaleString()} <small>ETB</small></div>
                <button className="product-cart-btn" onClick={(e) => { e.stopPropagation(); addToCart(p); }}>
                  <Icons.ShoppingCart width={16} height={16} />
                </button>
              </div>
            </div>
          </div>
        ))}

        {/* Product Ad Campaign Card */}
        {filtered.length > 0 && (
          <div className="product-card fade-up" style={{ animationDelay: '0.5s', gridColumn: '1 / -1', background: 'var(--pure-black)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px', color: 'white', textAlign: 'center', minHeight: 300, position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: -50, right: -50, width: 200, height: 200, background: 'rgba(124, 58, 237, 0.3)', filter: 'blur(50px)', borderRadius: '50%' }}></div>
            <div style={{ position: 'absolute', bottom: -50, left: -50, width: 200, height: 200, background: 'rgba(234, 179, 8, 0.2)', filter: 'blur(50px)', borderRadius: '50%' }}></div>
            <div style={{ position: 'relative', zIndex: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, color: '#EAB308', margin: '0 auto 12px' }}>Limited Time Offer</div>
              <h3 style={{ fontSize: 32, fontWeight: 900, marginBottom: 12, letterSpacing: -1 }}>Get 20% Off Smart Doors</h3>
              <p style={{ opacity: 0.8, maxWidth: 400, fontSize: 15, lineHeight: 1.6, margin: '0 auto 24px' }}>Upgrade your gym access control. Order today and get free installation from Haiil experts.</p>
              <button className="btn btn-white btn-lg" style={{ margin: '0 auto' }} onClick={() => navigate('pricing')}>Upgrade Gym <Icons.ArrowRight width={16} height={16}/></button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
