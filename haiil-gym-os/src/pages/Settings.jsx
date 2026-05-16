import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Save, Building, Key, CreditCard, Wifi, WifiOff, Download, Shield, ExternalLink } from 'lucide-react';
import { useGym } from '../context/GymContext';

const Settings = () => {
  const { gymProfile, updateGymProfile } = useGym();
  const [activeSection, setActiveSection] = useState('profile');
  const [showChapaModal, setShowChapaModal] = useState(false);
  const [chapaLoading, setChapaLoading] = useState(false);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: gymProfile.name,
    phone: gymProfile.phone,
    address: gymProfile.address,
    openingTime: gymProfile.openingTime,
    closingTime: gymProfile.closingTime,
    maxCapacity: gymProfile.maxCapacity,
  });

  const handleSaveProfile = () => {
    updateGymProfile(profileForm);
    toast.success('Profile saved!');
  };

  const handleChapaPayment = () => {
    setChapaLoading(true);
    // Simulate Chapa payment redirect
    setTimeout(() => {
      setChapaLoading(false);
      toast.success('Redirecting to Chapa payment gateway...');
      window.open('https://chapa.co/checkout', '_blank');
      setShowChapaModal(false);
    }, 1500);
  };

  const sections = [
    { id: 'profile', label: 'General Profile', icon: Building, desc: 'Gym name, location, and hours', color: 'var(--primary-light)', bg: 'var(--primary-faint)' },
    { id: 'hardware', label: 'Smart Door Hardware', icon: Key, desc: 'Device status and firmware', color: 'var(--success)', bg: 'rgba(16, 185, 129, 0.1)' },
    { id: 'subscription', label: 'Haiil Subscription', icon: CreditCard, desc: 'Your Haiil OS plan and invoices', color: 'var(--warning)', bg: 'rgba(245, 158, 11, 0.1)' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 800 }}>Gym Settings</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Configure your gym profile, hardware, and Haiil subscription.</p>
      </div>

      <div style={{ display: 'flex', gap: '24px' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {sections.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                className="card glass-panel"
                style={{
                  display: 'flex', alignItems: 'center', gap: '16px', textAlign: 'left', cursor: 'pointer',
                  border: activeSection === s.id ? `1px solid ${s.color}` : '1px solid var(--border-color)',
                }}
                onClick={() => setActiveSection(s.id)}
              >
                <div style={{ padding: '12px', background: s.bg, color: s.color, borderRadius: '12px' }}><Icon size={24} /></div>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700 }}>{s.label}</h3>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{s.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ flex: 2 }}>
          {/* General Profile */}
          {activeSection === 'profile' && (
            <div className="card glass-panel" style={{ height: '100%' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '20px' }}>General Profile</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Gym Name</label>
                  <input type="text" className="input-field" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Contact Phone</label>
                  <input type="text" className="input-field" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Physical Address</label>
                  <input type="text" className="input-field" value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} />
                </div>
              </div>
              <h3 style={{ fontSize: '14px', fontWeight: 600, marginTop: '24px', marginBottom: '16px' }}>Operating Hours</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Opening Time</label>
                  <input type="time" className="input-field" value={profileForm.openingTime} onChange={(e) => setProfileForm({ ...profileForm, openingTime: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Closing Time</label>
                  <input type="time" className="input-field" value={profileForm.closingTime} onChange={(e) => setProfileForm({ ...profileForm, closingTime: e.target.value })} />
                </div>
              </div>
              <div className="form-group" style={{ marginTop: '16px' }}>
                <label>Max Capacity</label>
                <input type="number" className="input-field" value={profileForm.maxCapacity} onChange={(e) => setProfileForm({ ...profileForm, maxCapacity: parseInt(e.target.value, 10) || 0 })} style={{ maxWidth: '200px' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px' }}>
                <button className="btn btn-primary" onClick={handleSaveProfile}><Save size={16} /> Save Changes</button>
              </div>
            </div>
          )}

          {/* Hardware Status */}
          {activeSection === 'hardware' && (
            <div className="card glass-panel" style={{ height: '100%' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>Smart Door Hardware</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px',
                  background: gymProfile.hardware.status === 'Online' ? 'rgba(16, 185, 129, 0.05)' : 'rgba(239, 68, 68, 0.05)',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${gymProfile.hardware.status === 'Online' ? 'var(--success)' : 'var(--danger)'}`,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {gymProfile.hardware.status === 'Online' ? <Wifi size={24} color="var(--success)" /> : <WifiOff size={24} color="var(--danger)" />}
                    <div>
                      <h3 style={{ fontSize: '16px', fontWeight: 700 }}>Connection Status</h3>
                      <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Last ping: {gymProfile.hardware.lastPing}</p>
                    </div>
                  </div>
                  <span className={`badge ${gymProfile.hardware.status === 'Online' ? 'badge-success' : 'badge-warning'}`} style={{ padding: '8px 16px', fontSize: '14px' }}>
                    {gymProfile.hardware.status}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div style={{ padding: '20px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '8px' }}>Serial Number</p>
                    <p style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '15px' }}>{gymProfile.hardware.smartDoorSerial}</p>
                  </div>
                  <div style={{ padding: '20px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '8px' }}>Firmware Version</p>
                    <p style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '15px' }}>{gymProfile.hardware.firmware}</p>
                  </div>
                </div>
                <div style={{ padding: '16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)', marginTop: '8px' }}>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    Hardware is managed by Haiil HQ. For firmware updates, replacements, or troubleshooting, contact Haiil support.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Haiil Subscription */}
          {activeSection === 'subscription' && (
            <div className="card glass-panel" style={{ height: '100%' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>Haiil Subscription</h2>
              
              {/* Current Plan */}
              <div style={{ padding: '24px', background: 'var(--primary-faint)', borderRadius: 'var(--radius-md)', border: '1px solid var(--primary-light)', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Shield size={20} color="var(--primary-light)" />
                    <h3 style={{ fontSize: '16px', fontWeight: 700 }}>Current Plan: {gymProfile.haiilPlan.tier}</h3>
                  </div>
                </div>
                <h2 style={{ fontSize: '32px', fontWeight: 800, color: 'var(--primary-light)', marginBottom: '8px' }}>
                  {gymProfile.haiilPlan.price}
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>Next payment: {gymProfile.haiilPlan.nextPayment}</p>
                <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                  {gymProfile.haiilPlan.features.map((f, i) => (
                    <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                      <span style={{ color: 'var(--success)' }}>✔</span> {f}
                    </li>
                  ))}
                </ul>
                <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => setShowChapaModal(true)}>
                  <CreditCard size={16} /> Manage Subscription — Pay with Chapa
                </button>
              </div>

              {/* Invoice History */}
              <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Invoice History</h3>
              <table className="data-table" style={{ borderSpacing: 0, width: '100%' }}>
                <thead>
                  <tr>
                    <th style={{ padding: '16px 20px' }}>Invoice</th>
                    <th>Date</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {gymProfile.invoices.map((inv) => (
                    <tr key={inv.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '16px 20px', fontFamily: 'monospace' }}>{inv.id}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{inv.date}</td>
                      <td style={{ fontWeight: 600 }}>{inv.amount}</td>
                      <td><span className="badge badge-success">{inv.status}</span></td>
                      <td><button className="icon-btn" style={{ width: 28, height: 28 }}><Download size={14} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Chapa Payment Modal */}
      {showChapaModal && (
        <div className="modal-overlay" onClick={() => !chapaLoading && setShowChapaModal(false)}>
          <div className="modal-content" style={{ width: '440px', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <div style={{ width: 64, height: 64, borderRadius: '16px', background: 'rgba(76, 175, 80, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
              <CreditCard size={32} color="#4CAF50" />
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '8px' }}>Pay with Chapa</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', lineHeight: 1.5 }}>
              You will be redirected to Chapa's secure payment page to complete your Haiil subscription payment.
            </p>

            <div style={{ padding: '16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)', marginBottom: '24px', textAlign: 'left' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Plan</span>
                <span style={{ fontWeight: 700, fontSize: '13px' }}>{gymProfile.haiilPlan.tier}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Amount</span>
                <span style={{ fontWeight: 700, fontSize: '13px' }}>{gymProfile.haiilPlan.price}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Due Date</span>
                <span style={{ fontWeight: 700, fontSize: '13px' }}>{gymProfile.haiilPlan.nextPayment}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowChapaModal(false)} disabled={chapaLoading}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ flex: 1, background: '#4CAF50', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                onClick={handleChapaPayment}
                disabled={chapaLoading}
              >
                {chapaLoading ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                    Processing...
                  </span>
                ) : (
                  <>
                    <ExternalLink size={16} /> Pay with Chapa
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
