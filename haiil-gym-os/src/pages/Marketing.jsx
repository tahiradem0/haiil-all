import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Smartphone, Send, Users } from 'lucide-react';

const Marketing = () => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('all');

  const handleSend = () => {
    if (!title.trim() || !body.trim()) {
      toast.error('Please fill in both title and message.');
      return;
    }
    toast.success(`Push notification sent to ${audience === 'all' ? 'all members' : audience}!`);
    setTitle('');
    setBody('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 800 }}>Push Notifications</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Send push notifications to members via the Haiil user app.</p>
      </div>

      <div style={{ display: 'flex', gap: '24px' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="card glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px', textAlign: 'left', border: '1px solid var(--primary-light)' }}>
            <div style={{ padding: '12px', background: 'var(--primary-faint)', color: 'var(--primary-light)', borderRadius: '12px' }}>
              <Smartphone size={24} />
            </div>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700 }}>In-App Push Notification</h3>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Delivered to Haiil User App on member's device</p>
            </div>
          </div>

          <div className="card" style={{ padding: '20px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={16} color="var(--primary-light)" /> How it works
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <li style={{ display: 'flex', gap: '12px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--primary-faint)', color: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '12px', flexShrink: 0 }}>1</span>
                Select your target audience
              </li>
              <li style={{ display: 'flex', gap: '12px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--primary-faint)', color: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '12px', flexShrink: 0 }}>2</span>
                Write your notification title and message
              </li>
              <li style={{ display: 'flex', gap: '12px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--primary-faint)', color: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '12px', flexShrink: 0 }}>3</span>
                Members with the Haiil app receive it instantly
              </li>
            </ul>
          </div>
        </div>

        <div style={{ flex: 2 }}>
          <div className="card glass-panel" style={{ height: '100%' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '20px' }}>Compose Push Notification</h2>
            
            <div className="form-group">
              <label>Target Audience</label>
              <select className="input-field" value={audience} onChange={(e) => setAudience(e.target.value)}>
                <option value="all">All Members with App</option>
                <option value="active">Active Members</option>
                <option value="expiring">Expiring within 7 days</option>
                <option value="inactive">Inactive/Expired</option>
              </select>
            </div>

            <div className="form-group">
              <label>Notification Title</label>
              <input type="text" className="input-field" placeholder="e.g. Summer Shred Challenge!" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            <div className="form-group">
              <label>Message Body</label>
              <textarea className="input-field" rows={5} placeholder="Type your message here..." value={body} onChange={(e) => setBody(e.target.value)}></textarea>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px' }}>
              <button className="btn btn-primary" onClick={handleSend}>
                <Send size={16} /> Send Notification
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Marketing;
