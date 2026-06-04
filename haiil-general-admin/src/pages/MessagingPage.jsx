import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Send, Users, Home, Utensils, Dumbbell,
  MessageSquare, Megaphone, Check, Mail, Phone, User,
  Search, X, ChevronDown
} from 'lucide-react';

const AUDIENCE_GROUPS = [
  { id: 'gym-members', label: 'All Gym Members',   icon: Dumbbell, count: 1240, color: '#6D28D9' },
  { id: 'gym-houses',  label: 'All Gym Houses',    icon: Home,     count: 38,   color: '#10B981' },
  { id: 'restaurants', label: 'All Restaurants',   icon: Utensils, count: 24,   color: '#F59E0B' },
  { id: 'all-users',   label: 'All App Users',     icon: Users,    count: 3820, color: '#EF4444' },
];

// Searchable specific-entity lists
const ALL_USERS = [
  { id: 'u1', name: 'Tahir Adem',     type: 'member',     gym: 'Iron Wolf Fitness', email: 'tahir@haiil.com',  phone: '+251911234567' },
  { id: 'u2', name: 'Meron Tsegaye',  type: 'member',     gym: 'FitZone Addis',    email: 'meron@haiil.com',  phone: '+251922345678' },
  { id: 'u3', name: 'Yonas Bekele',   type: 'member',     gym: 'Alpha Gym',        email: 'yonas@haiil.com',  phone: '+251933456789' },
  { id: 'g1', name: 'Iron Wolf Fitness', type: 'gym',     gym: '—',                email: 'ironwolf@haiil.com', phone: '+251944567890' },
  { id: 'g2', name: 'FitZone Addis',  type: 'gym',        gym: '—',                email: 'fitzone@haiil.com',  phone: '+251955678901' },
  { id: 'r1', name: 'NutriKitchen',   type: 'restaurant', gym: '—',                email: 'nutri@haiil.com',   phone: '+251966789012' },
  { id: 'r2', name: 'GreenBowl',      type: 'restaurant', gym: '—',                email: 'green@haiil.com',   phone: '+251977890123' },
];

const TYPE_COLOR = { member: '#6D28D9', gym: '#10B981', restaurant: '#F59E0B' };

const RECENT_MSGS = [
  { id: 1, target: 'All Gym Members',  msg: 'New workout plans are now live!',            sent: '2 hrs ago',  reach: 1240 },
  { id: 2, target: 'Iron Wolf Fitness',msg: 'Your monthly report is ready to download.',  sent: 'Yesterday',  reach: 87   },
  { id: 3, target: 'All Restaurants',  msg: 'New delivery zone unlocked for Bole area.',  sent: '2 days ago', reach: 24   },
  { id: 4, target: 'Tahir Adem',       msg: 'Your invoice is due in 3 days.',             sent: '3 days ago', reach: 1    },
];

const MessagingPage = () => {
  const navigate = useNavigate();
  const [mode, setMode]                 = useState('mass');        // mass | specific
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [selectedRecipients, setSelectedRecipients] = useState([]);
  const [msgType, setMsgType]           = useState('notification'); // notification | sms | email
  const [title, setTitle]               = useState('');
  const [body, setBody]                 = useState('');
  const [sent, setSent]                 = useState(false);
  const [searchQ, setSearchQ]           = useState('');
  const [showSearch, setShowSearch]     = useState(false);

  const toggleGroup = (id) =>
    setSelectedGroups(prev => prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id]);

  const addRecipient = (u) => {
    if (!selectedRecipients.find(r => r.id === u.id))
      setSelectedRecipients(prev => [...prev, u]);
    setSearchQ(''); setShowSearch(false);
  };
  const removeRecipient = (id) => setSelectedRecipients(prev => prev.filter(r => r.id !== id));

  const massReach = AUDIENCE_GROUPS.filter(g => selectedGroups.includes(g.id)).reduce((a,g) => a + g.count, 0);
  const totalReach = mode === 'mass' ? massReach : selectedRecipients.length;

  const searchResults = searchQ.length > 1
    ? ALL_USERS.filter(u => u.name.toLowerCase().includes(searchQ.toLowerCase()) && !selectedRecipients.find(r => r.id === u.id))
    : [];

  const handleSend = () => {
    if (!body || totalReach === 0) return;
    setSent(true);
    setTimeout(() => { setSent(false); setTitle(''); setBody(''); setSelectedGroups([]); setSelectedRecipients([]); }, 3000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <button onClick={() => navigate(-1)} style={{ background: 'var(--bg-hover)', border: 'none', width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-primary)' }}>
          <ArrowLeft size={18} />
        </button>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>Messaging & Broadcasts</h2>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>Push, SMS, Email — mass or individual</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, flex: 1, minHeight: 0 }}>

        {/* ── Left: Compose ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, overflowY: 'auto' }}>

          {/* Mode toggle: Mass / Specific */}
          <div style={{ display: 'flex', background: 'var(--bg-hover)', borderRadius: 16, padding: 4, gap: 4 }}>
            {[['mass','Mass Broadcast', Megaphone],['specific','Specific Recipient', User]].map(([key, label, Icon]) => (
              <button key={key} onClick={() => setMode(key)} style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                padding: '10px 16px', borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
                background: mode === key ? 'var(--primary-color)' : 'transparent',
                color: mode === key ? 'white' : 'var(--text-secondary)', transition: 'all 0.2s'
              }}>
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>

          {/* Channel: Push / SMS / Email */}
          <div>
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: 10 }}>Channel</label>
            <div style={{ display: 'flex', gap: 10 }}>
              {[['notification', Megaphone, 'Push Notification'], ['sms', Phone, 'SMS'], ['email', Mail, 'Email']].map(([key, Icon, label]) => (
                <button key={key} onClick={() => setMsgType(key)} style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  padding: '10px', borderRadius: 12, border: `2px solid ${msgType === key ? 'var(--primary-color)' : 'var(--border-color)'}`,
                  background: msgType === key ? 'rgba(109,40,217,0.08)' : 'var(--bg-hover)',
                  color: msgType === key ? 'var(--primary-color)' : 'var(--text-secondary)',
                  cursor: 'pointer', fontSize: 12, fontWeight: 700, transition: 'all 0.2s'
                }}>
                  <Icon size={14} /> {label}
                </button>
              ))}
            </div>
          </div>

          {/* ── Audience ── */}
          {mode === 'mass' ? (
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: 10 }}>Target Audience</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {AUDIENCE_GROUPS.map(g => {
                  const Icon = g.icon;
                  const sel = selectedGroups.includes(g.id);
                  return (
                    <div key={g.id} onClick={() => toggleGroup(g.id)} style={{
                      display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px',
                      borderRadius: 14, border: `2px solid ${sel ? g.color : 'var(--border-color)'}`,
                      background: sel ? `${g.color}10` : 'var(--bg-hover)', cursor: 'pointer', transition: 'all 0.2s'
                    }}>
                      <div style={{ width: 34, height: 34, borderRadius: 10, background: `${g.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon size={16} color={g.color} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{g.label}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{g.count.toLocaleString()}</div>
                      </div>
                      {sel && <Check size={15} color={g.color} />}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: 10 }}>Search Recipients</label>
              <div style={{ position: 'relative' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 12, border: '1px solid var(--border-color)', background: 'var(--bg-hover)' }}>
                  <Search size={15} color="var(--text-secondary)" />
                  <input value={searchQ} onChange={e => { setSearchQ(e.target.value); setShowSearch(true); }}
                    placeholder="Search users, gyms, restaurants..."
                    style={{ background: 'none', border: 'none', outline: 'none', flex: 1, fontSize: 13, color: 'var(--text-primary)', fontFamily: 'inherit' }} />
                </div>
                {showSearch && searchResults.length > 0 && (
                  <div style={{ position: 'absolute', top: '110%', left: 0, right: 0, background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, boxShadow: '0 12px 32px rgba(0,0,0,0.12)', zIndex: 50, overflow: 'hidden' }}>
                    {searchResults.map(u => (
                      <div key={u.id} onClick={() => addRecipient(u)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', cursor: 'pointer' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                        <div style={{ width: 32, height: 32, borderRadius: 8, background: `${TYPE_COLOR[u.type]}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <User size={14} color={TYPE_COLOR[u.type]} />
                        </div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{u.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{u.type} · {u.email}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Selected chips */}
              {selectedRecipients.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {selectedRecipients.map(r => (
                    <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 20, background: `${TYPE_COLOR[r.type]}15`, border: `1px solid ${TYPE_COLOR[r.type]}40` }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{r.name}</span>
                      <button onClick={() => removeRecipient(r.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 0, color: 'var(--text-secondary)' }}>
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Contact info preview for SMS/Email */}
              {selectedRecipients.length > 0 && msgType !== 'notification' && (
                <div style={{ marginTop: 10, padding: '10px 14px', borderRadius: 12, background: 'var(--bg-hover)', border: '1px solid var(--border-color)' }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
                    {msgType === 'sms' ? '📱 SMS will be sent to:' : '📧 Email will be sent to:'}
                  </p>
                  {selectedRecipients.map(r => (
                    <div key={r.id} style={{ fontSize: 12, color: 'var(--text-primary)', marginBottom: 4 }}>
                      <strong>{r.name}</strong> — {msgType === 'sms' ? r.phone : r.email}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Message Compose */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {msgType !== 'sms' && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>
                  {msgType === 'email' ? 'Subject' : 'Title'}
                </label>
                <input value={title} onChange={e => setTitle(e.target.value)} placeholder={msgType === 'email' ? 'Email subject line...' : 'Notification title...'}
                  style={{ width: '100%', padding: '11px 14px', borderRadius: 12, border: '1px solid var(--border-color)', background: 'var(--bg-hover)', color: 'var(--text-primary)', fontSize: 13, fontFamily: 'inherit', outline: 'none' }} />
              </div>
            )}
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>Message Body</label>
              <textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Write your message..." rows={4}
                style={{ width: '100%', padding: '11px 14px', borderRadius: 12, border: '1px solid var(--border-color)', background: 'var(--bg-hover)', color: 'var(--text-primary)', fontSize: 13, fontFamily: 'inherit', outline: 'none', resize: 'vertical' }} />
            </div>
          </div>

          <button onClick={handleSend} disabled={!body || totalReach === 0} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            background: sent ? '#10B981' : 'var(--primary-color)', color: 'white',
            border: 'none', padding: '13px 28px', borderRadius: 30, fontWeight: 700, fontSize: 14,
            cursor: 'pointer', transition: 'all 0.3s', opacity: (!body || totalReach === 0) ? 0.4 : 1
          }}>
            {sent ? <><Check size={16} /> Sent!</> : <><Send size={16} /> Send to {totalReach.toLocaleString()} recipient{totalReach !== 1 ? 's' : ''}</>}
          </button>
        </div>

        {/* ── Right: Recent Broadcasts ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>Recent Broadcasts</h3>
          {RECENT_MSGS.map(msg => (
            <div key={msg.id} style={{ padding: 14, background: 'var(--bg-hover)', borderRadius: 14, border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary-color)' }}>{msg.target}</span>
                <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{msg.sent}</span>
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.5, marginBottom: 8 }}>{msg.msg}</p>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Users size={11} /> {msg.reach.toLocaleString()} reached
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MessagingPage;
