import React, { useState } from 'react';
import { useNavigate as useRouterNavigate } from 'react-router-dom';
import { Smartphone, Ban, ShieldAlert, MoreVertical, Users, UserCheck, ArrowUpRight, TrendingUp, Clock, Eye, Trash2, Key, Send, X, Check, ShoppingBag, Activity, Utensils, CheckCircle2, MapPin, ChevronLeft } from 'lucide-react';
import {
  AreaChart, Area, PieChart, Pie, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, BarChart, Bar
} from 'recharts';
import { useGlobalState } from '../context/GlobalState';
import Modal from '../components/Modal';

// Data is now fetched dynamically from backend
const TIME_SPENT_DATA = {
  'H-9281': '14h 32m', 'H-9282': '8h 15m', 'H-9283': '0h 45m', 'H-9284': '22h 10m',
};

const PremiumTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="premium-tooltip">
      <p className="premium-tooltip-label">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="premium-tooltip-row">
          <span className="premium-tooltip-dot" style={{ background: p.color }} />
          <span className="premium-tooltip-name">{p.name}</span>
          <span className="premium-tooltip-val" style={{ color: p.color }}>{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</span>
        </div>
      ))}
    </div>
  );
};

const GlowDot = ({ cx, cy, fill }) => (
  <g><circle cx={cx} cy={cy} r={8} fill={fill} opacity={0.15} /><circle cx={cx} cy={cy} r={4} fill={fill} stroke="white" strokeWidth={2} /></g>
);

const UsersApp = () => {
  const routerNavigate = useRouterNavigate();
  const { users, setUsers } = useGlobalState();
  const [confirmModal, setConfirmModal] = useState(null); // {type, userId, userName}
  const [actionMenu, setActionMenu] = useState(null); // userId
  const [toast, setToast] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [profileData, setProfileData] = useState(null);

  React.useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/admin/users-app-stats`)
      .then(res => res.json())
      .then(data => {
        setStats(data);
        setUsers(data.userRegistry);
      })
      .catch(console.error);
  }, [setUsers]);

    React.useEffect(() => {
    if (selectedUser) {
      setProfileData(null);
      fetch(`${import.meta.env.VITE_API_URL}/admin/users/${selectedUser.id}/ecosystem-profile`)
        .then(res => res.json())
        .then(data => setProfileData(data))
        .catch(console.error);
    }
  }, [selectedUser]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const toggleSuspend = (id, name) => {
    const user = users.find(u => u.id === id);
    const action = user?.status === 'Active' ? 'suspend' : 'reactivate';
    setConfirmModal({ type: action, userId: id, userName: name });
  };

  const confirmAction = () => {
    if (!confirmModal) return;
    const { type, userId, userName } = confirmModal;
    if (type === 'suspend') {
      setUsers(users.map(u => u.id === userId ? { ...u, status: 'Suspended' } : u));
      showToast(`${userName} has been suspended`);
    } else if (type === 'reactivate') {
      setUsers(users.map(u => u.id === userId ? { ...u, status: 'Active' } : u));
      showToast(`${userName} has been reactivated`);
    } else if (type === 'resetpw') {
      showToast(`Password reset email sent to ${userName}`);
    } else if (type === 'delete') {
      setUsers(users.filter(u => u.id !== userId));
      showToast(`${userName} has been removed`);
    }
    setConfirmModal(null);
    setActionMenu(null);
  };

  const activeCount = users.filter(u => u.status === 'Active').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto', position: 'relative' }}>
      {!stats ? <div className="page-loading"><div className="spinner"></div></div> : (
        <>
      {/* Toast */}
      {toast && (
        <div style={{ position: 'fixed', top: 24, right: 24, zIndex: 1001, background: '#10B981', color: 'white', padding: '12px 20px', borderRadius: 12, fontSize: 13, fontWeight: 600, boxShadow: '0 8px 24px rgba(0,0,0,0.15)', display: 'flex', alignItems: 'center', gap: 8, animation: 'chartFadeIn 0.3s ease' }}>
          <Check size={16} />{toast}
        </div>
      )}

      {/* Confirm Modal */}
      <Modal isOpen={!!confirmModal} onClose={() => setConfirmModal(null)} title={
        confirmModal?.type === 'suspend' ? 'Suspend User' :
        confirmModal?.type === 'reactivate' ? 'Reactivate User' :
        confirmModal?.type === 'resetpw' ? 'Reset Password' : 'Delete User'
      }>
        {confirmModal && (
          <>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 20 }}>
              {confirmModal.type === 'suspend' && `Are you sure you want to suspend ${confirmModal.userName}? They will lose access to the mobile app.`}
              {confirmModal.type === 'reactivate' && `Reactivate ${confirmModal.userName}? They will regain full access to the mobile app.`}
              {confirmModal.type === 'resetpw' && `Send a password reset email to ${confirmModal.userName}?`}
              {confirmModal.type === 'delete' && `⚠️ Permanently delete ${confirmModal.userName}? This action cannot be undone.`}
            </p>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setConfirmModal(null)}>Cancel</button>
              <button className="btn-primary" onClick={confirmAction} style={confirmModal.type === 'delete' ? { background: '#EF4444' } : {}}>
                {confirmModal.type === 'suspend' ? 'Suspend' : confirmModal.type === 'reactivate' ? 'Reactivate' : confirmModal.type === 'resetpw' ? 'Send Reset' : 'Delete'}
              </button>
            </div>
          </>
        )}
      </Modal>

      {selectedUser ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, animation: 'chartFadeIn 0.4s ease' }}>
          {/* Custom Profile Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-card)', padding: '16px 24px', borderRadius: 16, border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <button onClick={() => setSelectedUser(null)} style={{ background: 'var(--bg-hover)', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: '50%', padding: 0, transition: 'all 0.2s' }} onMouseEnter={e => {e.currentTarget.style.background='var(--primary-color)'; e.currentTarget.style.color='white';}} onMouseLeave={e => {e.currentTarget.style.background='var(--bg-hover)'; e.currentTarget.style.color='var(--text-secondary)';}}>
                <ChevronLeft size={18} />
              </button>
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', margin: 0, fontFamily: "'Outfit','Inter',sans-serif" }}>{selectedUser.name}'s Profile</h2>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}><MapPin size={12}/> {selectedUser.gym === 'None' ? 'No Home Gym' : selectedUser.gym}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <span className={`status-badge ${selectedUser.status === 'Active' ? 'status-active' : 'status-offline'}`} style={{ padding: '6px 12px', fontSize: 12 }}>{selectedUser.status} Account</span>
              <button className="btn-primary" onClick={() => { toggleSuspend(selectedUser.id, selectedUser.name); }} style={{ background: selectedUser.status === 'Active' ? '#EF4444' : '#10B981', padding: '8px 16px' }}>
                {selectedUser.status === 'Active' ? 'Suspend User' : 'Reactivate User'}
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 24 }}>
            {/* Left Sidebar - User ID Card */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card" style={{ padding: 32, display: 'flex', flexDirection: 'column', alignItems: 'center', background: 'linear-gradient(180deg, rgba(124, 58, 237, 0.05) 0%, var(--bg-card) 100%)', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: 'linear-gradient(90deg, #7C3AED, #0EA5E9)' }} />
                <div style={{ width: 100, height: 100, borderRadius: 50, background: 'linear-gradient(135deg, #7C3AED, #0EA5E9)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: 36, fontWeight: 800, marginBottom: 16, boxShadow: '0 12px 24px rgba(124,58,237,0.3)' }}>
                  {selectedUser.name.charAt(0)}
                </div>
                <h3 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>{selectedUser.name}</h3>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 24 }}>{selectedUser.email}</p>
                
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--bg-main)', borderRadius: 12, border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Haiil ID</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'monospace' }}>{selectedUser.id}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--bg-main)', borderRadius: 12, border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>App Version</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary-color)' }}>{selectedUser.appVer}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--bg-main)', borderRadius: 12, border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>App Time</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 4 }}><Clock size={12}/> {TIME_SPENT_DATA[selectedUser.id] || selectedUser.timeSpent || '14h 32m'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side - Analytics & Activity */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 20 }}>
                {/* Recharts BarChart for Workout Activity */}
                <div className="card chart-card-premium accent-green" style={{ padding: '24px' }}>
                  <div className="chart-header-premium" style={{ marginBottom: 16 }}>
                    <div className="chart-header-left">
                      <div className="chart-header-icon" style={{ background: '#10B98112', color: '#10B981' }}><Activity size={16} /></div>
                      <div className="chart-header-text"><h4>Workout Duration</h4><p>Last 7 days (minutes)</p></div>
                    </div>
                  </div>
                  <ResponsiveContainer width="100%" height={140}>
                    <BarChart data={profileData?.workoutChart || []} margin={{top:0, right:0, left:-25, bottom:0}}>
                      <XAxis dataKey="d" tick={{fontSize:10, fill:'var(--text-secondary)'}} axisLine={false} tickLine={false} />
                      <YAxis tick={{fontSize:10, fill:'var(--text-secondary)'}} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{fill: 'var(--bg-hover)'}} contentStyle={{background:'var(--bg-card)', border:'1px solid var(--border-color)', borderRadius:8}} />
                      <Bar dataKey="v" fill="#10B981" radius={[4,4,0,0]} barSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                
                {/* LTV Card */}
                <div className="card chart-card-premium accent-multi" style={{ padding: 24, '--chart-accent': '#F59E0B', '--chart-accent-end': '#EF4444', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div className="chart-header-premium" style={{ marginBottom: 20 }}>
                    <div className="chart-header-text"><h4>Marketplace Spend</h4><p>Lifetime Value</p></div>
                  </div>
                  <h2 style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', margin: 0, fontFamily: "'Outfit','Inter',sans-serif" }}>
                    {(profileData && profileData.marketplaceSpend !== undefined) ? profileData.marketplaceSpend.toLocaleString() : '...'} <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>ETB</span>
                  </h2>
                  <div style={{ padding: '8px 12px', background: '#10B98115', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6, width: 'fit-content', marginTop: 16 }}>
                    <ArrowUpRight size={14} color="#10B981"/> <span style={{ fontSize: 12, fontWeight: 700, color: '#10B981' }}>Top 15% of users</span>
                  </div>
                </div>
              </div>
              
              {/* Premium Timeline */}
              <div className="card" style={{ padding: 24 }}>
                <h4 style={{ fontSize: 15, fontWeight: 800, marginBottom: 24, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>Recent Ecosystem Activity</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0, position: 'relative' }}>
                  <div style={{ position: 'absolute', left: 15, top: 10, bottom: 20, width: 2, background: 'var(--border-color)', zIndex: 0 }} />
                  
                  {(profileData?.recentActivity || []).map((item) => {
                    const iconMap = { purchase: ShoppingBag, checkin: CheckCircle2, workout: Activity, nutrition: Utensils };
                    const colorMap = { purchase: '#F59E0B', checkin: '#10B981', workout: '#7C3AED', nutrition: '#0EA5E9' };
                    return {
                      title: item.title,
                      time: item.time,
                      icon: iconMap[item.type] || Activity,
                      color: colorMap[item.type] || '#7C3AED'
                    };
                  }).map((act, i) => {
                    const Icon = act.icon;
                    return (
                      <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 16, position: 'relative', zIndex: 1, paddingBottom: i === 3 ? 0 : 24 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 16, background: 'var(--bg-card)', border: `2px solid ${act.color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: act.color }}>
                          <Icon size={14} />
                        </div>
                        <div style={{ paddingTop: 6 }}>
                          <h5 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px 0' }}>{act.title}</h5>
                          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{act.time}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="page-header" style={{ marginBottom: 0 }}>
            <h2 className="page-title">Mobile App Users (Global Identity)</h2>
            <div className="page-actions">
              <button className="btn-primary" style={{ background: 'var(--bg-hover)', color: 'var(--text-primary)' }}>Force App Update</button>
              <button className="btn-primary" onClick={() => routerNavigate('/notifications')}>
                <Send size={14} style={{ marginRight: 6 }} />Send Global Push
              </button>
            </div>
          </div>
      {/* KPI Stats */}
      <div className="ops-kpi-grid">
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#6D28D912', color: '#6D28D9' }}><Users size={18} /></div>
          <div>
            <p className="ops-kpi-label">Total Users</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="ops-kpi-value">{stats.totalUsers.toLocaleString()}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#10B981', display: 'flex', alignItems: 'center', gap: 2 }}><ArrowUpRight size={11} />{stats.growthPercent}%</span>
            </div>
          </div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#10B98112', color: '#10B981' }}><UserCheck size={18} /></div>
          <div><p className="ops-kpi-label">Active</p><span className="ops-kpi-value">{stats.activeUsers.toLocaleString()}</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><Smartphone size={18} /></div>
          <div><p className="ops-kpi-label">On Latest App</p><span className="ops-kpi-value">{stats.latestAppPercent}%</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#F59E0B12', color: '#F59E0B' }}><TrendingUp size={18} /></div>
          <div><p className="ops-kpi-label">DAU</p><span className="ops-kpi-value">{stats.dau}</span></div>
        </div>
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px', gap: 16 }}>
        <div className="card chart-card chart-card-premium" style={{ padding: '20px 22px', '--chart-accent': '#6D28D9', '--chart-accent-end': '#0EA5E9' }}>
          <div className="chart-header-premium">
            <div className="chart-header-left">
              <div className="chart-header-icon" style={{ background: '#6D28D912', color: '#6D28D9' }}><TrendingUp size={16} /></div>
              <div className="chart-header-text"><h4>User Growth</h4><p>Monthly active users · 2025</p></div>
            </div>
            <div className="period-pills">
              <button className="period-pill">3M</button>
              <button className="period-pill active">YTD</button>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={stats.charts.userGrowth} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
              <defs>
                <linearGradient id="userGrowthGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6D28D9" stopOpacity={0.4} />
                  <stop offset="50%" stopColor="#6D28D9" stopOpacity={0.1} />
                  <stop offset="100%" stopColor="#6D28D9" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.3} />
              <XAxis dataKey="m" tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 600 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 500 }} axisLine={false} tickLine={false} />
              <Tooltip content={<PremiumTooltip />} />
              <Area type="monotone" dataKey="users" name="Users" stroke="#6D28D9" fill="url(#userGrowthGrad)" strokeWidth={2.5} activeDot={<GlowDot fill="#6D28D9" />} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
          <div className="chart-metrics-strip">
            <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#6D28D9' }} /><div><p className="chart-metric-label">Total</p><p className="chart-metric-value">{stats.totalUsers.toLocaleString()}</p></div></div>
            <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#10B981' }} /><div><p className="chart-metric-label">Growth</p><p className="chart-metric-value">+{stats.growthPercent}%</p></div></div>
            <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#F59E0B' }} /><div><p className="chart-metric-label">This Month</p><p className="chart-metric-value">+{stats.thisMonthGrowth}</p></div></div>
          </div>
        </div>

        <div className="card chart-card-premium" style={{ padding: '20px 18px', alignItems: 'center', '--chart-accent': '#7C3AED', '--chart-accent-end': '#10B981' }}>
          <div className="chart-header-premium" style={{ width: '100%' }}>
            <div className="chart-header-text"><h4>Platform Split</h4><p>iOS vs Android</p></div>
          </div>
          <div className="donut-wrapper" style={{ width: '100%' }}>
            <ResponsiveContainer width="100%" height={140}>
              <PieChart>
                <defs>
                  {stats.charts.platformPie.map((d, i) => (
                    <linearGradient key={i} id={`platPie${i}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor={d.color} stopOpacity={1} />
                      <stop offset="100%" stopColor={d.color} stopOpacity={0.7} />
                    </linearGradient>
                  ))}
                </defs>
                <Pie data={stats.charts.platformPie} cx="50%" cy="50%" innerRadius={38} outerRadius={56} dataKey="value" strokeWidth={0} paddingAngle={4} cornerRadius={5}>
                  {stats.charts.platformPie.map((d, i) => <Cell key={i} fill={`url(#platPie${i})`} />)}
                </Pie>
                <Tooltip formatter={v => `${v}%`} contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, fontSize: 12, boxShadow: '0 12px 32px rgba(0,0,0,0.12)' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <p className="donut-center-value">0K</p>
              <p className="donut-center-label">Users</p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', marginTop: 6 }}>
            {stats.charts.platformPie.map(d => (
              <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span className="legend-item-premium"><span className="legend-dot-premium" style={{ background: d.color }} />{d.name}</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>{d.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="card" style={{ padding: '18px 20px' }}>
        <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}>User Registry</h4>
        <table className="admin-table" style={{ marginTop: 0 }}>
          <thead>
            <tr>
              <th>Haiil ID</th>
              <th>User Info</th>
              <th>App Version</th>
              <th>Connected Gym</th>
              <th>Time Spent</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td style={{ fontWeight: 'bold', color: 'var(--primary-color)' }}>{u.id}</td>
                <td>
                  <div style={{ fontWeight: 600 }}>{u.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{u.email}</div>
                </td>
                <td><span style={{ background: u.appVer === 'v2.1.0' ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)', color: u.appVer === 'v2.1.0' ? '#10B981' : '#F59E0B', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold' }}>{u.appVer}</span></td>
                <td>{u.gym}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--text-secondary)' }}>
                    <Clock size={12} />
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{TIME_SPENT_DATA[u.id] || u.timeSpent || '0h 0m'}</span>
                  </div>
                </td>
                <td><span className={`status-badge ${u.status === 'Active' ? 'status-active' : 'status-offline'}`}>{u.status}</span></td>
                <td>
                  <div style={{ display: 'flex', gap: '6px', position: 'relative' }}>
                    <button className="action-btn" onClick={() => toggleSuspend(u.id, u.name)} title={u.status === 'Active' ? "Suspend" : "Reactivate"} style={{ color: u.status === 'Active' ? '#EF4444' : '#10B981' }}>
                      <Ban size={15} />
                    </button>
                    <button className="action-btn" onClick={() => setConfirmModal({ type: 'resetpw', userId: u.id, userName: u.name })} title="Reset Password">
                      <Key size={15} />
                    </button>
                    <div style={{ position: 'relative' }}>
                      <button className="action-btn" onClick={() => setActionMenu(actionMenu === u.id ? null : u.id)}>
                        <MoreVertical size={15} />
                      </button>
                      {actionMenu === u.id && (
                        <>
                          <div style={{ position: 'fixed', inset: 0, zIndex: 98 }} onClick={() => setActionMenu(null)} />
                          <div style={{ position: 'absolute', right: 0, top: '100%', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', padding: 4, minWidth: 160, zIndex: 99 }}>
                            <button onClick={() => { setSelectedUser(u); setActionMenu(null); }} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 12px', border: 'none', background: 'transparent', borderRadius: 8, fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}
                              onMouseEnter={e => e.currentTarget.style.background='var(--bg-hover)'} onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                              <Eye size={13} /> View Profile
                            </button>
                            <button onClick={() => { setConfirmModal({ type: 'resetpw', userId: u.id, userName: u.name }); setActionMenu(null); }} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 12px', border: 'none', background: 'transparent', borderRadius: 8, fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}
                              onMouseEnter={e => e.currentTarget.style.background='var(--bg-hover)'} onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                              <ShieldAlert size={13} /> Reset Password
                            </button>
                            <div style={{ height: 1, background: 'var(--border-color)', margin: '4px 0' }} />
                            <button onClick={() => setConfirmModal({ type: 'delete', userId: u.id, userName: u.name })} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 12px', border: 'none', background: 'transparent', borderRadius: 8, fontSize: 12, fontWeight: 600, color: '#EF4444', cursor: 'pointer' }}
                              onMouseEnter={e => e.currentTarget.style.background='rgba(239,68,68,0.06)'} onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                              <Trash2 size={13} /> Delete User
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
        </>
      )}
      </>
      )}
    </div>
  );
};

export default UsersApp;
