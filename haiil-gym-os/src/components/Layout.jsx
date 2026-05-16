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
  { path: '/billing', label: 'Billing', icon: CreditCard },
  { path: '/equipment', label: 'Equipment', icon: Dumbbell },
  { path: '/marketing', label: 'Marketing', icon: Megaphone },
  { path: '/haiilhub', label: 'Haiil Hub', icon: Store },
];

const Layout = () => {
  const { searchIndex, doorState, setDoorState, doorCountdown, setDoorCountdown, addLiveLog, gymProfile } = useGym();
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
                  <button className="omni-item" onClick={() => { navigate('/billing'); setShowOmniMenu(false); }}><CreditCard size={16}/> Add Manual Payment</button>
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
        <div className="modal-overlay" onClick={() => setShowAddMember(false)}>
          <div className="modal-content" style={{ width: '500px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Quick Add Member</h2>
              <button className="icon-btn" onClick={() => setShowAddMember(false)} style={{ border: 'none', boxShadow: 'none', width: 32, height: 32 }}><X size={16} /></button>
            </div>
            
            <div style={{ display: 'flex', gap: '24px', marginBottom: '24px' }}>
              <div style={{ flex: 1 }}>
                <div className="form-group">
                  <label>Full Name</label>
                  <input type="text" className="input-field" placeholder="e.g. Abebe Kebede" />
                </div>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input type="tel" className="input-field" placeholder="+251 9XX XXX XXX" />
                </div>
                <div className="form-group">
                  <label>Email (Optional)</label>
                  <input type="email" className="input-field" placeholder="member@mail.com" />
                </div>
              </div>
              <div style={{ width: '140px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-hover)', padding: '16px', borderRadius: 'var(--radius-md)' }}>
                <QrCode size={80} color="var(--primary-color)" style={{ marginBottom: '8px' }} />
                <p style={{ fontSize: '11px', textAlign: 'center', color: 'var(--text-secondary)', fontWeight: 600 }}>Scan to install<br/>Haiil App</p>
              </div>
            </div>

            <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => { toast.success('Verification code sent to Haiil user app!'); setShowAddMember(false); }}>
              Send Verification Code
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Layout;
