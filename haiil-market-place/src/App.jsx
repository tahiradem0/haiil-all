import { useState, useEffect } from 'react';
import { pricingPlans } from './data/mockData';
import HomePage from './pages/HomePage';
import MarketPlace from './pages/MarketPlace';
import GymDetail from './pages/GymDetail';
import ShopPage from './pages/ShopPage';
import ProductDetail from './pages/ProductDetail';
import ContactPage from './pages/ContactPage';
import PricingPage from './pages/PricingPage';
import CartPage from './pages/CartPage';
import PaymentVerify from './pages/PaymentVerify';

// Haiil Logo SVG (from landing page)
const HaiilLogo = () => (
  <svg width="28" height="28" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="logoGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#6D28D9" />
        <stop offset="100%" stopColor="#A78BFA" />
      </linearGradient>
    </defs>
    <rect width="40" height="40" rx="10" fill="url(#logoGrad)" />
    <path d="M12 12v16M12 20h8M28 12v16M20 28h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// Simple icon components
const Icons = {
  Home: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
  Search: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  Shop: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg>,
  User: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  Menu: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  X: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  Heart: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>,
  Star: (p) => <svg {...p} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
  MapPin: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>,
  Clock: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  Phone: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/></svg>,
  Mail: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22 6 12 13 2 6"/></svg>,
  ArrowRight: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>,
  ArrowLeft: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>,
  Check: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>,
  Zap: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>,
  ShoppingCart: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6"/></svg>,
  MessageCircle: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/></svg>,
  Globe: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>,
  Shield: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  Activity: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  Users: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>,
  Wifi: (p) => <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12.55a11 11 0 0114.08 0"/><path d="M1.42 9a16 16 0 0121.16 0"/><path d="M8.53 16.11a6 6 0 016.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>,
};

export { Icons, HaiilLogo };

export default function App() {
  // --- URL-based routing ---
  const BASE = '';

  const getRouteFromURL = () => {
    const path = window.location.pathname.replace(BASE, '').replace(/^\/+/, '').replace(/\/+$/, '') || 'home';
    const params = new URLSearchParams(window.location.search);
    if (params.get('tx_ref')) return 'verify';
    // Reverse map URL paths to internal page IDs
    const urlToPage = {
      '': 'home',
      'home': 'home',
      'gyms': 'marketplace',
      'gym': 'gymDetail',
      'shop': 'shop',
      'product': 'productDetail',
      'about': 'about',
      'contact': 'contact',
      'pricing': 'pricing',
      'cart': 'cart',
      'verify': 'verify',
    };
    return urlToPage[path] || 'home';
  };

  const [page, setPage] = useState(getRouteFromURL);
  const [selectedGym, setSelectedGym] = useState(() => {
    const route = getRouteFromURL();
    if (route === 'gymDetail') {
      const saved = sessionStorage.getItem('haiil_selected_gym');
      return saved ? JSON.parse(saved) : null;
    }
    return null;
  });
  const [selectedProduct, setSelectedProduct] = useState(() => {
    const route = getRouteFromURL();
    if (route === 'productDetail') {
      const saved = sessionStorage.getItem('haiil_selected_product');
      return saved ? JSON.parse(saved) : null;
    }
    return null;
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [cart, setCart] = useState([]);
  const [marketProducts, setMarketProducts] = useState([]);
  const [dynamicGyms, setDynamicGyms] = useState([]);
  const [locationGranted, setLocationGranted] = useState(() => {
    return localStorage.getItem('haiil_location_prompted') ? true : null;
  });

  // Listen to browser back/forward
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      localStorage.setItem('haiil_referral_code', ref);
    }

    const onPopState = () => {
      const route = getRouteFromURL();
      setPage(route);
      // Restore detail data from sessionStorage if navigating back
      if (route === 'gymDetail') {
        const gymData = sessionStorage.getItem('haiil_selected_gym');
        if (gymData) setSelectedGym(JSON.parse(gymData));
      } else if (route === 'productDetail') {
        const prodData = sessionStorage.getItem('haiil_selected_product');
        if (prodData) setSelectedProduct(JSON.parse(prodData));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/market/products`)
      .then(res => res.json())
      .then(data => {
        const mappedProducts = data.map(p => ({
          id: p.id,
          name: p.title,
          category: p.category,
          price: p.price,
          image: p.imageUrls && p.imageUrls.length > 0 ? p.imageUrls[0] : 'https://images.unsplash.com/photo-1579722820308-d74e571900a9?w=800&q=80',
          rating: 4.8,
          sold: 120,
          description: p.description || 'Premium Haiil product.',
          isB2BOnly: p.isB2BOnly
        }));
        setMarketProducts(mappedProducts.filter(p => !p.isB2BOnly));
      })
      .catch(err => console.error('Error fetching market products:', err));

    fetch(`${import.meta.env.VITE_API_URL}/admin/gyms`)
      .then(res => res.json())
      .then(data => {
        const mappedGyms = data.map(g => ({
          id: g.id,
          name: g.gymName,
          tagline: "Haiil Integrated Gym",
          description: "Premium fitness facility powered by Haiil OS.",
          haiilRating: g.haiilRating || 0,
          rating: g.haiilRating || 0,
          distance: "0.0 km",
          capacity: g.maxCapacity > 0 ? Math.round(((g._count?.members || 0) / g.maxCapacity) * 100) : 0,
          membersCount: g._count?.members || 0,
          maxCapacity: g.maxCapacity,
          location: g.address,
          latitude: g.latitude,
          longitude: g.longitude,
          phone: g.phone || "",
          email: g.email || "",
          additionalPhones: g.additionalPhones || [],
          additionalEmails: g.additionalEmails || [],
          openHours: `${g.openingTime} - ${g.closingTime}`,
          haiilIntegrated: true,
          images: g.gallery?.length > 0 ? g.gallery : ["https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&h=500&fit=crop&q=80"],
          logo: g.logoUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(g.gymName)}&background=111111&color=ffffff&size=200`,
          amenities: ["WiFi", "Showers"],
          tags: ["Haiil Gym"],
          plans: g.plans ? g.plans.map(pl => ({ name: pl.name, price: pl.price, period: pl.duration })) : []
        }));
        setDynamicGyms(mappedGyms);
        // Sync selectedGym with live data if we're currently viewing a gym
        setSelectedGym(prev => {
          if (!prev) return prev;
          const updatedGym = mappedGyms.find(g => g.id === prev.id);
          if (updatedGym) {
            sessionStorage.setItem('haiil_selected_gym', JSON.stringify(updatedGym));
            return updatedGym;
          }
          return prev;
        });
      })
      .catch(err => console.error('Error fetching gyms:', err));
  }, []);

  const handleLocationSubmit = () => {
    localStorage.setItem('haiil_location_prompted', 'yes');
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setLocationGranted(true);
          
          setDynamicGyms(prev => {
            const R = 6371; // Earth's radius in km
            const mapped = prev.map(gym => {
              if (gym.latitude && gym.longitude) {
                const dLat = (gym.latitude - latitude) * Math.PI / 180;
                const dLon = (gym.longitude - longitude) * Math.PI / 180;
                const a = 
                  Math.sin(dLat/2) * Math.sin(dLat/2) +
                  Math.cos(latitude * Math.PI / 180) * Math.cos(gym.latitude * Math.PI / 180) * 
                  Math.sin(dLon/2) * Math.sin(dLon/2);
                const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
                const d = R * c;
                return { 
                  ...gym, 
                  distanceValue: d, 
                  distance: d < 1 ? '< 1 km' : `${d.toFixed(1)} km` 
                };
              }
              return { ...gym, distanceValue: 99999 };
            });
            // Sort by distance
            return mapped.sort((a, b) => a.distanceValue - b.distanceValue);
          });
        },
        () => {
          setLocationGranted(true);
        }
      );
    } else {
      setLocationGranted(true);
    }
  };

  const toggleFav = (id) => setFavorites(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const addToCart = (product) => {
    setCart(p => {
      const existing = p.find(x => x.id === product.id);
      if (existing) return p.map(x => x.id === product.id ? { ...x, qty: x.qty + 1 } : x);
      return [...p, { ...product, qty: 1 }];
    });
  };

  // Route map: page id -> URL path
  const routeMap = {
    home: '',
    marketplace: 'gyms',
    gymDetail: 'gym',
    shop: 'shop',
    productDetail: 'product',
    contact: 'contact',
    pricing: 'pricing',
    cart: 'cart',
    verify: 'verify',
  };

  const navigate = (pg, data) => {
    if (pg === 'gymDetail') {
      setSelectedGym(data);
      sessionStorage.setItem('haiil_selected_gym', JSON.stringify(data));
    } else if (pg === 'productDetail') {
      setSelectedProduct(data);
      sessionStorage.setItem('haiil_selected_product', JSON.stringify(data));
    } else {
      setSelectedGym(null);
      setSelectedProduct(null);
    }
    const urlPath = routeMap[pg] || pg;
    setPage(pg);
    setMenuOpen(false);
    window.history.pushState({}, '', `${BASE}/${urlPath}`);
    window.scrollTo(0, 0);
  };

  const navItems = [
    { id: 'home', label: 'Home Page' },
    { id: 'marketplace', label: 'Market Place' },
    { id: 'haiil', label: 'Haiil', isExternal: true, url: 'https://haiil.vercel.app/' },
    { id: 'contact', label: 'Contact Us' },
    { id: 'pricing', label: 'Price Plans' },
  ];

  const renderPage = () => {
    switch (page) {
      case 'home': return <HomePage navigate={navigate} gyms={dynamicGyms} products={marketProducts} favorites={favorites} toggleFav={toggleFav} addToCart={addToCart} Icons={Icons} />;
      case 'marketplace': return <MarketPlace navigate={navigate} gyms={dynamicGyms} favorites={favorites} toggleFav={toggleFav} Icons={Icons} />;
      case 'gymDetail': return <GymDetail gym={selectedGym} navigate={navigate} Icons={Icons} />;
      case 'shop': return <ShopPage navigate={navigate} products={marketProducts} favorites={favorites} toggleFav={toggleFav} addToCart={addToCart} Icons={Icons} />;
      case 'productDetail': return <ProductDetail product={selectedProduct} navigate={navigate} addToCart={addToCart} Icons={Icons} />;
      case 'contact': return <ContactPage Icons={Icons} />;
      case 'pricing': return <PricingPage plans={pricingPlans} Icons={Icons} />;
      case 'cart': return <CartPage cart={cart} setCart={setCart} navigate={navigate} Icons={Icons} />;
      case 'verify': return <PaymentVerify navigate={navigate} />;
      default: return <HomePage navigate={navigate} gyms={dynamicGyms} products={marketProducts} favorites={favorites} toggleFav={toggleFav} addToCart={addToCart} Icons={Icons} />;
    }
  };

  return (
    <div className="app">
      {/* ---- LOCATION POPUP ---- */}
      {locationGranted === null && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(10px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div className="fade-up" style={{ background: 'var(--white)', padding: '40px 32px', borderRadius: 'var(--radius)', maxWidth: 400, textAlign: 'center', border: '1px solid var(--gray-100)', boxShadow: 'var(--shadow-lg)' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(124, 58, 237, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', color: 'var(--purple)' }}>
              <Icons.MapPin width={32} height={32} />
            </div>
            <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 12, letterSpacing: '-0.5px' }}>Find Nearby Gyms</h2>
            <p style={{ fontSize: 15, color: 'var(--gray-600)', marginBottom: 28, lineHeight: 1.6 }}>
              Allow location access so we can show you the best premium gyms and facilities right in your neighborhood.
            </p>
            <button className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center', marginBottom: 12 }} onClick={handleLocationSubmit}>
              Allow Location Access
            </button>
            <button className="btn" style={{ width: '100%', justifyContent: 'center', color: 'var(--gray-400)', fontWeight: 600 }} onClick={handleLocationSubmit}>
              Maybe Later
            </button>
          </div>
        </div>
      )}

      {/* ---- TOP NAVBAR ---- */}
      <nav className="navbar">
        <div className="nav-brand" onClick={() => navigate('home')} style={{ cursor: 'pointer' }}>
          <HaiilLogo /> Haiil
        </div>

        <div className="nav-links">
          {navItems.map(n => {
            if (n.isExternal) {
              return (
                <a key={n.id} href={n.url} target="_blank" rel="noopener noreferrer" className="nav-link" style={{ textDecoration: 'none' }}>
                  {n.label}
                </a>
              );
            }
            return (
              <button key={n.id} className={`nav-link ${page === n.id ? 'active' : ''}`} onClick={() => navigate(n.id)}>
                {n.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <a href="https://haiil-gym-os.vercel.app/" style={{ textDecoration: 'none', color: 'var(--purple)', fontWeight: 600, fontSize: 14, display: 'none', '@media(minWidth: 768px)': { display: 'block' } }} className="desktop-only-link">Gym OS</a>
          <a href="https://haiil.vercel.app/" style={{ textDecoration: 'none', color: 'var(--gray-500)', fontWeight: 600, fontSize: 14, display: 'none', '@media(minWidth: 768px)': { display: 'block' } }} className="desktop-only-link">Website</a>
          <div style={{ width: 1, height: 24, background: 'var(--gray-200)' }} className="desktop-only-link"></div>
          <button className="cart-badge" onClick={() => navigate('cart')} style={{ background: 'none', border: 'none', padding: 8, cursor: 'pointer' }}>
            <Icons.ShoppingCart width={22} height={22} />
            {cart.length > 0 && <span className="cart-count">{cart.reduce((s, c) => s + c.qty, 0)}</span>}
          </button>
          <button className="nav-hamburger" onClick={() => setMenuOpen(true)}>
            <Icons.Menu width={20} height={20} />
          </button>
        </div>
      </nav>

      {/* ---- MOBILE MENU ---- */}
      <div className={`mobile-overlay ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)} />
      <div className={`mobile-menu ${menuOpen ? 'open' : ''}`}>
        <div className="mobile-menu-header">
          <div className="nav-brand"><HaiilLogo /> Haiil</div>
          <button className="mobile-close" onClick={() => setMenuOpen(false)}><Icons.X width={18} height={18} /></button>
        </div>
        {navItems.map(n => (
          <button key={n.id} className={`mobile-nav-link ${page === n.id ? 'active' : ''}`} onClick={() => navigate(n.id)}>
            {n.label}
          </button>
        ))}
        <div style={{ margin: '24px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
           <a href="https://haiil-gym-os.vercel.app/" className="btn btn-primary" style={{ textDecoration: 'none', justifyContent: 'center' }}>Login to Gym OS</a>
           <a href="https://haiil.vercel.app/" className="btn btn-outline" style={{ textDecoration: 'none', justifyContent: 'center', background: 'transparent' }}>Back to Website</a>
        </div>
      </div>

      {/* ---- PAGE CONTENT ---- */}
      {renderPage()}

      {/* ---- BOTTOM NAV (Mobile) ---- */}
      <div className="bottom-nav">
        <div className="bottom-pill">
          {[
            { id: 'home', icon: Icons.Home },
            { id: 'marketplace', icon: Icons.Search },
            { id: 'shop', icon: Icons.Shop },
            { id: 'pricing', icon: Icons.User },
          ].map(n => (
            <button key={n.id} className={`bottom-item ${page === n.id ? 'active' : ''}`} onClick={() => navigate(n.id)}>
              <n.icon width={22} height={22} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
