import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { 
  LayoutDashboard, Users, UserCheck, Dumbbell, Store, 
  CreditCard, Megaphone, Settings, Plus, ChevronDown, Unlock, Lock, Search, QrCode, X
} from 'lucide-react';
import { useGym } from '../context/GymContext';
import './Layout.css';

// Helper to get initials from gym name
const getInitials = (name) => name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

const navItems = [
  { path: '/', label: 'Overview', icon: LayoutDashboard },
  { path: '/members', label: 'Members', icon: Users },
  { path: '/attendance', label: 'Attendance', icon: UserCheck },
  { path: '/programs', label: 'Programs', icon: Store },
  { path: '/billing', label: 'Billing', icon: CreditCard },
  { path: '/equipment', label: 'Equipment', icon: Dumbbell },
  { path: '/marketing', label: 'Marketing', icon: Megaphone },
  { path: '/haiilhub', label: 'Haiil Hub', icon: Store },
];

const Layout = () => {
  const { searchIndex, doorState, setDoorState, doorCountdown, setDoorCountdown, addLiveLog, gymProfile, fetchRealMembers, adminId, subscriptionPlans } = useGym();
  const [showOmniMenu, setShowOmniMenu] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [showDoorMenu, setShowDoorMenu] = useState(false);
  
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    let timer;
    if (doorState === 'temp_open' && doorCountdown > 0) {
      timer = setTimeout(() => setDoorCountdown(prev => prev - 1), 1000);
    } else if (doorState === 'temp_open' && doorCountdown === 0) {
      setDoorState('locked');
    }
    return () => clearTimeout(timer);
  }, [doorState, doorCountdown]);

  const handleTempOpen = () => {
    setDoorState('temp_open');
    setDoorCountdown(5);
    setShowDoorMenu(false);
    addLiveLog({ time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), member: 'Staff', method: 'Manual Override (5s)', status: 'Success' });
    toast.success('Smart door unlocked for 5 seconds');
  };

  const handleHoldOpen = () => {
    setDoorState('held_open');
    setDoorCountdown(0);
    setShowDoorMenu(false);
    addLiveLog({ time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), member: 'Staff', method: 'Door Held Open', status: 'Success' });
    toast.success('Smart door held open');
  };

  const handleLock = () => {
    setDoorState('locked');
    setDoorCountdown(0);
    setShowDoorMenu(false);
    toast.success('Smart door locked');
  };

  const isDoorOpen = doorState !== 'locked';

  const filteredResults = searchIndex.filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    item.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSearchResultClick = (item) => {
    setSearchQuery('');
    setShowResults(false);
    navigate(item.path, { state: { highlightId: item.id } });
  };

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="logo-placeholder" style={{ background: 'transparent' }}>
            <svg width="32" height="32" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="navLogoGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#6D28D9" />
                  <stop offset="100%" stopColor="#A78BFA" />
                </linearGradient>
              </defs>
              <rect width="40" height="40" rx="10" fill="url(#navLogoGrad)" />
              <path d="M12 12v16M12 20h8M28 12v16M20 28h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h2>Haiil OS</h2>
        </div>

        <nav className="sidebar-nav">
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px', paddingLeft: '16px' }}>Main Menu</div>
          {navItems.slice(0, 4).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink 
                key={item.path} 
                to={item.path} 
                className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} strokeWidth={2.5} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
          
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginTop: '16px', marginBottom: '8px', paddingLeft: '16px' }}>Manage</div>
          {navItems.slice(4).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink 
                key={item.path} 
                to={item.path} 
                className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} strokeWidth={2.5} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <a href="https://haiil.pro.et/shop" className="nav-link" style={{ color: 'var(--primary-color)' }}>
            <Store size={18} strokeWidth={2.5} />
            <span>Marketplace</span>
          </a>
          <a href="https://haiil.pro.et/" className="nav-link" style={{ color: 'var(--text-secondary)' }}>
            <LayoutDashboard size={18} strokeWidth={2.5} />
            <span>Main Website</span>
          </a>
          <NavLink to="/settings" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
            <Settings size={18} strokeWidth={2.5} />
            <span>Settings</span>
          </NavLink>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-wrapper">
        <header className="top-header">
          <div className="header-left">
            <div className="search-bar" style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input 
                type="text" 
                className="input-field" 
                placeholder="Search members, equipment..." 
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowResults(e.target.value.length > 0);
                }}
                onFocus={() => { if (searchQuery.length > 0) setShowResults(true); }}
                onBlur={() => setTimeout(() => setShowResults(false), 200)}
              />
              {showResults && (
                <div style={{ position: 'absolute', top: '100%', left: 0, width: '100%', background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)', border: '1px solid var(--border-color)', marginTop: '8px', zIndex: 50, padding: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                  {filteredResults.length > 0 ? (
                    filteredResults.map(item => (
                      <div 
                        key={item.id} 
                        style={{ padding: '12px', cursor: 'pointer', borderRadius: 'var(--radius-sm)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                        onMouseDown={(e) => {
                          e.preventDefault(); // Prevent input onBlur from firing immediately
                          handleSearchResultClick(item);
                        }}
                      >
                        <div>
                          <p style={{ fontSize: '14px', fontWeight: 600 }}>{item.name}</p>
                          <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{item.id}</p>
                        </div>
                        <span className="badge badge-primary">{item.type}</span>
                      </div>
                    ))
                  ) : (
                    <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '14px' }}>No results found</div>
                  )}
                </div>
              )}
            </div>
          </div>
          
          <div className="header-right">
            {/* Subscription Reminder */}
            {gymProfile?.haiilPlan?.nextPayment && (
              (() => {
                const diffDays = Math.ceil((new Date(gymProfile.haiilPlan.nextPayment) - new Date()) / (1000 * 60 * 60 * 24));
                const isExpired = diffDays <= 0;
                const isWarning = diffDays > 0 && diffDays <= 5;
                
                return (
                  <div 
                    title="Haiil OS Subscription Status"
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '6px',
                      padding: '8px 12px', 
                      borderRadius: 'var(--radius-xl)', 
                      background: isExpired ? 'rgba(239, 68, 68, 0.1)' : isWarning ? 'rgba(245, 158, 11, 0.1)' : 'var(--bg-card)', 
                      border: `1px solid ${isExpired ? 'rgba(239, 68, 68, 0.3)' : isWarning ? 'rgba(245, 158, 11, 0.3)' : 'var(--border-color)'}`,
                      color: isExpired ? 'var(--danger)' : isWarning ? 'var(--warning)' : 'var(--text-secondary)',
                      fontSize: '12px',
                      fontWeight: 600,
                      boxShadow: 'var(--shadow-sm)',
                      cursor: 'pointer'
                    }}
                    onClick={() => navigate('/settings')}
                  >
                    <CreditCard size={14} />
                    {isExpired ? 'Subscription Expired' : `${diffDays} days left`}
                  </div>
                );
              })()
            )}

            {/* Open Door Button */}
            <div className="omni-wrapper">
              <div style={{ display: 'flex', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', overflow: 'hidden', background: isDoorOpen ? 'var(--success)' : 'var(--bg-card)', color: isDoorOpen ? 'white' : 'var(--text-primary)', transition: 'all 0.3s ease', boxShadow: isDoorOpen ? '0 0 16px rgba(16, 185, 129, 0.4)' : 'var(--shadow-sm)' }}>
                <button 
                  className="btn" 
                  onClick={() => {
                    if (isDoorOpen) handleLock();
                    else handleTempOpen();
                  }}
                  title={isDoorOpen ? "Lock Door" : "Manually Open Smart Door (5s)"}
                  style={{ padding: '10px 16px', background: 'transparent', color: 'inherit', border: 'none', boxShadow: 'none' }}
                >
                  {isDoorOpen ? <Unlock size={16} /> : <Lock size={16} />} 
                  {doorState === 'locked' ? 'Open Door' : doorState === 'temp_open' ? `Unlocked (${doorCountdown}s)` : 'Door Held Open'}
                </button>
                <button 
                  className="btn"
                  onClick={() => setShowDoorMenu(!showDoorMenu)}
                  style={{ padding: '10px', background: 'transparent', color: 'inherit', border: 'none', borderLeft: `1px solid ${isDoorOpen ? 'rgba(255,255,255,0.2)' : 'var(--border-color)'}`, borderRadius: 0, boxShadow: 'none' }}
                >
                  <ChevronDown size={14} />
                </button>
              </div>

              {showDoorMenu && (
                <div className="omni-menu animate-fade-in" style={{ width: '180px', right: 0 }}>
                  <button className="omni-item" onClick={handleTempOpen}><Unlock size={16}/> Open for 5s</button>
                  <button className="omni-item" onClick={handleHoldOpen}><Unlock size={16} color="var(--warning)"/> Keep Door Open</button>
                  <button className="omni-item" onClick={handleLock}><Lock size={16} color="var(--danger)"/> Lock Door Now</button>
                </div>
              )}
            </div>

            {/* Omni Button */}
            <div className="omni-wrapper">
              <button 
                className="btn btn-primary omni-btn" 
                onClick={() => setShowOmniMenu(!showOmniMenu)}
              >
                <Plus size={16} strokeWidth={3} /> New Action <ChevronDown size={14} />
              </button>
              
              {showOmniMenu && (
                <div className="omni-menu animate-fade-in">
                  <button className="omni-item" onClick={() => { setShowAddMember(true); setShowOmniMenu(false); }}><Users size={16}/> Add Member</button>
                  <button className="omni-item" onClick={() => { navigate('/billing', { state: { openManualPayment: true } }); setShowOmniMenu(false); }}><CreditCard size={16}/> Add Manual Payment</button>
                  <button className="omni-item" onClick={() => { navigate('/marketing'); setShowOmniMenu(false); }}><Megaphone size={16}/> Send Campaign</button>
                </div>
              )}
            </div>


            <div className="user-profile">
              <div className="avatar">{getInitials(gymProfile?.name || 'GY')}</div>
              <div className="user-info">
                <p className="user-name">{gymProfile?.name || 'My Gym'}</p>
                <p className="user-role">Gym Manager</p>
              </div>
            </div>
          </div>
        </header>

        <main className="main-content">
          <Outlet />
        </main>
      </div>

      {/* Global Add Member Modal */}
      {showAddMember && (
        <AddMemberModal 
          adminId={adminId}
          subscriptionPlans={subscriptionPlans}
          onClose={() => setShowAddMember(false)} 
          onAddSuccess={fetchRealMembers}
        />
      )}
    </div>
  );
};

const AddMemberModal = ({ adminId, subscriptionPlans, onClose, onAddSuccess }) => {
  const activePlans = subscriptionPlans?.filter(p => p.active) || [];
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    plan: '',
    duration: 1
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (activePlans.length > 0 && !formData.plan) {
      setFormData(prev => ({ ...prev, plan: activePlans[0].id }));
    }
  }, [activePlans, formData.plan]);

  const handleSubmit = async () => {
    if (!formData.name || !formData.phone) {
      toast.error('Name and Phone are required');
      return;
    }

    setLoading(true);
    try {
      const selectedPlan = activePlans.find(p => p.id === formData.plan);
      const planName = selectedPlan ? selectedPlan.name : 'Basic';

      const response = await fetchWithFailover('/members/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gymId: adminId || 'mock-gym-id',
          name: formData.name,
          phone: formData.phone,
          email: formData.email || undefined,
          plan: planName,
          duration: Number(formData.duration)
        })
      });

      if (!response.ok) throw new Error('Failed to add member');
      
      toast.success('Member added successfully! They can now log in to the app.');
      if (onAddSuccess) onAddSuccess();
      onClose();
    } catch (error) {
      console.error(error);
      toast.error('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ width: '640px', padding: '32px' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Quick Add Member</h2>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>Enter manual subscription details below.</p>
          </div>
          <button className="icon-btn" onClick={onClose} style={{ border: 'none', boxShadow: 'none', width: 32, height: 32 }}><X size={16} /></button>
        </div>
        
        <div style={{ display: 'flex', gap: '24px', marginBottom: '20px' }}>
          {/* Left Column: Form Inputs */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Horizontal Row 1: Name & Phone */}
            <div style={{ display: 'flex', gap: '16px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Full Name *</label>
                <input type="text" className="input-field" placeholder="e.g. Abebe Kebede" 
                  value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Phone Number *</label>
                <input type="tel" className="input-field" placeholder="+251 9XX XXX XXX" 
                  value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
              </div>
            </div>

            {/* Horizontal Row 2: Email & Plan Dropdown */}
            <div style={{ display: 'flex', gap: '16px' }}>
              <div className="form-group" style={{ flex: 1.2 }}>
                <label>Email (Optional)</label>
                <input type="email" className="input-field" placeholder="member@mail.com" 
                  value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Membership Plan *</label>
                <select className="input-field" value={formData.plan} onChange={e => setFormData({ ...formData, plan: e.target.value })} disabled={loading}>
                  <option value="">Select plan...</option>
                  {activePlans.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.price.toLocaleString()} {p.currency})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Numeric Duration Input */}
            <div className="form-group">
              <label>Duration (1 - 12 Months) *</label>
              <input 
                type="number" 
                className="input-field" 
                min="1" 
                max="12" 
                value={formData.duration} 
                onChange={e => {
                  let val = parseInt(e.target.value, 10);
                  if (isNaN(val)) val = '';
                  else if (val < 1) val = 1;
                  else if (val > 12) val = 12;
                  setFormData({ ...formData, duration: val });
                }} 
                disabled={loading}
              />
            </div>

            {/* Dynamic Billing Calculator */}
            {(() => {
              const selectedPlan = activePlans.find(p => p.id === formData.plan);
              if (!selectedPlan) return null;
              const months = parseInt(formData.duration, 10) || 1;
              const total = selectedPlan.price * months;
              return (
                <div style={{ background: 'var(--bg-main)', border: '1px solid var(--border-color)', padding: '16px', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <p style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Billing Summary</p>
                    <p style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px', color: 'var(--text-primary)' }}>
                      {selectedPlan.name} Plan &times; {months} Month{months > 1 ? 's' : ''}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {selectedPlan.price.toLocaleString()} {selectedPlan.currency}/mo
                    </p>
                    <p style={{ fontSize: '18px', fontWeight: 800, color: 'var(--primary-light)', marginTop: '2px' }}>
                      {total.toLocaleString()} {selectedPlan.currency}
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Right Column: Visible QR Code Panel */}
          <div style={{ width: '160px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-hover)', padding: '20px', borderRadius: '16px', border: '1px solid var(--border-color)', height: 'fit-content', alignSelf: 'flex-start', marginTop: '4px' }}>
            <QrCode size={96} color="var(--primary-color)" style={{ marginBottom: '12px' }} />
            <p style={{ fontSize: '12px', textAlign: 'center', color: 'var(--text-primary)', fontWeight: 700, margin: '0 0 4px 0' }}>Scan QR Code</p>
            <p style={{ fontSize: '10px', textAlign: 'center', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>To install Haiil App & register instantly</p>
          </div>
        </div>

        <button className="btn btn-primary" style={{ width: '100%', height: '48px', fontSize: '14px', fontWeight: 700, borderRadius: '12px', marginTop: '8px' }} onClick={handleSubmit} disabled={loading}>
          {loading ? 'Adding Member...' : 'Complete & Register Member'}
        </button>
      </div>
    </div>
  );
};

export default Layout;


async function fetchWithFailover(endpoint, options = {}) {
  const servers = ['https://haiil-backend-2.onrender.com', 'https://haiil-backend-2.onrender.com'];
  let activeIndex = parseInt(localStorage.getItem('activeServerIndex') || '0');
  for (let i = 0; i < servers.length; i++) {
    const idx = (activeIndex + i) % servers.length;
    try {
      const res = await fetch(servers[idx] + endpoint, options);
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 404)) {
        localStorage.setItem('activeServerIndex', idx.toString());
        return res;
      }
    } catch (e) { console.warn('Server ' + servers[idx] + ' failed'); }
  }
  throw new Error('All servers failed');
}
