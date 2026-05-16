import React, { useState, useRef, useEffect } from 'react';
import {
  Bell, Search, MessageCircle, X, Plus, Home, ShoppingCart, Utensils,
  ChevronRight, User, Package, AlertCircle, Cpu, Dumbbell, Check,
  Upload, Phone, Mail, MapPin, Building2, Star, Image
} from 'lucide-react';
import Modal from './Modal';
import { useGlobalState } from '../context/GlobalState';

const SEARCH_DATA = [
  { type: 'user',      label: 'Tahir Adem',             sub: 'Member · Iron Wolf Fitness',      color: '#6D28D9', page: 'Users App' },
  { type: 'user',      label: 'Meron Tsegaye',           sub: 'Member · FitZone Addis',          color: '#6D28D9', page: 'Users App' },
  { type: 'user',      label: 'Yonas Bekele',            sub: 'Member · Alpha Gym',              color: '#6D28D9', page: 'Users App' },
  { type: 'gym',       label: 'Iron Wolf Fitness',       sub: 'Gym House · Bole · Active',       color: '#10B981', page: 'Gym OS' },
  { type: 'gym',       label: 'FitZone Addis',           sub: 'Gym House · Kazanchis · Active',  color: '#10B981', page: 'Gym OS' },
  { type: 'gym',       label: 'Alpha Gym',               sub: 'Gym House · CMC · Pending',       color: '#10B981', page: 'Gym OS' },
  { type: 'restaurant',label: 'NutriKitchen',            sub: 'Restaurant · Bole · Active',      color: '#F59E0B', page: 'Operations' },
  { type: 'restaurant',label: 'GreenBowl',               sub: 'Restaurant · Sarbet · Active',    color: '#F59E0B', page: 'Operations' },
  { type: 'product',   label: 'Whey Protein 2kg',        sub: 'Product · Marketplace · In Stock',color: '#EF4444', page: 'Marketplace' },
  { type: 'product',   label: 'Resistance Bands Set',    sub: 'Product · Marketplace · Low Stock',color:'#EF4444', page: 'Marketplace' },
  { type: 'food',      label: 'Grilled Chicken Salad',   sub: 'Food · NutriKitchen · 420 kcal',  color: '#F59E0B', page: 'Operations' },
  { type: 'exercise',  label: 'Barbell Bench Press',     sub: 'Exercise · Chest · Intermediate', color: '#6D28D9', page: 'Content Hub' },
  { type: 'exercise',  label: 'Pull-Ups',                sub: 'Exercise · Back · Advanced',      color: '#6D28D9', page: 'Content Hub' },
  { type: 'exercise',  label: 'Deadlift',                sub: 'Exercise · Full Body · Advanced', color: '#6D28D9', page: 'Content Hub' },
  { type: 'hardware',  label: 'Smart Door HW-001',       sub: 'Hardware · Iron Wolf Fitness · Online', color: '#10B981', page: 'Hardware' },
  { type: 'alert',     label: 'ERR-501: API Timeout',    sub: 'Error · 3 gyms affected · Active',color: '#EF4444', page: 'Dashboard' },
];

const TYPE_LABELS = {
  user:'Users', gym:'Gyms', restaurant:'Restaurants', food:'Foods',
  product:'Products', exercise:'Exercises', hardware:'Hardware', alert:'Alerts',
};

const ICON_MAP = { user: User, gym: Home, restaurant: Utensils, food: Utensils, product: Package, exercise: Dumbbell, hardware: Cpu, alert: AlertCircle };

// ── Quick-Add Forms ──────────────────────────────────────────────────────────
const AddGymForm = ({ onClose }) => {
  const { setGyms } = useGlobalState();
  const [form, setForm] = useState({ name:'', location:'', plan:'Premium', ownerName:'', ownerEmail:'', ownerPhone:'', capacity:'', modules:['Members','Payments','Attendance'] });
  const allModules = ['Members','Payments','Attendance','Equipment','Marketing','Analytics','Hub','Store','BillPay'];
  const toggleModule = (m) => setForm(f => ({ ...f, modules: f.modules.includes(m) ? f.modules.filter(x=>x!==m) : [...f.modules, m] }));
  const save = () => {
    setGyms(prev => [...prev, { id: `GYM-${Date.now()}`, name: form.name, location: form.location, users: 0, status: 'pending', revenue: 0 }]);
    onClose();
  };
  return (
    <>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
        <div className="form-group"><label>Gym Name *</label><input placeholder="e.g. PowerHouse Addis" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} /></div>
        <div className="form-group"><label>Location *</label><input placeholder="e.g. Bole, Addis Ababa" value={form.location} onChange={e=>setForm({...form,location:e.target.value})} /></div>
        <div className="form-group"><label>Plan</label>
          <select value={form.plan} onChange={e=>setForm({...form,plan:e.target.value})}>
            <option>Basic</option><option>Premium</option><option>Enterprise</option>
          </select>
        </div>
        <div className="form-group"><label>Max Capacity</label><input type="number" placeholder="e.g. 200" value={form.capacity} onChange={e=>setForm({...form,capacity:e.target.value})} /></div>
      </div>
      <p style={{ fontSize:12, fontWeight:700, color:'var(--text-secondary)', textTransform:'uppercase', letterSpacing:0.5, marginTop:16, marginBottom:8 }}>Owner Contact</p>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
        <div className="form-group"><label>Owner Name</label><input placeholder="e.g. Dawit Mengistu" value={form.ownerName} onChange={e=>setForm({...form,ownerName:e.target.value})} /></div>
        <div className="form-group"><label>Owner Email</label><input type="email" placeholder="owner@gym.com" value={form.ownerEmail} onChange={e=>setForm({...form,ownerEmail:e.target.value})} /></div>
        <div className="form-group" style={{ gridColumn:'span 2' }}><label>Phone</label><input type="tel" placeholder="+251 9XX XXX XXXX" value={form.ownerPhone} onChange={e=>setForm({...form,ownerPhone:e.target.value})} /></div>
      </div>
      <p style={{ fontSize:12, fontWeight:700, color:'var(--text-secondary)', textTransform:'uppercase', letterSpacing:0.5, marginTop:16, marginBottom:8 }}>Enabled Modules</p>
      <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:16 }}>
        {allModules.map(m => (
          <button key={m} onClick={()=>toggleModule(m)} style={{ padding:'5px 12px', borderRadius:20, border:'1px solid var(--border-color)', background: form.modules.includes(m)?'var(--primary-color)':'var(--bg-hover)', color: form.modules.includes(m)?'white':'var(--text-secondary)', fontSize:12, fontWeight:600, cursor:'pointer' }}>{m}</button>
        ))}
      </div>
      <div className="modal-actions">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={save} disabled={!form.name || !form.location}>Onboard Gym House</button>
      </div>
    </>
  );
};

const AddUserForm = ({ onClose }) => {
  const { setUsers } = useGlobalState();
  const [form, setForm] = useState({ name:'', email:'', phone:'', gym:'None' });
  const [step, setStep] = useState(1); // 1=details, 2=verify
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const sendCode = () => { setSent(true); setStep(2); };
  const save = () => {
    setUsers(prev => [...prev, { id:`H-${Date.now()}`, name:form.name, email:form.email, phone:form.phone, appVer:'v2.1.0', gym:form.gym, status:'Active', timeSpent:'0h 0m' }]);
    onClose();
  };
  if (step === 2) return (
    <>
      <div style={{ textAlign:'center', padding:'16px 0' }}>
        <div style={{ width:56, height:56, borderRadius:'50%', background:'#10B98118', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }}><Phone size={24} color="#10B981" /></div>
        <h3 style={{ fontSize:16, fontWeight:700, marginBottom:4 }}>Verify Phone Number</h3>
        <p style={{ fontSize:13, color:'var(--text-secondary)' }}>A 6-digit code was sent to <b>{form.phone}</b></p>
      </div>
      <div className="form-group"><label>Verification Code</label>
        <input placeholder="Enter 6-digit code" value={code} onChange={e=>setCode(e.target.value)} maxLength={6} style={{ textAlign:'center', fontSize:20, fontWeight:700, letterSpacing:8 }} />
      </div>
      <p style={{ fontSize:12, color:'var(--text-secondary)', textAlign:'center', marginBottom:8 }}>Didn't receive? <button onClick={sendCode} style={{ color:'var(--primary-color)', background:'none', border:'none', fontWeight:700, cursor:'pointer' }}>Resend</button></p>
      <div className="modal-actions">
        <button className="btn-secondary" onClick={()=>setStep(1)}>Back</button>
        <button className="btn-primary" onClick={save} disabled={code.length < 6}>Verify & Add User</button>
      </div>
    </>
  );
  return (
    <>
      <div className="form-group"><label>Full Name *</label><input placeholder="e.g. Sara Bekele" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} /></div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
        <div className="form-group"><label>Email *</label><input type="email" placeholder="sara@haiil.com" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} /></div>
        <div className="form-group"><label>Phone *</label><input type="tel" placeholder="+251 9XX XXX XXXX" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} /></div>
      </div>
      <div className="form-group"><label>Connected Gym</label><input placeholder="Gym name or None" value={form.gym} onChange={e=>setForm({...form,gym:e.target.value})} /></div>
      <div className="modal-actions">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={sendCode} disabled={!form.name || !form.email || !form.phone}>Send Verification</button>
      </div>
    </>
  );
};

const AddProductForm = ({ onClose }) => {
  const { setProducts } = useGlobalState();
  const [form, setForm] = useState({ name:'', price:'', stock:'', description:'', vendor:'', category:'Supplements', sku:'' });
  const [imagePreview, setImagePreview] = useState(null);
  const handleImage = (e) => {
    const file = e.target.files?.[0];
    if (file) { const url = URL.createObjectURL(file); setImagePreview(url); }
  };
  const save = () => {
    setProducts(prev => [...prev, { id:`PRD-${Date.now()}`, name:form.name, stock:Number(form.stock), price:Number(form.price), sales:0, status: Number(form.stock)>0?'In Stock':'Out of Stock' }]);
    onClose();
  };
  return (
    <>
      <div style={{ display:'flex', gap:16, marginBottom:16 }}>
        <label style={{ width:120, height:120, borderRadius:16, border:'2px dashed var(--border-color)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', cursor:'pointer', background:'var(--bg-hover)', flexShrink:0, overflow:'hidden' }}>
          {imagePreview ? <img src={imagePreview} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : <><Image size={24} color="var(--text-secondary)" /><span style={{ fontSize:11, color:'var(--text-secondary)', marginTop:4 }}>Upload Image</span></>}
          <input type="file" accept="image/*" onChange={handleImage} style={{ display:'none' }} />
        </label>
        <div style={{ flex:1 }}>
          <div className="form-group" style={{ marginBottom:8 }}><label>Product Name *</label><input placeholder="e.g. Mass Gainer 5kg" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} /></div>
          <div className="form-group" style={{ marginBottom:0 }}><label>Description</label><input placeholder="Short description..." value={form.description} onChange={e=>setForm({...form,description:e.target.value})} /></div>
        </div>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
        <div className="form-group"><label>Price (ETB) *</label><input type="number" placeholder="e.g. 850" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} /></div>
        <div className="form-group"><label>Initial Stock *</label><input type="number" placeholder="e.g. 100" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})} /></div>
        <div className="form-group"><label>Vendor</label><input placeholder="e.g. NutriSupply" value={form.vendor} onChange={e=>setForm({...form,vendor:e.target.value})} /></div>
        <div className="form-group"><label>SKU</label><input placeholder="e.g. WP-2KG-001" value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})} /></div>
        <div className="form-group" style={{ gridColumn:'span 2' }}><label>Category</label>
          <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>
            <option>Supplements</option><option>Equipment</option><option>Apparel</option><option>Accessories</option><option>Food</option>
          </select>
        </div>
      </div>
      <div className="modal-actions">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={save} disabled={!form.name || !form.price}>Add Product</button>
      </div>
    </>
  );
};

const AddRestaurantForm = ({ onClose }) => {
  const [form, setForm] = useState({ name:'', location:'', cuisine:'', phone:'', email:'', commission:'15' });
  return (
    <>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
        <div className="form-group"><label>Restaurant Name *</label><input placeholder="e.g. ProteinPalace" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} /></div>
        <div className="form-group"><label>Cuisine Type</label><input placeholder="e.g. Healthy, Ethiopian" value={form.cuisine} onChange={e=>setForm({...form,cuisine:e.target.value})} /></div>
        <div className="form-group" style={{ gridColumn:'span 2' }}><label>Location *</label><input placeholder="e.g. Megenagna, Addis Ababa" value={form.location} onChange={e=>setForm({...form,location:e.target.value})} /></div>
        <div className="form-group"><label>Phone</label><input type="tel" placeholder="+251 9XX XXX XXXX" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} /></div>
        <div className="form-group"><label>Email</label><input type="email" placeholder="contact@restaurant.com" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} /></div>
        <div className="form-group" style={{ gridColumn:'span 2' }}><label>Commission Rate (%)</label><input type="number" placeholder="15" value={form.commission} onChange={e=>setForm({...form,commission:e.target.value})} /></div>
      </div>
      <div className="modal-actions">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={onClose} disabled={!form.name || !form.location}>Add Restaurant</button>
      </div>
    </>
  );
};

const QUICK_ADD = [
  { key:'gym',        label:'New Gym House',  icon:Home,       color:'#10B981' },
  { key:'user',       label:'New User',       icon:User,       color:'#6D28D9' },
  { key:'product',    label:'New Product',    icon:Package,    color:'#EF4444' },
  { key:'restaurant', label:'New Restaurant', icon:Utensils,   color:'#F59E0B' },
];

// ── Header ────────────────────────────────────────────────────────────────────
const Header = ({ activePage, setActivePage, prevPage, setPrevPage }) => {
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery]           = useState('');
  const [activeCategory, setActiveCategory] = useState(null);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [addModal, setAddModal]     = useState(null);
  const inputRef = useRef(null);

  const unreadNotifs = 4;

  // Search filtering — supports both text search and category filtering
  const filtered = (() => {
    let results = SEARCH_DATA;
    if (activeCategory) results = results.filter(d => d.type === activeCategory);
    if (query.length > 1) results = results.filter(d => d.label.toLowerCase().includes(query.toLowerCase()) || d.sub.toLowerCase().includes(query.toLowerCase()));
    else if (!activeCategory) results = [];
    return results;
  })();
  const grouped = filtered.reduce((acc, item) => { if (!acc[item.type]) acc[item.type]=[]; acc[item.type].push(item); return acc; }, {});

  useEffect(() => { if (showSearch && inputRef.current) inputRef.current.focus(); }, [showSearch]);

  const goPage = (page) => { setPrevPage(activePage); setActivePage(page); };

  const handleCategoryClick = (type) => {
    if (activeCategory === type) { setActiveCategory(null); setQuery(''); }
    else { setActiveCategory(type); setQuery(''); }
  };

  const handleResultClick = (item) => {
    setShowSearch(false);
    setQuery('');
    setActiveCategory(null);
    if (item.page) goPage(item.page);
  };

  const MODAL_TITLES = { gym:'Onboard New Gym House', user:'Register New User', product:'Add New Product', restaurant:'Add New Restaurant' };
  const MODAL_FORMS  = { gym:<AddGymForm onClose={()=>setAddModal(null)}/>, user:<AddUserForm onClose={()=>setAddModal(null)}/>, product:<AddProductForm onClose={()=>setAddModal(null)}/>, restaurant:<AddRestaurantForm onClose={()=>setAddModal(null)}/> };

  return (
    <>
      {/* Search Overlay */}
      {showSearch && (
        <div style={{ position:'fixed', inset:0, zIndex:999, background:'rgba(0,0,0,0.4)', backdropFilter:'blur(6px)', display:'flex', alignItems:'flex-start', justifyContent:'center', paddingTop:80 }}
          onClick={() => { setShowSearch(false); setQuery(''); setActiveCategory(null); }}>
          <div style={{ width:'100%', maxWidth:640, background:'var(--bg-card)', borderRadius:20, boxShadow:'0 24px 60px rgba(0,0,0,0.2)', overflow:'hidden', border:'1px solid var(--border-color)' }}
            onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', alignItems:'center', gap:12, padding:'16px 20px', borderBottom:'1px solid var(--border-color)' }}>
              <Search size={18} color="var(--primary-color)" />
              <input ref={inputRef} value={query} onChange={e=>{ setQuery(e.target.value); if(e.target.value.length > 0) setActiveCategory(null); }}
                placeholder="Search users, gyms, products, exercises, food..."
                style={{ flex:1, background:'none', border:'none', outline:'none', fontSize:15, color:'var(--text-primary)', fontFamily:'inherit' }} />
              {(query || activeCategory) && <button onClick={() => { setQuery(''); setActiveCategory(null); }} style={{ background:'var(--bg-hover)', border:'none', padding:'4px 10px', borderRadius:8, cursor:'pointer', fontSize:11, fontWeight:600, color:'var(--text-secondary)' }}>Clear</button>}
              <button onClick={() => { setShowSearch(false); setQuery(''); setActiveCategory(null); }} style={{ background:'var(--bg-hover)', border:'none', width:28, height:28, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', color:'var(--text-secondary)' }}>
                <X size={14} />
              </button>
            </div>
            <div style={{ maxHeight:420, overflowY:'auto', padding: (query.length > 1 || activeCategory)?'8px 0':'20px' }}>
              {/* Category Quick Search Pills */}
              {query.length <= 1 && (
                <div>
                  <p style={{ fontSize:12, fontWeight:700, color:'var(--text-secondary)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:12 }}>Quick Search by Category</p>
                  <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                    {Object.entries(TYPE_LABELS).map(([t, label]) => {
                      const Icon = ICON_MAP[t] || User;
                      const isActive = activeCategory === t;
                      return (
                        <button key={t} onClick={()=>handleCategoryClick(t)} style={{ padding:'6px 14px', borderRadius:20, border: isActive?'1px solid var(--primary-color)':'1px solid var(--border-color)', background: isActive?'var(--primary-color)':'var(--bg-hover)', color: isActive?'white':'var(--text-secondary)', fontSize:12, fontWeight:600, cursor:'pointer', display:'flex', alignItems:'center', gap:5, transition:'all 0.2s' }}>
                          <Icon size={12} />{label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {(query.length > 1 || activeCategory) && filtered.length === 0 && <p style={{ textAlign:'center', color:'var(--text-secondary)', padding:'32px 0', fontSize:14 }}>No results found</p>}
              {Object.entries(grouped).map(([type, items]) => (
                <div key={type} style={{ marginBottom:8 }}>
                  <p style={{ fontSize:11, fontWeight:700, color:'var(--text-secondary)', textTransform:'uppercase', letterSpacing:0.5, padding:'8px 20px 4px' }}>{TYPE_LABELS[type]} <span style={{ color:'var(--primary-color)' }}>({items.length})</span></p>
                  {items.map((item, i) => {
                    const Icon = ICON_MAP[item.type] || User;
                    return (
                      <div key={i} onClick={()=>handleResultClick(item)} style={{ display:'flex', alignItems:'center', gap:14, padding:'10px 20px', cursor:'pointer', borderRadius:8, margin:'0 8px', transition:'background 0.15s' }}
                        onMouseEnter={e=>e.currentTarget.style.background='var(--bg-hover)'}
                        onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                        <div style={{ width:36, height:36, borderRadius:10, background:`${item.color}18`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                          <Icon size={16} color={item.color} />
                        </div>
                        <div style={{ flex:1 }}>
                          <div style={{ fontSize:14, fontWeight:600, color:'var(--text-primary)' }}>{item.label}</div>
                          <div style={{ fontSize:12, color:'var(--text-secondary)' }}>{item.sub}</div>
                        </div>
                        <span style={{ fontSize:10, fontWeight:600, padding:'3px 8px', borderRadius:6, background:'var(--bg-hover)', color:'var(--text-secondary)' }}>{item.page}</span>
                        <ChevronRight size={14} color="var(--text-secondary)" />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Modal */}
      <Modal isOpen={!!addModal} onClose={() => setAddModal(null)} title={addModal ? MODAL_TITLES[addModal] : ''}>
        {addModal && MODAL_FORMS[addModal]}
      </Modal>

      <div className="header">
        <div className="header-left">
          <h1>Welcome back, Super Admin!</h1>
          <p>You have 5 new gym activation requests.</p>
        </div>

        <div className="header-right">
          {/* Bell */}
          <button className="icon-btn" style={{ position:'relative' }} onClick={() => goPage('Notifications')}>
            <Bell size={18} />
            {unreadNotifs > 0 && <span style={{ position:'absolute', top:6, right:6, width:8, height:8, borderRadius:'50%', background:'#EF4444', border:'2px solid var(--bg-card)' }} />}
          </button>

          {/* Search */}
          <button className="icon-btn" onClick={() => setShowSearch(true)}>
            <Search size={18} />
          </button>

          {/* Message */}
          <button className="icon-btn" onClick={() => goPage('Messaging')}>
            <MessageCircle size={18} />
          </button>

          {/* Quick Add */}
          <div style={{ position:'relative' }}>
            <button className="btn-primary" style={{ display:'flex', alignItems:'center', gap:8 }} onClick={() => setShowQuickAdd(v => !v)}>
              <Plus size={16} /> Quick Add
            </button>
            {showQuickAdd && (
              <>
                <div style={{ position:'fixed', inset:0, zIndex:99 }} onClick={() => setShowQuickAdd(false)} />
                <div style={{ position:'absolute', right:0, top:'110%', background:'var(--bg-card)', border:'1px solid var(--border-color)', borderRadius:16, boxShadow:'0 12px 32px rgba(0,0,0,0.12)', padding:8, minWidth:210, zIndex:100 }}>
                  {QUICK_ADD.map(opt => {
                    const Icon = opt.icon;
                    return (
                      <button key={opt.key} onClick={() => { setAddModal(opt.key); setShowQuickAdd(false); }}
                        style={{ display:'flex', alignItems:'center', gap:12, width:'100%', padding:'10px 14px', borderRadius:10, border:'none', background:'transparent', cursor:'pointer', fontSize:13, fontWeight:600, color:'var(--text-primary)', transition:'background 0.15s', textAlign:'left' }}
                        onMouseEnter={e=>e.currentTarget.style.background='var(--bg-hover)'}
                        onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                        <div style={{ width:28, height:28, borderRadius:8, background:`${opt.color}18`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                          <Icon size={14} color={opt.color} />
                        </div>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default Header;
