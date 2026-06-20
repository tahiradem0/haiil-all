export default function HomePage({ navigate, gyms, products, favorites, toggleFav, addToCart, Icons }) {
  return (
    <>
      {/* PREMIUM HERO */}
      <div className="premium-hero">
        <div className="hero-glow-1"></div>
        <div className="hero-glow-2"></div>
        
        <div className="premium-hero-content fade-up">
          <div className="premium-hero-badge">
            <span className="pulse-dot"></span> Welcome to Haiil
          </div>
          <h1 className="premium-hero-title">
            The Future of <br/><span className="text-gradient">Fitness & Gear</span>
          </h1>
          <p className="premium-hero-subtitle">
            Discover premium gyms, cutting-edge smart equipment, and an elite community all in one beautifully designed ecosystem.
          </p>
          <div className="premium-hero-actions">
            <button className="btn btn-primary btn-lg" onClick={() => navigate('marketplace')}>
              Explore Gyms
            </button>
            <button className="btn btn-outline btn-lg" onClick={() => navigate('shop')}>
              Shop Equipment
            </button>
          </div>
        </div>

        <div className="hero-visual fade-up" style={{ animationDelay: '0.2s' }}>
          {/* Main Gym Image */}
          <img src="https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=600&h=800&fit=crop" alt="Smart Gym" className="hero-img-main" />
          {/* Floating Gym Gear / Accessory */}
          <img src="https://images.unsplash.com/photo-1593079831268-3381b0db4a77?w=400&h=500&fit=crop" alt="Dumbbells" className="hero-img-side-1" />
          {/* Floating Smart Product */}
          <img src="https://images.unsplash.com/photo-1575311373937-040b8e1fd5b6?w=400&h=400&fit=crop" alt="NFC Band" className="hero-img-side-2" />
        </div>
      </div>

      {/* ECOSYSTEM OVERVIEW */}
      <div style={{ padding: '80px 0', background: 'var(--white)' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <h2 style={{ fontSize: 32, fontWeight: 900, marginBottom: 16 }}>Everything You Need, Connected.</h2>
            <p style={{ fontSize: 16, color: 'var(--gray-600)', maxWidth: 600, margin: '0 auto' }}>
              We provide premium supplements, state-of-the-art smart gym machines, and branded clothing. 
              Plus, we rank and list the best fitness centers right in your neighborhood.
            </p>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 24 }}>
            <div style={{ padding: 24, borderRadius: 'var(--radius-lg)', background: 'var(--bg-body)', border: '1px solid var(--gray-100)', textAlign: 'center' }}>
              <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(124, 58, 237, 0.1)', color: 'var(--purple)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <Icons.Activity width={24} height={24} />
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Find Nearby Gyms</h3>
              <p style={{ fontSize: 14, color: 'var(--gray-600)' }}>Using location tracking, we instantly connect you with highly-ranked gyms just minutes away.</p>
            </div>
            
            <div style={{ padding: 24, borderRadius: 'var(--radius-lg)', background: 'var(--bg-body)', border: '1px solid var(--gray-100)', textAlign: 'center' }}>
              <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(124, 58, 237, 0.1)', color: 'var(--purple)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <Icons.ShoppingCart width={24} height={24} />
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Smart Equipment</h3>
              <p style={{ fontSize: 14, color: 'var(--gray-600)' }}>From neural treadmills to smart weight pads, upgrade your training with IoT hardware.</p>
            </div>

            <div style={{ padding: 24, borderRadius: 'var(--radius-lg)', background: 'var(--bg-body)', border: '1px solid var(--gray-100)', textAlign: 'center' }}>
              <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(124, 58, 237, 0.1)', color: 'var(--purple)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <Icons.Star width={24} height={24} />
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Supplements & Gear</h3>
              <p style={{ fontSize: 14, color: 'var(--gray-600)' }}>Fuel your gains with our AI-curated nutrition packages and shop premium athletic clothing.</p>
            </div>
          </div>
        </div>
      </div>

      {/* FEATURED GYMS */}
      <div style={{ marginBottom: 32 }}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">Featured Gyms</h2>
            <button className="section-link" onClick={() => navigate('marketplace')}>See All</button>
          </div>
        </div>
        <div className="gym-grid">
          {gyms.slice(0, 3).map((gym, i) => (
            <div className="gym-card fade-up" key={gym.id} style={{ animationDelay: `${i * 0.08}s` }} onClick={() => navigate('gymDetail', gym)}>
              <img src={gym.images[0]} alt={gym.name} className="gym-card-img" />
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
                  <span><Icons.Activity width={14} height={14} /> {gym.capacity}% full</span>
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
        </div>
      </div>

      {/* POPULAR PRODUCTS */}
      <div style={{ marginBottom: 40 }}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">Popular Products</h2>
            <button className="section-link" onClick={() => navigate('shop')}>See All</button>
          </div>
        </div>
        <div className="product-grid">
          {products.slice(0, 4).map((p, i) => (
            <div className="product-card fade-up" key={p.id} style={{ animationDelay: `${i * 0.06}s` }} onClick={() => navigate('productDetail', p)}>
              <button className={`product-fav ${favorites.includes(p.id) ? 'liked' : ''}`}
                onClick={(e) => { e.stopPropagation(); toggleFav(p.id); }}>
                <Icons.Heart width={16} height={16} style={favorites.includes(p.id) ? { fill: 'var(--red)', color: 'var(--red)' } : {}} />
              </button>
              <img src={p.image} alt={p.name} className="product-card-img" />
              <div className="product-card-body">
                <div className="product-card-cat">{p.category}</div>
                <div className="product-card-name">{p.name}</div>
                <div className="product-card-bottom">
                  <div className="product-card-price">{p.price.toLocaleString()} <small>ETB</small></div>
                  <button className="product-cart-btn" onClick={(e) => { e.stopPropagation(); addToCart(p); }}>
                    <Icons.ShoppingCart width={16} height={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* CTA BANNER */}
      <div className="container" style={{ marginBottom: 40 }}>
        <div style={{
          background: 'var(--pure-black)', borderRadius: 24, padding: '48px 36px',
          display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--purple)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 12 }}>
            For Gym Owners
          </div>
          <h2 style={{ fontSize: 28, fontWeight: 900, color: 'white', marginBottom: 12, letterSpacing: -0.5 }}>
            List Your Gym on Haiil
          </h2>
          <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.6)', maxWidth: 420, lineHeight: 1.7, marginBottom: 24 }}>
            Reach thousands of fitness enthusiasts. Get real-time analytics, smart access control, and grow your membership.
          </p>
          <button className="btn btn-white" onClick={() => navigate('pricing')}>
            View Plans <Icons.ArrowRight width={16} height={16} />
          </button>
        </div>
      </div>
    </>
  );
}
