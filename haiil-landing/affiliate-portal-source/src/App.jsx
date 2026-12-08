import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Link2, 
  DollarSign, 
  LogOut, 
  ArrowUpRight, 
  TrendingUp, 
  Activity, 
  Image as ImageIcon,
  Menu,
  X,
  CreditCard,
  Video,
  FileText,
  MessageSquare,
  QrCode,
  ShoppingCart,
  Tag,
  Check
} from 'lucide-react';
import axios from 'axios';
import './index.css';

const API_URL = (
  import.meta.env.VITE_API_URL || 'https://haiil-backend-2.onrender.com'
).replace(/\/+$/, '');

// Attach the affiliate JWT to every request targeting the backend API.
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('affiliate_token');
  if (token && (!config.url || config.url.startsWith(API_URL) || config.url.startsWith('/'))) {
    config.headers = config.headers || {};
    if (!config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && !error.config?.url?.includes('/auth/affiliate/')) {
      localStorage.removeItem('affiliate_token');
      localStorage.removeItem('affiliate_user');
      window.dispatchEvent(new Event('haiil-affiliate-unauthorized'));
    }
    return Promise.reject(error);
  }
);

function Login({ setToken, setUser }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_URL}/auth/affiliate/login`, { email, password });
      if (res.data.access_token) {
        setToken(res.data.access_token);
        
        // Fetch detailed affiliate stats
        const affRes = await axios.get(`${API_URL}/affiliates/me/${res.data.user.id}`, {
          headers: { Authorization: `Bearer ${res.data.access_token}` },
        });
        setUser(affRes.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check your credentials.');
    }
    setLoading(false);
  };

  return (
    <div className="app-container" style={{alignItems: 'center', justifyContent: 'center', background: '#F9FAFB'}}>
      <div className="card" style={{maxWidth: '400px', width: '100%', margin: '2rem'}}>
        <div className="logo-container" style={{justifyContent: 'center', marginBottom: '2rem'}}>
          <h1 style={{fontSize: '2rem'}}>HAIIL <span style={{color: 'var(--primary)'}}>Affiliates</span></h1>
        </div>
        <h2 style={{marginBottom: '0.5rem', textAlign: 'center'}}>Sign In</h2>
        <p style={{color: 'var(--text-muted)', marginBottom: '2rem', textAlign: 'center'}}>Access your partner dashboard</p>
        
        {error && <div style={{padding: '1rem', background: 'rgba(239, 68, 68, 0.1)', color: '#EF4444', borderRadius: '0.75rem', marginBottom: '1.5rem'}}>{error}</div>}
        
        <form onSubmit={handleLogin} style={{textAlign: 'left'}}>
          <div style={{marginBottom: '1rem'}}>
            <label style={{display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem'}}>Email Address</label>
            <input type="email" id="login-email" name="email" autoComplete="username" required className="form-input" value={email} onChange={e=>setEmail(e.target.value)} />
          </div>
          <div style={{marginBottom: '2rem'}}>
            <label style={{display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem'}}>Password</label>
            <input type="password" name="password" autoComplete="current-password" required className="form-input" value={password} onChange={e=>setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary" style={{width: '100%', justifyContent: 'center', padding: '0.875rem'}} disabled={loading}>
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>
        <div style={{marginTop: '1.5rem', textAlign: 'center'}}>
          <Link to="/signup" style={{color: 'var(--primary)', fontWeight: 600, textDecoration: 'none'}}>Don't have an account? Sign Up</Link>
        </div>
      </div>
    </div>
  );
}

function Signup({ setToken, setUser }) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignup = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_URL}/auth/affiliate/signup`, {
        firstName, lastName, email, phone, password
      });
      if (res.data.access_token) {
        setToken(res.data.access_token);
        
        const affRes = await axios.get(`${API_URL}/affiliates/me/${res.data.user.id}`, {
          headers: { Authorization: `Bearer ${res.data.access_token}` },
        });
        setUser(affRes.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    }
    setLoading(false);
  };

  return (
    <div className="app-container" style={{alignItems: 'center', justifyContent: 'center', background: '#F9FAFB'}}>
      <div className="card" style={{maxWidth: '450px', width: '100%', margin: '2rem'}}>
        <div className="logo-container" style={{justifyContent: 'center', marginBottom: '1.5rem'}}>
          <h1 style={{fontSize: '2rem'}}>HAIIL <span style={{color: 'var(--primary)'}}>Affiliates</span></h1>
        </div>
        
        <h2 style={{marginBottom: '0.5rem', textAlign: 'center'}}>Create an Account</h2>
        <p style={{color: 'var(--text-muted)', marginBottom: '2rem', textAlign: 'center'}}>Join the partner program and start earning.</p>
        
        {error && <div style={{padding: '1rem', background: 'rgba(239, 68, 68, 0.1)', color: '#EF4444', borderRadius: '0.75rem', marginBottom: '1.5rem'}}>{error}</div>}

        <form onSubmit={handleSignup} style={{textAlign: 'left'}}>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem'}}>
            <div>
              <label style={{display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem'}}>First Name</label>
              <input type="text" name="firstName" autoComplete="given-name" required className="form-input" placeholder="John" value={firstName} onChange={e=>setFirstName(e.target.value)} />
            </div>
            <div>
              <label style={{display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem'}}>Last Name</label>
              <input type="text" name="lastName" autoComplete="family-name" required className="form-input" placeholder="Doe" value={lastName} onChange={e=>setLastName(e.target.value)} />
            </div>
          </div>
          
          <div style={{marginBottom: '1rem'}}>
            <label style={{display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem'}}>Email Address</label>
            <input type="email" name="email" autoComplete="email" required className="form-input" placeholder="john@example.com" value={email} onChange={e=>setEmail(e.target.value)} />
          </div>

          <div style={{marginBottom: '1rem'}}>
            <label style={{display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem'}}>Phone Number</label>
            <input type="tel" name="phone" autoComplete="tel" required className="form-input" placeholder="+251 911 234 567" value={phone} onChange={e=>setPhone(e.target.value)} />
          </div>
          
          <div style={{marginBottom: '2rem'}}>
            <label style={{display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem'}}>Password</label>
            <input type="password" name="password" autoComplete="new-password" required className="form-input" placeholder="••••••••" value={password} onChange={e=>setPassword(e.target.value)} />
          </div>
          
          <button type="submit" className="btn btn-primary" style={{width: '100%', justifyContent: 'center', padding: '0.875rem'}} disabled={loading}>
            {loading ? 'Creating Account...' : 'Sign Up'}
          </button>
        </form>
        
        <div style={{marginTop: '1.5rem', textAlign: 'center'}}>
          <Link to="/login" style={{color: 'var(--primary)', fontWeight: 600, textDecoration: 'none'}}>Already have an account? Sign In</Link>
        </div>
      </div>
    </div>
  );
}

function Sidebar({ logout, isOpen, toggle }) {
  const location = useLocation();
  const navs = [
    { name: 'Dashboard', path: '/', icon: <LayoutDashboard size={20}/> },
    { name: 'Products & Offers', path: '/products', icon: <ShoppingCart size={20}/> },
    { name: 'Marketing Materials', path: '/marketing', icon: <ImageIcon size={20}/> },
    { name: 'Earnings & Payouts', path: '/earnings', icon: <DollarSign size={20}/> },
  ];

  return (
    <div className={`sidebar ${isOpen ? 'open' : ''}`} style={isOpen ? {display: 'flex'} : {}}>
      <div className="logo-container" style={{justifyContent: 'space-between'}}>
        <h1>HAIIL <span style={{color: 'var(--primary)'}}>Affiliates</span></h1>
        <button className="btn btn-outline mobile-only" onClick={toggle} style={{padding: '0.5rem', border: 'none'}}>
          <X size={24} />
        </button>
      </div>
      <div className="nav-links">
        {navs.map(nav => (
          <Link key={nav.name} to={nav.path} className={`nav-link ${location.pathname === nav.path ? 'active' : ''}`} onClick={toggle}>
            {nav.icon} {nav.name}
          </Link>
        ))}
      </div>
      <button className="btn btn-outline" style={{width: '100%', justifyContent: 'center', marginTop: 'auto'}} onClick={logout}>
        <LogOut size={16} /> Sign Out
      </button>
    </div>
  );
}

function Dashboard({ user }) {
  const conversions = user?.conversions || [];
  const prodConv = { gym_os: 0, haiil_ai: 0, smart_door: 0, marketplace: 0 };
  conversions.forEach(c => {
    if (c.type === 'gym_os' || c.type === 'gym_registration') prodConv.gym_os++;
    else if (c.type === 'haiil_ai') prodConv.haiil_ai++;
    else if (c.type === 'smart_door') prodConv.smart_door++;
    else if (c.type === 'marketplace') prodConv.marketplace++;
  });

  const getCommissionAmount = (convId) => {
    const commission = (user?.commissions || []).find(c => c.conversionId === convId);
    return commission ? commission.amount : 0;
  };

  return (
    <div>
      <div className="card-header">
        <div>
          <h2 style={{fontSize: '1.5rem'}}>Overview</h2>
          <p style={{color: 'var(--text-muted)'}}>Here is your HAIIL Affiliate performance.</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-info">
            <p>Total Earnings</p>
            <h3>{user?.totalEarnings?.toLocaleString() || '0'} ETB</h3>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-info">
            <p>Pending Commission</p>
            <h3 style={{color: 'var(--pending)'}}>{user?.pendingBalance?.toLocaleString() || '0'} ETB</h3>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-info">
            <p>Paid Commission</p>
            <h3 style={{color: 'var(--success)'}}>{user?.paidAmount?.toLocaleString() || '0'} ETB</h3>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-info">
            <p>Successful Referrals</p>
            <h3>{user?.totalConversions || 0}</h3>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Your Referral Link</h3>
          <p style={{color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.5rem'}}>Use this link to refer gyms to Gym OS.</p>
        </div>
        
        <div>
          <div style={{display: 'flex', gap: '1rem', flexDirection: 'column', sm: {flexDirection: 'row'}}}>
            <input 
              type="text" 
              className="form-input" 
              readOnly 
              value={`https://haiil.pro.et/gym-os/signup?ref=${user?.referralCode?.toLowerCase() || 'tahir'}`} 
              style={{fontSize: '1rem', fontWeight: 600, background: '#F9FAFB', flex: 1}} 
            />
            <button className="btn btn-primary" onClick={() => navigator.clipboard.writeText(`https://haiil.pro.et/gym-os/signup?ref=${user?.referralCode?.toLowerCase() || 'tahir'}`)}>
              Copy Link
            </button>
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="card">
          <div className="card-header">
            <h3>Conversions</h3>
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', paddingBottom: '0.5rem', borderBottom: '1px solid var(--border)'}}>
              <span style={{fontWeight: 600}}>Gym OS</span>
              <span>{prodConv.gym_os}</span>
            </div>
            <div style={{display: 'flex', justifyContent: 'space-between', paddingBottom: '0.5rem', borderBottom: '1px solid var(--border)'}}>
              <span style={{fontWeight: 600}}>HAIIL AI</span>
              <span>{prodConv.haiil_ai}</span>
            </div>
            <div style={{display: 'flex', justifyContent: 'space-between', paddingBottom: '0.5rem', borderBottom: '1px solid var(--border)'}}>
              <span style={{fontWeight: 600}}>Smart Door</span>
              <span>{prodConv.smart_door}</span>
            </div>
            <div style={{display: 'flex', justifyContent: 'space-between'}}>
              <span style={{fontWeight: 600}}>Marketplace</span>
              <span>{prodConv.marketplace}</span>
            </div>
          </div>
        </div>

        <div className="card" style={{gridColumn: 'span 3'}}>
          <div className="card-header">
            <h3>Recent Referrals</h3>
          </div>
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Product</th>
                  <th>Status</th>
                  <th>Commission</th>
                </tr>
              </thead>
              <tbody>
                {conversions.slice(0, 5).map(conv => (
                  <tr key={conv.id}>
                    <td style={{fontWeight: 600}}>Order #{conv.entityId ? conv.entityId.substring(0, 6).toUpperCase() : 'N/A'}</td>
                    <td><span className="badge gray">{conv.type}</span></td>
                    <td><span className={`badge ${conv.status === 'Paid' ? 'paid' : 'pending'}`}>{conv.status}</span></td>
                    <td style={{fontWeight: 700}}>{getCommissionAmount(conv.id).toLocaleString()} ETB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function SalesKit() {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API_URL}/affiliates/materials`)
      .then(res => {
        setMaterials(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const getIcon = (type) => {
    switch(type) {
      case 'Image': return <ImageIcon/>;
      case 'Video': return <Video/>;
      case 'Document': return <FileText/>;
      case 'Copy': return <MessageSquare/>;
      case 'Tool': return <QrCode/>;
      default: return <ImageIcon/>;
    }
  };

  const visualMaterials = materials.filter(m => m.type === 'Image' || m.type === 'Video');
  const documentMaterials = materials.filter(m => m.type === 'Document' || m.type === 'Tool');
  const copyMaterials = materials.filter(m => m.type === 'Copy');

  const handleDownload = async (url, title) => {
    try {
      if (url.includes('cloudinary.com')) {
        const downloadUrl = url.replace('/upload/', '/upload/fl_attachment/');
        window.location.href = downloadUrl;
        return;
      }
      
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      // create safe filename
      const filename = title.toLowerCase().replace(/[^a-z0-9]/g, '_');
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('Download failed:', err);
      window.open(url, '_blank');
    }
  };

  const renderMaterialGrid = (mats) => (
    <div className="sales-kit-grid" style={{ marginBottom: '2.5rem' }}>
      {mats.map((asset) => (
        <div key={asset.id} className="asset-card">
          <div className="asset-preview" style={{ padding: asset.type === 'Image' ? 0 : 'auto', overflow: 'hidden' }}>
            {asset.type === 'Image' ? (
              <img src={asset.url} alt={asset.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              React.cloneElement(getIcon(asset.type), { size: 48, strokeWidth: 1.5, opacity: 0.5 })
            )}
          </div>
          <div className="asset-info">
            <span className="badge gray" style={{marginBottom: '0.5rem'}}>{asset.type}</span>
            <h4>{asset.title}</h4>
            <p>{asset.description}</p>
            {asset.type === 'Copy' ? (
              <button 
                className="btn btn-outline" 
                style={{width: '100%', justifyContent: 'center', fontSize: '0.75rem', padding: '0.5rem', cursor: 'pointer'}}
                onClick={() => navigator.clipboard.writeText(asset.url)}
              >
                Copy Text
              </button>
            ) : (
              <button 
                className="btn btn-outline" 
                style={{width: '100%', justifyContent: 'center', fontSize: '0.75rem', padding: '0.5rem', cursor: 'pointer'}}
                onClick={() => handleDownload(asset.url, asset.title)}
              >
                Download Asset
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div>
      <div className="card-header" style={{marginBottom: '2rem'}}>
        <div>
          <h2 style={{fontSize: '1.5rem'}}>Marketing Materials</h2>
          <p style={{color: 'var(--text-muted)'}}>Everything you need to sell the HAIIL Ecosystem. Just download and share.</p>
        </div>
      </div>

      {loading ? (
        <p>Loading materials...</p>
      ) : materials.length > 0 ? (
        <div>
          {visualMaterials.length > 0 && (
            <>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>Images & Videos</h3>
              {renderMaterialGrid(visualMaterials)}
            </>
          )}
          {documentMaterials.length > 0 && (
            <>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem', marginTop: '1rem' }}>Documents & Resources</h3>
              {renderMaterialGrid(documentMaterials)}
            </>
          )}
          {copyMaterials.length > 0 && (
            <>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem', marginTop: '1rem' }}>Marketing Copy Snippets</h3>
              {renderMaterialGrid(copyMaterials)}
            </>
          )}
        </div>
      ) : (
        <div className="card" style={{textAlign: 'center', padding: '4rem 2rem', color: 'var(--text-muted)'}}>
          <ImageIcon size={48} opacity={0.2} style={{margin: '0 auto 1rem'}}/>
          <p>No marketing materials available yet.</p>
        </div>
      )}
    </div>
  );
}

function ProductsOffers({ user }) {
  const [products, setProducts] = useState([]);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    Promise.all([
      axios.get(`${API_URL}/market/products`),
      axios.get(`${API_URL}/affiliates/rules`)
    ])
      .then(([prodRes, rulesRes]) => {
        setProducts(prodRes.data);
        setRules(rulesRes.data.filter(r => r.isActive));
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const copyLink = (productId) => {
    const link = `https://haiil.pro.et/marketplace/product/${productId}?ref=${user?.referralCode || 'tahir'}`;
    navigator.clipboard.writeText(link);
    setCopiedId(productId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div>
      <div className="card-header" style={{marginBottom: '2rem'}}>
        <div>
          <h2 style={{fontSize: '1.5rem'}}>Products & Offers</h2>
          <p style={{color: 'var(--text-muted)'}}>Browse active marketplace products and generate your custom referral links.</p>
        </div>
      </div>

      {loading ? (
        <p>Loading products...</p>
      ) : (
        <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem'}}>
          {products.map(product => (
            <div key={product.id} className="card" style={{display: 'flex', flexDirection: 'column', height: '100%'}}>
              {product.imageUrls && product.imageUrls.length > 0 ? (
                <div style={{width: '100%', height: '200px', borderRadius: '0.5rem', overflow: 'hidden', marginBottom: '1rem'}}>
                  <img src={product.imageUrls[0]} alt={product.title} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                </div>
              ) : (
                <div style={{width: '100%', height: '200px', borderRadius: '0.5rem', background: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem'}}>
                  <ImageIcon size={48} opacity={0.2} />
                </div>
              )}
              
              <div style={{flex: 1}}>
                <span className="badge gray" style={{marginBottom: '0.5rem', fontSize: '0.75rem'}}>{product.category}</span>
                <h3 style={{fontSize: '1.125rem', marginBottom: '0.5rem'}}>{product.title}</h3>
                <p style={{fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem'}}>{product.price.toLocaleString()} ETB</p>
                {(() => {
                  const specificRule = rules.find(r => r.targetType === 'marketplace_product' && r.targetId === product.id);
                  const generalRule = rules.find(r => r.targetType === 'marketplace_general');
                  const rule = specificRule || generalRule;
                  if (!rule) return null;
                  const commText = rule.commissionType === 'percentage' ? `${rule.commissionValue}%` : `${rule.commissionValue} ETB`;
                  const estAmount = rule.commissionType === 'percentage' ? (product.price * rule.commissionValue / 100) : rule.commissionValue;
                  return (
                    <div style={{background: 'rgba(52, 199, 89, 0.1)', color: '#34C759', padding: '0.5rem 0.75rem', borderRadius: '8px', fontSize: '0.875rem', fontWeight: 600, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                      <Tag size={16} /> Earn {commText} ({estAmount.toLocaleString()} ETB)
                    </div>
                  );
                })()}
              </div>

              <button 
                onClick={() => copyLink(product.id)}
                className={`btn ${copiedId === product.id ? 'btn-outline' : 'btn-primary'}`} 
                style={{width: '100%', justifyContent: 'center', padding: '0.75rem'}}
              >
                <Link2 size={16} /> 
                {copiedId === product.id ? 'Link Copied!' : 'Copy Affiliate Link'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EarningsPayouts({ user, setUser }) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('946'); // Default CBE
  const [accountName, setAccountName] = useState('');
  const [accountInfo, setAccountInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleWithdraw = async (e) => {
    e.preventDefault();
    if (amount > (user?.pendingBalance || 0)) {
      setMessage('Insufficient pending balance.');
      return;
    }
    setLoading(true);
    try {
      await axios.post(`${API_URL}/affiliates/withdraw/${user.appUserId}`, {
        amount: Number(amount), method, accountInfo: `${accountName} - ${accountInfo}`
      });
      const userRes = await axios.get(`${API_URL}/affiliates/me/${user.appUserId}`);
      setUser(userRes.data);
      setSubmitted(true);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to request payout.');
    }
    setLoading(false);
  };

  return (
    <div>
      <div className="card-header" style={{marginBottom: '2rem'}}>
        <div>
          <h2 style={{fontSize: '1.5rem'}}>Earnings & Payouts</h2>
          <p style={{color: 'var(--text-muted)'}}>Manage your earnings and request payouts to your Bank or Chapa account.</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-info">
            <p>Available for Payout</p>
            <h3 style={{color: 'var(--success)'}}>{(user?.pendingBalance || 0).toLocaleString()} ETB</h3>
          </div>
        </div>
      </div>

      <div className="card" style={{maxWidth: '600px'}}>
        <h3 style={{marginBottom: '1.5rem', fontSize: '1.25rem'}}>Request Payout</h3>
        {submitted ? (
          <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
            <div style={{ width: '64px', height: '64px', background: 'rgba(52, 199, 89, 0.1)', color: '#34C759', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
              <Check size={32} />
            </div>
            <h4 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>Payout Requested!</h4>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>Your payout is now being processed. It will be sent to your account shortly.</p>
            <button className="btn btn-primary" onClick={() => { setSubmitted(false); setAmount(''); setAccountInfo(''); setAccountName(''); }}>
              Submit Another Request
            </button>
          </div>
        ) : (
          <form onSubmit={handleWithdraw}>
            {message && <div style={{padding: '1rem', background: 'rgba(255, 59, 48, 0.1)', color: '#FF3B30', borderRadius: '12px', marginBottom: '1rem', fontWeight: 600}}>{message}</div>}
            <div style={{marginBottom: '1rem'}}>
              <label style={{display: 'block', marginBottom: '0.5rem', fontWeight: 600}}>Amount (ETB)</label>
              <input type="number" className="form-input" required max={user?.pendingBalance || 0} min="1" value={amount} onChange={e=>setAmount(e.target.value)} />
            </div>
            <div style={{marginBottom: '1rem'}}>
              <label style={{display: 'block', marginBottom: '0.5rem', fontWeight: 600}}>Payout Method</label>
              <select className="form-input" value={method} onChange={e=>setMethod(e.target.value)}>
                <option value="946">Commercial Bank of Ethiopia (CBE)</option>
                <option value="855">Telebirr</option>
                <option value="656">Awash Bank</option>
                <option value="347">Bank of Abyssinia</option>
                <option value="836">Cooperative Bank of Oromia (COOP)</option>
              </select>
            </div>
            <div style={{marginBottom: '1.5rem'}}>
              <label style={{display: 'block', marginBottom: '0.5rem', fontWeight: 600}}>Account Name (Exact Match)</label>
              <input type="text" className="form-input" required placeholder="e.g. Abebe Kebede" value={accountName} onChange={e=>setAccountName(e.target.value)} />
            </div>
            <div style={{marginBottom: '1.5rem'}}>
              <label style={{display: 'block', marginBottom: '0.5rem', fontWeight: 600}}>Account Number / Phone Number</label>
              <input type="text" className="form-input" required placeholder="e.g. 1000123456789 or 0911223344" value={accountInfo} onChange={e=>setAccountInfo(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading || !user?.pendingBalance}>
              {loading ? 'Processing...' : 'Request Payout'}
            </button>
          </form>
        )}
      </div>
      
    <div className="card">
        <h3 style={{marginBottom: '1.5rem', fontSize: '1.25rem'}}>Payout History</h3>
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {user?.withdrawals?.length > 0 ? user.withdrawals.map(w => {
                const bankNameMap = {
                  '946': 'CBE',
                  '855': 'Telebirr',
                  '656': 'Awash Bank',
                  '347': 'Bank of Abyssinia',
                  '836': 'COOP'
                };
                return (
                  <tr key={w.id}>
                    <td>{new Date(w.requestedAt).toLocaleDateString()}</td>
                    <td style={{fontWeight: 600}}>{bankNameMap[w.method] || w.method}</td>
                    <td style={{fontWeight: 700}}>{w.amount.toLocaleString()} ETB</td>
                    <td><span className={`badge ${w.status === 'Paid' ? 'paid' : w.status === 'Rejected' ? 'pending' : 'gray'}`}>{w.status}</span></td>
                  </tr>
                );
              }) : (
                <tr><td colSpan="4" style={{textAlign: 'center', color: 'var(--text-muted)'}}>No payouts yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function MainApp({ token, setToken, user, setUser }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const logout = () => {
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    if (user?.appUserId) {
      axios.get(`${API_URL}/affiliates/me/${user.appUserId}`)
        .then(res => {
          if (res.data) setUser(res.data);
        })
        .catch(console.error);
    }
  }, []);

  return (
    <div className="app-container">
      <style>{`
        @media (max-width: 767px) {
          .sidebar { display: none; position: fixed; z-index: 50; height: 100vh; width: 100%; top: 0; left: 0; }
          .sidebar.open { display: flex; }
          .mobile-header { display: flex; align-items: center; justify-content: space-between; padding: 1rem 1.5rem; background: var(--bg-card); border-bottom: 1px solid var(--border); }
        }
        @media (min-width: 768px) {
          .mobile-only { display: none !important; }
          .mobile-header { display: none; }
        }
      `}</style>
      
      <div className="mobile-header">
        <h1 style={{fontSize: '1.25rem', fontWeight: 800}}>HAIIL <span style={{color: 'var(--primary)'}}>Affiliates</span></h1>
        <button className="btn btn-outline" style={{padding: '0.5rem', border: 'none'}} onClick={() => setSidebarOpen(true)}>
          <Menu size={24} />
        </button>
      </div>

      <Sidebar logout={logout} isOpen={sidebarOpen} toggle={() => setSidebarOpen(false)} />
      
      <div className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard user={user} />} />
          <Route path="/products" element={<ProductsOffers user={user} />} />
          <Route path="/marketing" element={<SalesKit />} />
          <Route path="/earnings" element={<EarningsPayouts user={user} setUser={setUser} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}


function App() {
  const [token, setTokenState] = useState(() => localStorage.getItem('affiliate_token'));
  const [user, setUserState] = useState(() => {
    const savedUser = localStorage.getItem('affiliate_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const setToken = (newToken) => {
    if (newToken) localStorage.setItem('affiliate_token', newToken);
    else localStorage.removeItem('affiliate_token');
    setTokenState(newToken);
  };

  const setUser = (newUser) => {
    if (newUser) localStorage.setItem('affiliate_user', JSON.stringify(newUser));
    else localStorage.removeItem('affiliate_user');
    setUserState(newUser);
  };

  useEffect(() => {
    const onUnauth = () => {
      setTokenState(null);
      setUserState(null);
    };
    window.addEventListener('haiil-affiliate-unauthorized', onUnauth);
    return () => window.removeEventListener('haiil-affiliate-unauthorized', onUnauth);
  }, []);
  return (
    <HashRouter>
      <Routes>
        {token && user ? (
          <Route path="/*" element={<MainApp token={token} setToken={setToken} user={user} setUser={setUser} />} />
        ) : (
          <>
            <Route path="/login" element={<Login setToken={setToken} setUser={setUser} />} />
            <Route path="/signup" element={<Signup setToken={setToken} setUser={setUser} />} />
            <Route path="*" element={<Navigate to="/signup" replace />} />
          </>
        )}
      </Routes>
    </HashRouter>
  );
}

export default App;
