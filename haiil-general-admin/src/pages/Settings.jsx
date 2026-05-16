import React from 'react';

const Settings = () => {
  return (
    <div className="card" style={{ flex: 1, padding: '40px' }}>
      <h2 className="page-title" style={{ marginBottom: '30px' }}>Ecosystem Settings</h2>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '600px' }}>
         <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '14px', fontWeight: 600 }}>Master API Key</label>
            <input type="password" value="sk_test_1234567890abcdef" readOnly style={{ padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-canvas)', color: 'var(--text-primary)' }} />
         </div>

         <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '14px', fontWeight: 600 }}>Default Platform Fee (%)</label>
            <input type="number" defaultValue={2.5} style={{ padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-canvas)', color: 'var(--text-primary)' }} />
         </div>

         <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <input type="checkbox" defaultChecked style={{ width: '20px', height: '20px', accentColor: 'var(--primary-color)' }} />
            <label style={{ fontSize: '14px', fontWeight: 500 }}>Auto-approve Marketplace Vendors</label>
         </div>

         <button className="btn-primary" style={{ width: 'fit-content', marginTop: '20px' }}>Save Changes</button>
      </div>
    </div>
  );
}

export default Settings;
