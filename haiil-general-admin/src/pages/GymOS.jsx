import React, { useState } from 'react';
import {
  Server, Users, CreditCard, BarChart2, Dumbbell, Settings, Shield,
  ChevronRight, ChevronDown, Eye, Edit2, Trash2, Power, Wifi, WifiOff,
  ArrowUpRight, ArrowDownRight, CheckCircle, AlertCircle, XCircle,
  Clock, MapPin, DollarSign, Activity, UserCheck, Calendar, Search,
  ExternalLink, Lock, Unlock, RefreshCw, TrendingUp, Star, Megaphone
} from 'lucide-react';
import {
  BarChart, Bar, AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis,
  CartesianGrid, LineChart, Line
} from 'recharts';
import { useGlobalState } from '../context/GlobalState';
import Modal from '../components/Modal';

const ADMIN_TABS = [
  { key: 'overview', label: 'Overview', icon: BarChart2 },
  { key: 'tenants', label: 'Tenants', icon: Server },
  { key: 'members', label: 'Members', icon: Users },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'equipment', label: 'Equipment', icon: Dumbbell },
  { key: 'marketing', label: 'Marketing', icon: Megaphone },
  { key: 'access', label: 'Access Control', icon: Shield },
];

/* Mock data removed in favor of backend API
const gymTenants = [ ... ];
const gymAdmins = [ ... ];
const revenueByGym = [ ... ];
const monthlyGrowth = [ ... ];
const equipmentData = [ ... ];
const paymentsData = [ ... ];
*/

const StatusDot = ({ status }) => {
  const c = status === 'online' ? '#10B981' : status === 'away' ? '#F59E0B' : '#9CA3AF';
  return <span style={{ width: 8, height: 8, borderRadius: '50%', background: c, display: 'inline-block' }} />;
};

const KPI = ({ icon: Icon, label, value, sub, color }) => (
  <div className="ops-kpi">
    <div className="ops-kpi-icon" style={{ background: `${color}12`, color }}><Icon size={18} /></div>
    <div>
      <p className="ops-kpi-label">{label}</p>
      <span className="ops-kpi-value">{value}</span>
      {sub && <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 1 }}>{sub}</p>}
    </div>
  </div>
);

const PremiumTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="premium-tooltip">
      <p className="premium-tooltip-label">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="premium-tooltip-row">
          <span className="premium-tooltip-dot" style={{ background: p.color }} />
          <span className="premium-tooltip-name">{p.name}</span>
          <span className="premium-tooltip-val" style={{ color: p.color }}>{p.value?.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
};

const GlowDot = ({ cx, cy, fill }) => (
  <g><circle cx={cx} cy={cy} r={8} fill={fill} opacity={0.15} /><circle cx={cx} cy={cy} r={4} fill={fill} stroke="white" strokeWidth={2} /></g>
);

// ── Tab: Overview ──
const OverviewTab = ({ stats }) => {
  const monthlyGrowth = stats.charts.monthlyGrowth || [];
  return (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
    <div className="ops-kpi-grid">
      <KPI icon={Server} label="Active Tenants" value={stats.tenants.active.toString()} sub={`of ${stats.tenants.total} total`} color="#6D28D9" />
      <KPI icon={Users} label="Total Members" value={stats.members.total.toLocaleString()} sub={`+${stats.members.growth} this month`} color="#10B981" />
      <KPI icon={DollarSign} label="Platform MRR" value={`${stats.revenue.mrr.toLocaleString()} ETB`} sub={`+${stats.revenue.growthPercent}% growth`} color="#0EA5E9" />
      <KPI icon={Activity} label="Avg Uptime" value={`${stats.system.uptime}%`} sub="across all gyms" color="#F59E0B" />
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      <div className="card chart-card chart-card-premium" style={{ padding: '20px 22px', '--chart-accent': '#7C3AED', '--chart-accent-end': '#A78BFA' }}>
        <div className="chart-header-premium">
          <div className="chart-header-left">
            <div className="chart-header-icon" style={{ background: '#7C3AED12', color: '#7C3AED' }}><TrendingUp size={16} /></div>
            <div className="chart-header-text"><h4>Platform Growth</h4><p>Member acquisition · 2025</p></div>
          </div>
          <div className="period-pills">
            <button className="period-pill">Q1</button>
            <button className="period-pill active">YTD</button>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={190}>
          <AreaChart data={monthlyGrowth} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
            <defs>
              <linearGradient id="growthG2" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7C3AED" stopOpacity={0.4} />
                <stop offset="50%" stopColor="#7C3AED" stopOpacity={0.1} />
                <stop offset="100%" stopColor="#7C3AED" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.3} />
            <XAxis dataKey="m" tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 600 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 500 }} axisLine={false} tickLine={false} />
            <Tooltip content={<PremiumTooltip />} />
            <Area type="monotone" dataKey="members" name="Members" stroke="#7C3AED" fill="url(#growthG2)" strokeWidth={2.5} activeDot={<GlowDot fill="#7C3AED" />} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
        <div className="chart-metrics-strip">
          <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#7C3AED' }} /><div><p className="chart-metric-label">Current</p><p className="chart-metric-value">{stats.members.total.toLocaleString()}</p></div></div>
          <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#10B981' }} /><div><p className="chart-metric-label">Growth (This Month)</p><p className="chart-metric-value">+{stats.members.growth}</p></div></div>
        </div>
      </div>
      <div className="card chart-card chart-card-premium accent-green" style={{ padding: '20px 22px' }}>
        <div className="chart-header-premium">
          <div className="chart-header-left">
            <div className="chart-header-icon" style={{ background: '#10B98112', color: '#10B981' }}><DollarSign size={16} /></div>
            <div className="chart-header-text"><h4>Revenue by Gym (K ETB)</h4><p>Monthly recurring · top tenants</p></div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={190}>
          <BarChart data={stats.charts.revenueByGym} barSize={24} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
            <defs>
              <linearGradient id="gymRevGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity={1} />
                <stop offset="40%" stopColor="#34D399" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#059669" stopOpacity={0.6} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.3} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 600 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 500 }} axisLine={false} tickLine={false} />
            <Tooltip content={<PremiumTooltip />} />
            <Bar dataKey="revenue" name="Revenue (ETB)" fill="url(#gymRevGrad)" radius={[8, 8, 2, 2]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="chart-metrics-strip">
          <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#10B981' }} /><div><p className="chart-metric-label">Total MRR</p><p className="chart-metric-value">{(stats.revenue.mrr / 1000).toFixed(1)}K</p></div></div>
          <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#7C3AED' }} /><div><p className="chart-metric-label">Top Gym</p><p className="chart-metric-value">{stats.revenue.topGym}</p></div></div>
        </div>
      </div>
    </div>
  </div>
);
}

// ── Tab: Tenants ──
const TenantsTab = ({ gymTenants, refreshStats }) => {
  const [expanded, setExpanded] = useState(null);
  const [onboardModal, setOnboardModal] = useState(false);
  const [configModal, setConfigModal] = useState(null);
  const [rateModal, setRateModal] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);
  const [ratingInput, setRatingInput] = useState(0);
  const [viewGym, setViewGym] = useState(null);
  const [onboardForm, setOnboardForm] = useState({ name: '', location: '', plan: 'Premium', owner: '', email: '', phone: '', capacity: '', modules: ['Members', 'Payments', 'Attendance'] });
  const allMods = ['Members', 'Payments', 'Attendance', 'Equipment', 'Marketing', 'Analytics', 'Hub', 'Store'];
  const toggleMod = m => setOnboardForm(f => ({ ...f, modules: f.modules.includes(m) ? f.modules.filter(x => x !== m) : [...f.modules, m] }));
  if (viewGym) {
    const g = gymTenants.find(x => x.id === viewGym);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button onClick={() => setViewGym(null)} className="btn-secondary" style={{ fontSize: 11, padding: '6px 14px' }}>← Back to Tenants</button>
            <h4 style={{ fontSize: 14, fontWeight: 700 }}>{g?.name} — Admin Dashboard</h4>
          </div>
          <button 
            className="btn-primary" 
            style={{ fontSize: 12, padding: '8px 16px', background: '#10B981', display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={() => {
              fetch(`${import.meta.env.VITE_API_URL}/hardware/trigger-unlock`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ gymId: g.id })
              }).then(() => alert('Unlock signal sent to smart door!'));
            }}
          >
            <Unlock size={14} /> Unlock Smart Door
          </button>
        </div>
        <div style={{ borderRadius: 16, overflow: 'hidden', border: '1px solid var(--border-color)', height: 600, background: 'var(--bg-card)' }}>
          <div style={{ padding: '14px 20px', background: 'var(--bg-hover)', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>🖥️ Viewing as Gym Admin — {g?.name}</span>
            <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 8, background: '#10B98118', color: '#10B981', fontWeight: 700 }}>Live</span>
          </div>
          <div style={{ padding: 24, display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14 }}>
            <div className="ops-kpi"><div className="ops-kpi-icon" style={{ background: '#6D28D912', color: '#6D28D9' }}><Users size={18} /></div><div><p className="ops-kpi-label">Members</p><span className="ops-kpi-value">{g?.members.toLocaleString()}</span></div></div>
            <div className="ops-kpi"><div className="ops-kpi-icon" style={{ background: '#10B98112', color: '#10B981' }}><DollarSign size={18} /></div><div><p className="ops-kpi-label">Revenue</p><span className="ops-kpi-value">{(g?.revenue / 1000).toFixed(0)}K</span></div></div>
            <div className="ops-kpi"><div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><Activity size={18} /></div><div><p className="ops-kpi-label">Uptime</p><span className="ops-kpi-value">{g?.uptime}%</span></div></div>
            <div className="ops-kpi"><div className="ops-kpi-icon" style={{ background: '#F59E0B12', color: '#F59E0B' }}><Calendar size={18} /></div><div><p className="ops-kpi-label">Plan</p><span className="ops-kpi-value">{g?.plan}</span></div></div>
          </div>
          <div style={{ padding: '0 24px 24px' }}>
            <div className="card" style={{ padding: 16 }}><p style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Active Modules</p><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{g?.modules.map(m => <span key={m} style={{ padding: '4px 10px', borderRadius: 8, fontSize: 11, fontWeight: 600, background: 'var(--bg-hover)', border: '1px solid var(--border-color)' }}>{m}</span>)}</div></div>
            <div className="card" style={{ padding: 16, marginTop: 12 }}><p style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Admins</p>{g?.admins.map(a => <p key={a} style={{ fontSize: 12, marginBottom: 2 }}>{a}</p>)}<p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 6 }}>Last login: {g?.lastLogin}</p></div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Onboard Modal */}
      {onboardModal && <div style={{ position: 'fixed', inset: 0, zIndex: 999, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setOnboardModal(false)}>
        <div style={{ width: '100%', maxWidth: 560, background: 'var(--bg-card)', borderRadius: 20, padding: 24, boxShadow: '0 24px 60px rgba(0,0,0,0.2)', border: '1px solid var(--border-color)' }} onClick={e => e.stopPropagation()}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Onboard New Gym House</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="form-group"><label>Gym Name *</label><input placeholder="e.g. PowerHouse" value={onboardForm.name} onChange={e => setOnboardForm({ ...onboardForm, name: e.target.value })} /></div>
            <div className="form-group"><label>Location *</label><input placeholder="e.g. Bole, Addis" value={onboardForm.location} onChange={e => setOnboardForm({ ...onboardForm, location: e.target.value })} /></div>
            <div className="form-group"><label>Plan</label><select value={onboardForm.plan} onChange={e => setOnboardForm({ ...onboardForm, plan: e.target.value })}><option>Basic</option><option>Premium</option><option>Enterprise</option></select></div>
            <div className="form-group"><label>Max Capacity</label><input type="number" placeholder="200" value={onboardForm.capacity} onChange={e => setOnboardForm({ ...onboardForm, capacity: e.target.value })} /></div>
            <div className="form-group"><label>Owner Name</label><input placeholder="Dawit Mengistu" value={onboardForm.owner} onChange={e => setOnboardForm({ ...onboardForm, owner: e.target.value })} /></div>
            <div className="form-group"><label>Owner Email</label><input type="email" placeholder="owner@gym.com" value={onboardForm.email} onChange={e => setOnboardForm({ ...onboardForm, email: e.target.value })} /></div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}><label>Phone</label><input type="tel" placeholder="+251 9XX XXX XXXX" value={onboardForm.phone} onChange={e => setOnboardForm({ ...onboardForm, phone: e.target.value })} /></div>
          </div>
          <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginTop: 12, marginBottom: 8 }}>Modules</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>{allMods.map(m => <button key={m} onClick={() => toggleMod(m)} style={{ padding: '4px 12px', borderRadius: 16, border: '1px solid var(--border-color)', background: onboardForm.modules.includes(m) ? 'var(--primary-color)' : 'var(--bg-hover)', color: onboardForm.modules.includes(m) ? 'white' : 'var(--text-secondary)', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>{m}</button>)}</div>
          <div className="modal-actions"><button className="btn-secondary" onClick={() => setOnboardModal(false)}>Cancel</button><button className="btn-primary" disabled={!onboardForm.name || !onboardForm.location} onClick={() => setOnboardModal(false)}>Onboard Gym</button></div>
        </div>
      </div>}
      {/* Config Modal */}
      {configModal && <div style={{ position: 'fixed', inset: 0, zIndex: 999, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setConfigModal(null)}>
        <div style={{ width: '100%', maxWidth: 480, background: 'var(--bg-card)', borderRadius: 20, padding: 24, boxShadow: '0 24px 60px rgba(0,0,0,0.2)', border: '1px solid var(--border-color)' }} onClick={e => e.stopPropagation()}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>{configModal.name} — Configuration</h3>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16 }}>{configModal.location} · {configModal.plan} Plan</p>
          <div className="form-group"><label>Max Members</label><input type="number" defaultValue={configModal.members} /></div>
          <div className="form-group"><label>Subscription Plan</label><select defaultValue={configModal.plan}><option>Basic</option><option>Premium</option><option>Enterprise</option></select></div>
          <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginTop: 12, marginBottom: 8 }}>Enabled Modules</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>{configModal.modules.map(m => <span key={m} style={{ padding: '4px 10px', borderRadius: 12, fontSize: 11, fontWeight: 600, background: 'var(--primary-color)', color: 'white' }}>{m}</span>)}</div>
          <div className="modal-actions"><button className="btn-secondary" onClick={() => setConfigModal(null)}>Cancel</button><button className="btn-primary" onClick={() => setConfigModal(null)}>Save Config</button></div>
        </div>
      </div>}
      {/* Rate Modal */}
      {rateModal && <div style={{ position: 'fixed', inset: 0, zIndex: 999, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setRateModal(null)}>
        <div style={{ width: '100%', maxWidth: 400, background: 'var(--bg-card)', borderRadius: 20, padding: 24, boxShadow: '0 24px 60px rgba(0,0,0,0.2)', border: '1px solid var(--border-color)' }} onClick={e => e.stopPropagation()}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Rate {rateModal.name}</h3>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16 }}>Set an official Haiil rating (out of 10) for this gym.</p>
          <div className="form-group">
            <label>Rating (0.0 to 10.0)</label>
            <input 
              type="number" 
              min="0" max="10" step="0.1" 
              value={ratingInput} 
              onChange={e => setRatingInput(Number(e.target.value))} 
              style={{ fontSize: 24, fontWeight: 'bold', textAlign: 'center', padding: '12px' }}
            />
          </div>
          <div className="modal-actions">
            <button className="btn-secondary" onClick={() => setRateModal(null)}>Cancel</button>
            <button className="btn-primary" onClick={() => {
              fetch(`${import.meta.env.VITE_API_URL}/admin/gym/${rateModal.originalId}/rate`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rating: ratingInput })
              }).then(() => {
                setRateModal(null);
                refreshStats();
              });
            }}>Save Rating</button>
          </div>
        </div>
      </div>}
      {/* Delete Modal */}
      {deleteModal && <div style={{ position: 'fixed', inset: 0, zIndex: 999, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setDeleteModal(null)}>
        <div style={{ width: '100%', maxWidth: 420, background: 'var(--bg-card)', borderRadius: 24, padding: 32, boxShadow: '0 32px 80px rgba(0,0,0,0.3)', border: '1px solid #EF444440', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#EF444415', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <Trash2 size={32} />
          </div>
          <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>Delete {deleteModal.name}?</h3>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 24, lineHeight: 1.5 }}>
            This action cannot be undone. All gym data, members, equipment, and settings will be permanently erased.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <button className="btn-secondary" style={{ padding: '10px 24px', fontSize: 14, flex: 1 }} onClick={() => setDeleteModal(null)}>Cancel</button>
            <button className="btn-primary" style={{ padding: '10px 24px', fontSize: 14, background: '#EF4444', border: 'none', flex: 1 }} onClick={() => {
              fetch(`${import.meta.env.VITE_API_URL}/admin/gym/${deleteModal.originalId}`, {
                method: 'DELETE',
              }).then(() => {
                setDeleteModal(null);
                refreshStats();
              });
            }}>Yes, Delete</button>
          </div>
        </div>
      </div>}
      <div className="card" style={{ padding: '18px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h4 style={{ fontSize: 13, fontWeight: 700 }}>Gym OS Tenant Instances</h4>
          <button className="btn-primary" style={{ fontSize: 12, padding: '8px 18px' }} onClick={() => setOnboardModal(true)}>Onboard New Gym</button>
        </div>
        <table className="admin-table" style={{ marginTop: 0 }}>
          <thead><tr><th></th><th>Gym ID</th><th>Name</th><th>Location</th><th>Plan</th><th>Members</th><th>Rating</th><th>Revenue</th><th>Uptime</th><th>Status</th></tr></thead>
          <tbody>
            {gymTenants.map(g => (
              <React.Fragment key={g.id}>
                <tr style={{ cursor: 'pointer' }} onClick={() => setExpanded(expanded === g.id ? null : g.id)}>
                  <td style={{ width: 30 }}>{expanded === g.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)' }}>{g.id}</td>
                  <td style={{ fontWeight: 600 }}>{g.name}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{g.location}</td>
                  <td><span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700, background: g.plan === 'Enterprise' ? '#6D28D918' : '#10B98118', color: g.plan === 'Enterprise' ? '#6D28D9' : '#10B981' }}>{g.plan}</span></td>
                  <td style={{ fontWeight: 600 }}>{g.members.toLocaleString()}</td>
                  <td style={{ fontWeight: 700, color: g.haiilRating > 0 ? '#F59E0B' : 'var(--text-secondary)' }}><Star size={12} style={{marginRight: 4, display:'inline'}}/>{g.haiilRating > 0 ? g.haiilRating.toFixed(1) + ' / 10' : 'Not rated'}</td>
                  <td style={{ fontWeight: 700 }}>{(g.revenue / 1000).toFixed(0)}K ETB</td>
                  <td style={{ fontSize: 12, fontWeight: 600, color: g.uptime > 99 ? '#10B981' : g.uptime > 95 ? '#F59E0B' : '#EF4444' }}>{g.uptime}%</td>
                  <td><span className={`status-badge status-${g.status}`}>{g.status}</span></td>
                </tr>
                {expanded === g.id && (
                  <tr><td colSpan={9} style={{ padding: 0 }}>
                    <div style={{ padding: '16px 24px', background: 'var(--bg-hover)', borderTop: '1px solid var(--border-color)' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                        <div>
                          <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>Admins</p>
                          {g.admins.map(a => <p key={a} style={{ fontSize: 12, fontWeight: 600, marginBottom: 2 }}>{a}</p>)}
                          <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>Last login: {g.lastLogin}</p>
                        </div>
                        <div>
                          <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>Active Modules</p>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {g.modules.map(m => <span key={m} style={{ padding: '3px 8px', borderRadius: 8, fontSize: 10, fontWeight: 600, background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>{m}</span>)}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', alignItems: 'flex-start' }}>
                          <button className="btn-secondary" onClick={(e) => { e.stopPropagation(); setViewGym(g.id); }} style={{ fontSize: 11, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 4 }}><Eye size={12} />View Dashboard</button>
                          <button className="btn-secondary" onClick={(e) => { e.stopPropagation(); setConfigModal(g); }} style={{ fontSize: 11, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 4 }}><Settings size={12} />Config</button>
                          <button className="btn-secondary" onClick={(e) => { e.stopPropagation(); setRatingInput(g.haiilRating || 0); setRateModal(g); }} style={{ fontSize: 11, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 4 }}><Star size={12} />Rate</button>
                          <button className="btn-secondary" style={{ fontSize: 11, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 4, color: '#F59E0B' }}><Power size={12} />Suspend</button>
                          <button className="btn-secondary" onClick={(e) => { e.stopPropagation(); setDeleteModal(g); }} style={{ fontSize: 11, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 4, color: '#EF4444', border: '1px solid #EF444430', background: '#EF444410' }}><Trash2 size={12} />Delete</button>
                        </div>
                      </div>
                    </div>
                  </td></tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ── Tab: Members (across all gyms) ──
const MembersTab = ({ gymAdmins }) => (
  <div className="card" style={{ padding: '18px 20px' }}>
    <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>All Gym OS Members (Global View)</h4>
    <table className="admin-table" style={{ marginTop: 0 }}>
      <thead><tr><th>Admin ID</th><th>Name</th><th>Email</th><th>Gym</th><th>Role</th><th>Status</th><th>Last Active</th></tr></thead>
      <tbody>
        {gymAdmins.map(a => (
          <tr key={a.id}>
            <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)' }}>{a.id}</td>
            <td style={{ fontWeight: 600, fontSize: 12 }}><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><StatusDot status={a.status} />{a.name}</div></td>
            <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{a.email}</td>
            <td style={{ fontSize: 12 }}>{a.gym}</td>
            <td><span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700, background: a.role === 'Owner' ? '#6D28D918' : a.role === 'Manager' ? '#0EA5E918' : '#9CA3AF18', color: a.role === 'Owner' ? '#6D28D9' : a.role === 'Manager' ? '#0EA5E9' : '#9CA3AF' }}>{a.role}</span></td>
            <td><span style={{ fontSize: 11, fontWeight: 600, color: a.status === 'online' ? '#10B981' : a.status === 'away' ? '#F59E0B' : '#9CA3AF' }}>{a.status}</span></td>
            <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{a.lastActive}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

// ── Tab: Payments ──
const PaymentsTab = ({ paymentsData, stats, gymTenants }) => {
  const [filterGym, setFilterGym] = useState('All Gyms');
  const filteredData = filterGym === 'All Gyms' ? paymentsData : paymentsData.filter(p => p.gym === filterGym);

  return (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    <div className="ops-kpi-grid">
      <KPI icon={DollarSign} label="Total Collected" value={`${stats.totalCollected.toLocaleString()} ETB`} color="#10B981" />
      <KPI icon={CreditCard} label="Today's Txns" value={stats.todaysTxns.toString()} color="#6D28D9" />
      <KPI icon={Clock} label="Pending" value={stats.pending.toString()} color="#F59E0B" />
      <KPI icon={TrendingUp} label="Growth" value={`+${stats.growthPercent}% MoM`} color="#0EA5E9" />
    </div>
    <div className="card" style={{ padding: '18px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h4 style={{ fontSize: 13, fontWeight: 700 }}>Cross-Gym Payment Ledger</h4>
        <select value={filterGym} onChange={e => setFilterGym(e.target.value)} style={{ padding: '6px 14px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-hover)', color: 'var(--text-primary)', fontSize: 12, fontWeight: 600 }}>
          <option>All Gyms</option>{gymTenants.map(g => <option key={g.id} value={g.name}>{g.name}</option>)}
        </select>
      </div>
      <table className="admin-table" style={{ marginTop: 0 }}>
        <thead><tr><th>ID</th><th>Gym</th><th>Type</th><th>Member</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
        <tbody>
          {filteredData.map(p => (
            <tr key={p.id}>
              <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)' }}>{p.id}</td>
              <td style={{ fontWeight: 600, fontSize: 12 }}>{p.gym}</td>
              <td style={{ fontSize: 12 }}>{p.type}</td>
              <td style={{ fontSize: 12 }}>{p.member}</td>
              <td style={{ fontWeight: 700, color: p.amount.startsWith('+') ? '#10B981' : '#EF4444' }}>{p.amount} ETB</td>
              <td><span className={`status-badge status-${p.status === 'success' ? 'active' : p.status === 'pending' ? 'pending' : 'offline'}`}>{p.status}</span></td>
              <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{p.date}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
  );
};

// ── Tab: Equipment ──
const EquipmentTab = ({ equipmentData, gymTenants }) => {
  const [filterGym, setFilterGym] = useState('All Gyms');
  const filteredData = filterGym === 'All Gyms' ? equipmentData : equipmentData.filter(e => e.gym === filterGym);

  return (
  <div className="card" style={{ padding: '18px 20px' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
      <h4 style={{ fontSize: 13, fontWeight: 700 }}>Equipment Across All Gyms</h4>
      <select value={filterGym} onChange={e => setFilterGym(e.target.value)} style={{ padding: '6px 14px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-hover)', color: 'var(--text-primary)', fontSize: 12, fontWeight: 600 }}>
        <option>All Gyms</option>{gymTenants.map(g => <option key={g.id} value={g.name}>{g.name}</option>)}
      </select>
    </div>
    <table className="admin-table" style={{ marginTop: 0 }}>
      <thead><tr><th>ID</th><th>Equipment</th><th>Gym</th><th>Condition</th><th>Last Maintenance</th><th>Status</th></tr></thead>
      <tbody>
        {filteredData.map(e => (
          <tr key={e.id}>
            <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)' }}>{e.id}</td>
            <td style={{ fontWeight: 600, fontSize: 12 }}>{e.name}</td>
            <td style={{ fontSize: 12 }}>{e.gym}</td>
            <td style={{ fontSize: 12, fontWeight: 600, color: e.condition === 'Excellent' ? '#10B981' : e.condition === 'Good' ? '#0EA5E9' : e.condition === 'Fair' ? '#F59E0B' : '#EF4444' }}>{e.condition}</td>
            <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{e.lastMaint}</td>
            <td><span className={`status-badge status-${e.status === 'active' ? 'active' : e.status === 'maintenance' ? 'pending' : 'offline'}`}>{e.status}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
  );
};

// ── Tab: Marketing ──
const MarketingTab = ({ gymTenants }) => {
  const [filterGym, setFilterGym] = useState('All Gyms');
  const campaigns = [
    { name: 'Summer Shred Challenge', gym: 'All Gyms', type: 'Push + Email', reach: '4,200', conversions: '340', status: 'active' },
    { name: 'Refer a Friend 2x', gym: 'Iron Wolf Fitness', type: 'In-App', reach: '1,240', conversions: '89', status: 'active' },
    { name: 'New Year Resolution', gym: 'FitZone Addis', type: 'SMS + Push', reach: '3,100', conversions: '210', status: 'ended' },
  ];
  const filteredData = filterGym === 'All Gyms' ? campaigns : campaigns.filter(c => c.gym === filterGym || c.gym === 'All Gyms');

  return (
  <div className="card" style={{ padding: '18px 20px' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
      <h4 style={{ fontSize: 13, fontWeight: 700 }}>Cross-Gym Marketing Campaigns</h4>
      <select value={filterGym} onChange={e => setFilterGym(e.target.value)} style={{ padding: '6px 14px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-hover)', color: 'var(--text-primary)', fontSize: 12, fontWeight: 600 }}>
        <option>All Gyms</option>{gymTenants.map(g => <option key={g.id} value={g.name}>{g.name}</option>)}
      </select>
    </div>
    <table className="admin-table" style={{ marginTop: 0 }}>
      <thead><tr><th>Campaign</th><th>Gym</th><th>Type</th><th>Reach</th><th>Conversions</th><th>Status</th></tr></thead>
      <tbody>
        {filteredData.map((c, i) => (
          <tr key={i}>
            <td style={{ fontWeight: 600, fontSize: 12 }}>{c.name}</td>
            <td style={{ fontSize: 12 }}>{c.gym}</td>
            <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{c.type}</td>
            <td style={{ fontSize: 12, fontWeight: 600 }}>{c.reach}</td>
            <td style={{ fontSize: 12, fontWeight: 700, color: '#10B981' }}>{c.conversions}</td>
            <td><span className={`status-badge status-${c.status === 'active' ? 'active' : 'offline'}`}>{c.status}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
  );
};

// ── Tab: Access Control ──
const AccessTab = ({ gymAdmins, attendanceLogs }) => {
  const { executeAction } = useGlobalState();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="ops-kpi-grid">
        <KPI icon={Shield} label="Total Admins" value="12" color="#6D28D9" />
        <KPI icon={Lock} label="Locked Accounts" value="1" color="#EF4444" />
        <KPI icon={UserCheck} label="Door Scans" value={attendanceLogs?.length || 0} color="#10B981" />
        <KPI icon={Calendar} label="Avg Session" value="42 min" color="#F59E0B" />
      </div>

      <div className="card" style={{ padding: '18px 20px' }}>
        <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>Real-Time Door Attendance Log</h4>
        <table className="admin-table" style={{ marginTop: 0 }}>
          <thead><tr><th>ID</th><th>Member</th><th>Gym</th><th>Method</th><th>Status</th><th>Time</th></tr></thead>
          <tbody>
            {(attendanceLogs || []).map((log) => (
              <tr key={log.id}>
                <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)' }}>{log.id}</td>
                <td style={{ fontWeight: 600, fontSize: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <StatusDot status={log.status.includes('Success') ? 'online' : 'away'} />
                    {log.memberName}
                  </div>
                </td>
                <td style={{ fontSize: 12 }}>{log.gymName}</td>
                <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{log.method}</td>
                <td>
                  <span className={`status-badge status-${log.status.includes('Success') ? 'active' : 'offline'}`}>
                    {log.status}
                  </span>
                </td>
                <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{log.time}</td>
              </tr>
            ))}
            {!attendanceLogs?.length && (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: '20px', color: 'var(--text-secondary)', fontSize: 12 }}>No attendance logs found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ padding: '18px 20px' }}>
        <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>Admin Access Management</h4>
        <table className="admin-table" style={{ marginTop: 0 }}>
          <thead><tr><th>Admin</th><th>Gym</th><th>Role</th><th>Status</th><th>Last Active</th><th>Actions</th></tr></thead>
          <tbody>
            {gymAdmins.map(a => (
              <tr key={a.id}>
                <td><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><StatusDot status={a.status} /><div><p style={{ fontWeight: 600, fontSize: 12 }}>{a.name}</p><p style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{a.email}</p></div></div></td>
                <td style={{ fontSize: 12 }}>{a.gym}</td>
                <td><span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700, background: a.role === 'Owner' ? '#6D28D918' : '#0EA5E918', color: a.role === 'Owner' ? '#6D28D9' : '#0EA5E9' }}>{a.role}</span></td>
                <td style={{ fontSize: 12, fontWeight: 600, color: a.status === 'online' ? '#10B981' : '#9CA3AF' }}>{a.status}</td>
                <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{a.lastActive}</td>
                <td><div style={{ display: 'flex', gap: 6 }}>
                  <button className="action-btn" title="Edit Permissions" onClick={() => executeAction(`Edit ${a.name} permissions`, 'Fetching RBAC rules...')}><Edit2 size={14} /></button>
                  <button className="action-btn" title="Lock Account" onClick={() => executeAction(`Lock ${a.name}`, 'Suspending admin access...', 800)}><Lock size={14} /></button>
                  <button className="action-btn" title="Force Logout" onClick={() => executeAction(`Logout ${a.name}`, 'Revoking session tokens...', 500)}><Power size={14} /></button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Main GymOS Component ──
const GymOS = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState(null);

  const fetchData = () => {
    fetch(`${import.meta.env.VITE_API_URL}/admin/gym-os-stats`)
      .then(res => res.json())
      .then(data => setStats(data))
      .catch(console.error);
  };

  React.useEffect(() => {
    fetchData();
  }, []);

  if (!stats) return <div className="page-loading"><div className="spinner"></div></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      <div className="ops-tab-bar" style={{ flexWrap: 'wrap' }}>
        {ADMIN_TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button key={tab.key} className={`ops-tab ${active ? 'active' : ''}`} onClick={() => setActiveTab(tab.key)}>
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && <OverviewTab stats={stats} />}
      {activeTab === 'tenants' && <TenantsTab gymTenants={stats.lists.gymTenants} refreshStats={fetchData} />}
      {activeTab === 'members' && <MembersTab gymAdmins={stats.lists.gymAdmins} />}
      {activeTab === 'payments' && <PaymentsTab paymentsData={stats.lists.payments} stats={stats.payments} gymTenants={stats.lists.gymTenants} />}
      {activeTab === 'equipment' && <EquipmentTab equipmentData={stats.lists.equipment} gymTenants={stats.lists.gymTenants} />}
      {activeTab === 'marketing' && <MarketingTab gymTenants={stats.lists.gymTenants} />}
      {activeTab === 'access' && <AccessTab gymAdmins={stats.lists.gymAdmins} attendanceLogs={stats.lists.attendance} />}
    </div>
  );
};

export default GymOS;

