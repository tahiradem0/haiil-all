import React, { useState } from 'react';
import { Utensils, CheckCircle, Clock, MapPin, Search, Star, Edit2, AlertCircle, TrendingUp, DollarSign, Ban, Trash2 } from 'lucide-react';
import { useGlobalState } from '../context/GlobalState';
import { AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';

const orderData = [
  { time: '10:00', orders: 12 }, { time: '11:00', orders: 25 }, { time: '12:00', orders: 48 },
  { time: '13:00', orders: 62 }, { time: '14:00', orders: 35 }, { time: '15:00', orders: 18 },
  { time: '16:00', orders: 22 },
];

const PremiumTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="premium-tooltip">
      <p className="premium-tooltip-label">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="premium-tooltip-row">
          <span className="premium-tooltip-dot" style={{ background: p.color }} />
          <span className="premium-tooltip-name">{p.name}</span>
          <span className="premium-tooltip-val" style={{ color: p.color }}>{p.value} Orders</span>
        </div>
      ))}
    </div>
  );
};

const GlowDot = ({ cx, cy, fill }) => (
  <g><circle cx={cx} cy={cy} r={8} fill={fill} opacity={0.15} /><circle cx={cx} cy={cy} r={4} fill={fill} stroke="white" strokeWidth={2} /></g>
);

const FoodDelivery = () => {
  const { restaurants, executeAction } = useGlobalState();
  const [activeTab, setActiveTab] = useState('kitchens');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h2 className="page-title">Food Delivery Hub</h2>
        <div className="page-actions">
          <button className="btn-primary" onClick={() => executeAction('Onboard New Kitchen', 'Provisioning vendor API keys...')} style={{ background: 'var(--primary-color)' }}>+ Onboard Kitchen</button>
        </div>
      </div>

      <div className="ops-kpi-grid">
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><Utensils size={18} /></div>
          <div><p className="ops-kpi-label">Active Kitchens</p><span className="ops-kpi-value">{restaurants.length}</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#10B98112', color: '#10B981' }}><DollarSign size={18} /></div>
          <div><p className="ops-kpi-label">Daily GMV (Food)</p><span className="ops-kpi-value">42.5K ETB</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#F59E0B12', color: '#F59E0B' }}><Clock size={18} /></div>
          <div><p className="ops-kpi-label">Avg Delivery Time</p><span className="ops-kpi-value">38 mins</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#7C3AED12', color: '#7C3AED' }}><TrendingUp size={18} /></div>
          <div><p className="ops-kpi-label">Total Orders Today</p><span className="ops-kpi-value">222</span></div>
        </div>
      </div>

      <div className="card chart-card-premium" style={{ padding: '24px', '--chart-accent': '#0EA5E9', '--chart-accent-end': '#10B981' }}>
        <div className="chart-header-premium" style={{ marginBottom: 16 }}>
          <div className="chart-header-left">
            <div className="chart-header-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><TrendingUp size={16} /></div>
            <div className="chart-header-text"><h4>Order Volume (Today)</h4><p>Real-time delivery requests</p></div>
          </div>
        </div>
        <div style={{ width: '100%', height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={orderData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="orderGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0EA5E9" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#0EA5E9" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.3} />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 600 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 500 }} axisLine={false} tickLine={false} />
              <Tooltip content={<PremiumTooltip />} />
              <Area type="monotone" dataKey="orders" name="Orders" stroke="#0EA5E9" fill="url(#orderGrad)" strokeWidth={3} activeDot={<GlowDot fill="#0EA5E9" />} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card" style={{ padding: '20px 24px' }}>
        <div style={{ display: 'flex', gap: 24, borderBottom: '1px solid var(--border-color)', marginBottom: 20 }}>
          <button style={{ background: 'transparent', border: 'none', borderBottom: activeTab === 'kitchens' ? '2px solid var(--primary-color)' : '2px solid transparent', color: activeTab === 'kitchens' ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: 700, padding: '0 0 12px 0', fontSize: 14, cursor: 'pointer' }} onClick={() => setActiveTab('kitchens')}>Active Kitchens</button>
          <button style={{ background: 'transparent', border: 'none', borderBottom: activeTab === 'menu' ? '2px solid var(--primary-color)' : '2px solid transparent', color: activeTab === 'menu' ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: 700, padding: '0 0 12px 0', fontSize: 14, cursor: 'pointer' }} onClick={() => setActiveTab('menu')}>Macro Approval Logs</button>
        </div>

        {activeTab === 'kitchens' && (
          <table className="admin-table" style={{ marginTop: 0 }}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Restaurant Info</th>
                <th>Location</th>
                <th>Rating</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {restaurants.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 700, color: 'var(--primary-color)' }}>{r.id}</td>
                  <td>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{r.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{r.cuisine || 'Healthy Food'}</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}><MapPin size={12} /> {r.location}</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, color: '#F59E0B' }}><Star size={12} fill="#F59E0B" /> {r.rating}</div>
                  </td>
                  <td><span className={`status-badge ${r.status === 'Active' ? 'status-active' : 'status-offline'}`}>{r.status}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="action-btn" title="Edit Kitchen" onClick={() => executeAction(`Edit ${r.name}`, 'Loading restaurant profile...')}><Edit2 size={15} /></button>
                      <button className="action-btn" title="Suspend Kitchen" onClick={() => executeAction(`Suspend ${r.name}`, 'Pausing vendor orders...', 800)}><Ban size={15} /></button>
                      <button className="action-btn" title="Remove Kitchen" onClick={() => executeAction(`Delete ${r.name}`, 'Removing from Food Hub...', 800)} style={{ color: '#EF4444' }}><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'menu' && (
          <table className="admin-table" style={{ marginTop: 0 }}>
            <thead>
              <tr>
                <th>Meal Item</th>
                <th>Restaurant</th>
                <th>Claimed Macros</th>
                <th>Admin Verification</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {[
                { name: 'Grilled Chicken Salad', rest: 'FitBite', macros: 'P:45g C:12g F:10g', status: 'Pending Review' },
                { name: 'Vegan Protein Bowl', rest: 'Green Roots', macros: 'P:30g C:45g F:15g', status: 'Verified' },
                { name: 'Keto Beef Wrap', rest: 'FitBite', macros: 'P:40g C:5g F:25g', status: 'Rejected (Fat too high)' },
              ].map((m, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{m.name}</td>
                  <td style={{ fontSize: 13 }}>{m.rest}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-secondary)' }}>{m.macros}</td>
                  <td>
                    <span className={`status-badge ${m.status === 'Verified' ? 'status-active' : m.status.includes('Rejected') ? 'status-offline' : 'status-pending'}`}>
                      {m.status}
                    </span>
                  </td>
                  <td>
                    <button className="action-btn" title="Review Macros" onClick={() => executeAction(`Review ${m.name}`, 'Fetching nutrition models...')}><AlertCircle size={15} color="var(--primary-color)" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default FoodDelivery;
