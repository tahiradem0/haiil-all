import React, { useState, useEffect } from 'react';

const Settings = () => {
  const [chapaMode, setChapaMode] = useState('test');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/admin/settings/CHAPA_MODE`)
      .then(res => res.text())
      .then(text => {
        if (text) setChapaMode(text);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch settings', err);
        setLoading(false);
      });
  }, []);

  const handleToggle = async () => {
    const newMode = chapaMode === 'live' ? 'test' : 'live';
    setChapaMode(newMode);
    
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/admin/settings/CHAPA_MODE`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: newMode })
      });
    } catch (err) {
      console.error('Failed to update setting', err);
    }
  };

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

         <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '10px', padding: '16px', border: '1px solid var(--border-color)', borderRadius: '12px', background: 'var(--bg-canvas)' }}>
            <label style={{ fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
              💳 Chapa Payment Mode
              {loading && <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>(Loading...)</span>}
            </label>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>Toggle system-wide payment processing mode. Live mode uses real money.</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
              <span style={{ fontSize: '14px', fontWeight: chapaMode === 'test' ? 600 : 400, color: chapaMode === 'test' ? 'var(--primary-color)' : 'var(--text-secondary)' }}>Test Mode</span>
              
              <label style={{ position: 'relative', display: 'inline-block', width: '50px', height: '26px' }}>
                <input type="checkbox" checked={chapaMode === 'live'} onChange={handleToggle} disabled={loading} style={{ opacity: 0, width: 0, height: 0 }} />
                <span style={{ position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: chapaMode === 'live' ? '#10B981' : '#ccc', transition: '.4s', borderRadius: '34px' }}>
                  <span style={{ position: 'absolute', content: '""', height: '18px', width: '18px', left: chapaMode === 'live' ? '28px' : '4px', bottom: '4px', backgroundColor: 'white', transition: '.4s', borderRadius: '50%' }}></span>
                </span>
              </label>

              <span style={{ fontSize: '14px', fontWeight: chapaMode === 'live' ? 600 : 400, color: chapaMode === 'live' ? '#10B981' : 'var(--text-secondary)' }}>Live Mode</span>
            </div>
         </div>

         <button className="btn-primary" style={{ width: 'fit-content', marginTop: '20px' }}>Save Changes</button>
      </div>
    </div>
  );
}

export default Settings;
