import React, { useState } from 'react';
import HaiilLogo from '../components/HaiilLogo';
import {
  LayoutDashboard, Server, Smartphone, ShoppingBag, Database,
  Cpu, Settings, Users, LogOut, Truck, DollarSign, Utensils, Award, Eye, Receipt
} from 'lucide-react';

const Sidebar = ({ theme, setTheme, activePage, setActivePage, onLogout }) => {
  const navItems = [
    { name: 'Dashboard',    icon: <LayoutDashboard size={20} /> },
    { name: 'Gym OS',       icon: <Server size={20} />,       badge: '5' },
    { name: 'Users App',    icon: <Smartphone size={20} /> },
    { name: 'Marketplace',  icon: <ShoppingBag size={20} /> },
    { name: 'Food Hub',     icon: <Utensils size={20} /> },
    { name: 'Gamification', icon: <Award size={20} /> },
    { name: 'Content Hub',  icon: <Database size={20} />,     badge: '3' },
    { name: 'AI Vision',    icon: <Eye size={20} /> },
    { name: 'Hardware',     icon: <Cpu size={20} /> },
    { name: 'Operations',   icon: <Truck size={20} />,        badge: '12' },
    { name: 'Finance',      icon: <DollarSign size={20} /> },
    { name: 'Invoices',     icon: <Receipt size={20} /> },
    { name: 'Settings',     icon: <Settings size={20} /> },
  ];

  return (
    <div className="sidebar">
      <div className="sidebar-logo" style={{ paddingLeft: 6, marginBottom: 36 }}>
        <HaiilLogo size={36} showWordmark={true} light={false} />
      </div>

      <div className="nav-menu">
        {navItems.map((item) => (
          <div
            key={item.name}
            className={`nav-item ${activePage === item.name ? 'active' : ''}`}
            onClick={() => setActivePage(item.name)}
          >
            <div className="nav-item-content">
              {item.icon}
              <span>{item.name}</span>
            </div>
            {item.badge && <span className="badge">{item.badge}</span>}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <div className="user-profile">
          <img src="https://ui-avatars.com/api/?name=Tahir+Adem&background=6D28D9&color=fff" alt="Profile" />
          <div className="user-info">
            <h4>Tahir Adem</h4>
            <p>Super Admin</p>
          </div>
        </div>

        <div className="theme-toggle" style={{ marginBottom: 12 }}>
          <button className={`theme-btn ${theme === 'light' ? 'active' : ''}`} onClick={() => setTheme('light')}>Light</button>
          <button className={`theme-btn ${theme === 'dark'  ? 'active' : ''}`} onClick={() => setTheme('dark')}>Dark</button>
        </div>

        <button 
          onClick={onLogout}
          style={{
            width: '100%',
            padding: '10px',
            borderRadius: 12,
            background: 'var(--bg-card)',
            color: '#EF4444',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          <LogOut size={16} /> Logout
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
