import React, { useState } from 'react';
import {
  ShoppingBag, Cpu, Utensils, Package, Truck, Clock, CheckCircle,
  AlertCircle, XCircle, ChevronRight, Filter, Search, MoreVertical,
  ArrowUpRight, ArrowDownRight, MapPin, Star, Eye, RefreshCw,
  Battery, Wifi, WifiOff, DollarSign, TrendingUp, Users, Calendar
} from 'lucide-react';
import {
  BarChart, Bar, AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis,
  CartesianGrid, PieChart, Pie, Cell
} from 'recharts';

const TABS = [
  { key: 'marketplace', label: 'Marketplace', icon: ShoppingBag, color: '#6D28D9' },
  { key: 'hardware', label: 'Hardware Requests', icon: Cpu, color: '#0EA5E9' },
  { key: 'food', label: 'Food Orders', icon: Utensils, color: '#F59E0B' },
];

// ── Mock Data ──
const marketOrders = [
  { id: 'MKT-2841', product: 'Whey Protein 2kg', buyer: 'Tahir Adem', vendor: 'NutriSupply', amount: '2,450', status: 'delivered', date: '2h ago', qty: 1 },
  { id: 'MKT-2840', product: 'Resistance Bands Set', buyer: 'Meron T.', vendor: 'FitGear', amount: '850', status: 'shipped', date: '4h ago', qty: 2 },
  { id: 'MKT-2839', product: 'Gym Duffle Bag', buyer: 'Yonas B.', vendor: 'HaiilMerch', amount: '1,200', status: 'processing', date: '6h ago', qty: 1 },
  { id: 'MKT-2838', product: 'Smart Watch Pro', buyer: 'Elena G.', vendor: 'HaiilTech', amount: '4,500', status: 'delivered', date: '8h ago', qty: 1 },
  { id: 'MKT-2837', product: 'Creatine Monohydrate', buyer: 'Jack R.', vendor: 'NutriSupply', amount: '980', status: 'cancelled', date: '12h ago', qty: 3 },
  { id: 'MKT-2836', product: 'Lifting Gloves', buyer: 'Sara K.', vendor: 'FitGear', amount: '650', status: 'shipped', date: '1d ago', qty: 1 },
];

const hardwareRequests = [
  { id: 'HW-REQ-041', gym: 'Iron Wolf Fitness', type: 'Smart Door v3', qty: 2, status: 'approved', priority: 'high', date: '1h ago', estimatedDelivery: 'May 12', cost: '18,000' },
  { id: 'HW-REQ-040', gym: 'FitZone Addis', type: 'QR Scanner Module', qty: 4, status: 'pending', priority: 'medium', date: '3h ago', estimatedDelivery: 'May 15', cost: '8,400' },
  { id: 'HW-REQ-039', gym: 'Alpha Gym', type: 'Smart Door v3', qty: 1, status: 'shipped', priority: 'high', date: '1d ago', estimatedDelivery: 'May 8', cost: '9,000' },
  { id: 'HW-REQ-038', gym: 'Power House Gym', type: 'Solenoid Lock Unit', qty: 3, status: 'pending', priority: 'low', date: '2d ago', estimatedDelivery: 'May 20', cost: '4,500' },
  { id: 'HW-REQ-037', gym: 'Haiil Flagship', type: 'Smart Door v3 + Camera', qty: 2, status: 'delivered', priority: 'high', date: '5d ago', estimatedDelivery: 'Delivered', cost: '24,000' },
  { id: 'HW-REQ-036', gym: 'Zenith Fitness', type: 'Controller Board', qty: 1, status: 'rejected', priority: 'low', date: '6d ago', estimatedDelivery: '—', cost: '3,200' },
];

const foodOrders = [
  { id: 'FD-1204', meal: 'Grilled Chicken Salad', customer: 'Tahir Adem', restaurant: 'NutriKitchen', amount: '320', status: 'delivered', time: '25m ago', calories: 420, rating: 4.8 },
  { id: 'FD-1203', meal: 'Protein Power Bowl', customer: 'Meron T.', restaurant: 'GreenBowl', amount: '450', status: 'preparing', time: '10m ago', calories: 580, rating: null },
  { id: 'FD-1202', meal: 'Keto Wrap Combo', customer: 'Yonas B.', restaurant: 'NutriKitchen', amount: '280', status: 'on_the_way', time: '18m ago', calories: 340, rating: null },
  { id: 'FD-1201', meal: 'Smoothie Trio Pack', customer: 'Elena G.', restaurant: 'FitJuice', amount: '520', status: 'delivered', time: '1h ago', calories: 290, rating: 4.5 },
  { id: 'FD-1200', meal: 'Bulking Mega Plate', customer: 'Jack R.', restaurant: 'GreenBowl', amount: '680', status: 'delivered', time: '2h ago', calories: 920, rating: 4.9 },
  { id: 'FD-1199', meal: 'Vegan Protein Box', customer: 'Sara K.', restaurant: 'NutriKitchen', amount: '350', status: 'cancelled', time: '3h ago', calories: 380, rating: null },
];

const mktChartData = [
  { day: 'Mon', orders: 42, revenue: 38000 }, { day: 'Tue', orders: 55, revenue: 52000 },
  { day: 'Wed', orders: 38, revenue: 34000 }, { day: 'Thu', orders: 67, revenue: 61000 },
  { day: 'Fri', orders: 81, revenue: 78000 }, { day: 'Sat', orders: 94, revenue: 89000 },
  { day: 'Sun', orders: 72, revenue: 68000 },
];

const foodChartData = [
  { h: '08', orders: 12 }, { h: '10', orders: 28 }, { h: '12', orders: 65 },
  { h: '14', orders: 48 }, { h: '16', orders: 32 }, { h: '18', orders: 58 },
  { h: '20', orders: 72 }, { h: '22', orders: 35 },
];

const vendorPie = [
  { name: 'NutriSupply', value: 38, color: '#6D28D9' },
  { name: 'FitGear', value: 28, color: '#10B981' },
  { name: 'HaiilMerch', value: 20, color: '#F59E0B' },
  { name: 'HaiilTech', value: 14, color: '#0EA5E9' },
];

const STATUS_MAP = {
  delivered: { bg: '#10B98118', color: '#10B981', label: 'Delivered' },
  shipped: { bg: '#0EA5E918', color: '#0EA5E9', label: 'Shipped' },
  processing: { bg: '#F59E0B18', color: '#F59E0B', label: 'Processing' },
  preparing: { bg: '#F59E0B18', color: '#F59E0B', label: 'Preparing' },
  on_the_way: { bg: '#0EA5E918', color: '#0EA5E9', label: 'On the Way' },
  cancelled: { bg: '#EF444418', color: '#EF4444', label: 'Cancelled' },
  approved: { bg: '#10B98118', color: '#10B981', label: 'Approved' },
  pending: { bg: '#F59E0B18', color: '#F59E0B', label: 'Pending' },
  rejected: { bg: '#EF444418', color: '#EF4444', label: 'Rejected' },
};

const StatusBadge = ({ status }) => {
  const s = STATUS_MAP[status] || { bg: '#9CA3AF18', color: '#9CA3AF', label: status };
  return <span style={{ background: s.bg, color: s.color, padding: '5px 12px', borderRadius: 20, fontSize: 11, fontWeight: 700 }}>{s.label}</span>;
};

const PriorityDot = ({ level }) => {
  const c = level === 'high' ? '#EF4444' : level === 'medium' ? '#F59E0B' : '#9CA3AF';
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600, color: c }}>
    <span style={{ width: 6, height: 6, borderRadius: '50%', background: c }} />{level}
  </span>;
};

const KPIBox = ({ icon: Icon, label, value, trend, trendUp, color }) => (
  <div className="ops-kpi">
    <div className="ops-kpi-icon" style={{ background: `${color}12`, color }}>
      <Icon size={18} />
    </div>
    <div>
      <p className="ops-kpi-label">{label}</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span className="ops-kpi-value">{value}</span>
        {trend && <span style={{ fontSize: 11, fontWeight: 700, color: trendUp ? '#10B981' : '#EF4444', display: 'flex', alignItems: 'center', gap: 2 }}>
          {trendUp ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}{trend}
        </span>}
      </div>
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
          <span className="premium-tooltip-val" style={{ color: p.color }}>{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</span>
        </div>
      ))}
    </div>
  );
};

const GlowDot = ({ cx, cy, fill }) => (
  <g><circle cx={cx} cy={cy} r={8} fill={fill} opacity={0.15} /><circle cx={cx} cy={cy} r={4} fill={fill} stroke="white" strokeWidth={2} /></g>
);

// ── Marketplace Tab ──
const MarketplaceTab = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
    <div className="ops-kpi-grid">
      <KPIBox icon={ShoppingBag} label="Total Orders" value="449" trend="+18%" trendUp color="#6D28D9" />
      <KPIBox icon={DollarSign} label="Revenue (ETB)" value="142,300" trend="+21%" trendUp color="#10B981" />
      <KPIBox icon={Truck} label="In Transit" value="23" trend="" color="#0EA5E9" />
      <KPIBox icon={Package} label="Active Products" value="312" trend="+8" trendUp color="#F59E0B" />
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px', gap: 16 }}>
      <div className="card chart-card chart-card-premium accent-multi" style={{ padding: '20px 22px' }}>
        <div className="chart-header-premium">
          <div className="chart-header-left">
            <div className="chart-header-icon" style={{ background: '#6D28D912', color: '#6D28D9' }}><ShoppingBag size={16} /></div>
            <div className="chart-header-text"><h4>Weekly Sales</h4><p>Orders per day · this week</p></div>
          </div>
          <div className="period-pills">
            <button className="period-pill">D</button>
            <button className="period-pill active">W</button>
            <button className="period-pill">M</button>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={190}>
          <BarChart data={mktChartData} barGap={4} barSize={20}>
            <defs>
              <linearGradient id="mktBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7C3AED" stopOpacity={1} />
                <stop offset="40%" stopColor="#8B5CF6" stopOpacity={0.9} />
                <stop offset="100%" stopColor="#6D28D9" stopOpacity={0.6} />
              </linearGradient>
              <linearGradient id="mktRevGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#10B981" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.3} />
            <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 600 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 500 }} axisLine={false} tickLine={false} />
            <Tooltip content={<PremiumTooltip />} />
            <Bar dataKey="orders" name="Orders" fill="url(#mktBarGrad)" radius={[8, 8, 2, 2]} />
          </BarChart>
        </ResponsiveContainer>
        <div className="chart-metrics-strip">
          <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#7C3AED' }} /><div><p className="chart-metric-label">Total</p><p className="chart-metric-value">449</p></div></div>
          <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#10B981' }} /><div><p className="chart-metric-label">Revenue</p><p className="chart-metric-value">142.3K</p></div></div>
          <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#F59E0B' }} /><div><p className="chart-metric-label">Avg/Day</p><p className="chart-metric-value">64</p></div></div>
        </div>
      </div>
      <div className="card chart-card-premium" style={{ padding: '20px 18px', alignItems: 'center', '--chart-accent': '#6D28D9', '--chart-accent-end': '#F59E0B' }}>
        <div className="chart-header-premium" style={{ width: '100%' }}>
          <div className="chart-header-text"><h4>By Vendor</h4><p>Revenue share</p></div>
        </div>
        <div className="donut-wrapper" style={{ width: '100%' }}>
          <ResponsiveContainer width="100%" height={130}>
            <PieChart>
              <defs>
                {vendorPie.map((d, i) => (
                  <linearGradient key={i} id={`vpie${i}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={d.color} stopOpacity={1} />
                    <stop offset="100%" stopColor={d.color} stopOpacity={0.7} />
                  </linearGradient>
                ))}
              </defs>
              <Pie data={vendorPie} cx="50%" cy="50%" innerRadius={36} outerRadius={54} dataKey="value" strokeWidth={0} paddingAngle={3} cornerRadius={5}>
                {vendorPie.map((d, i) => <Cell key={i} fill={`url(#vpie${i})`} />)}
              </Pie>
              <Tooltip formatter={v => `${v}%`} contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, fontSize: 12, boxShadow: '0 12px 32px rgba(0,0,0,0.12)' }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="donut-center" style={{ top: '45%' }}>
            <p className="donut-center-value">4</p>
            <p className="donut-center-label">Vendors</p>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, width: '100%', marginTop: 6 }}>
          {vendorPie.map(d => (
            <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
              <span className="legend-item-premium"><span className="legend-dot-premium" style={{ background: d.color }} />{d.name}</span>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>{d.value}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
    <div className="card" style={{ padding: '18px 20px' }}>
      <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}>Recent Orders</h4>
      <table className="admin-table" style={{ marginTop: 0 }}>
        <thead><tr><th>Order ID</th><th>Product</th><th>Buyer</th><th>Vendor</th><th>Amount</th><th>Status</th><th>Time</th></tr></thead>
        <tbody>
          {marketOrders.map(o => (
            <tr key={o.id}>
              <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)' }}>{o.id}</td>
              <td style={{ fontWeight: 600, fontSize: 12 }}>{o.product}</td>
              <td style={{ fontSize: 12 }}>{o.buyer}</td>
              <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{o.vendor}</td>
              <td style={{ fontWeight: 700, fontSize: 13 }}>{o.amount} ETB</td>
              <td><StatusBadge status={o.status} /></td>
              <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{o.date}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

// ── Hardware Requests Tab ──
const HardwareTab = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
    <div className="ops-kpi-grid">
      <KPIBox icon={Cpu} label="Total Requests" value="41" trend="+6" trendUp color="#0EA5E9" />
      <KPIBox icon={CheckCircle} label="Approved" value="28" color="#10B981" />
      <KPIBox icon={Clock} label="Pending" value="8" color="#F59E0B" />
      <KPIBox icon={DollarSign} label="Total Cost (ETB)" value="67,100" trend="+12%" trendUp color="#6D28D9" />
    </div>
    <div className="card" style={{ padding: '18px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h4 style={{ fontSize: 13, fontWeight: 700 }}>Hardware Request Queue</h4>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-secondary" style={{ fontSize: 12, padding: '6px 14px' }}><Filter size={12} style={{ marginRight: 4 }} />Filter</button>
        </div>
      </div>
      <table className="admin-table" style={{ marginTop: 0 }}>
        <thead><tr><th>Request ID</th><th>Gym</th><th>Hardware Type</th><th>Qty</th><th>Cost (ETB)</th><th>Priority</th><th>Status</th><th>Est. Delivery</th></tr></thead>
        <tbody>
          {hardwareRequests.map(r => (
            <tr key={r.id}>
              <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)' }}>{r.id}</td>
              <td style={{ fontWeight: 600, fontSize: 12 }}>{r.gym}</td>
              <td style={{ fontSize: 12 }}>{r.type}</td>
              <td style={{ fontSize: 12, fontWeight: 600 }}>{r.qty}</td>
              <td style={{ fontWeight: 700, fontSize: 13 }}>{r.cost}</td>
              <td><PriorityDot level={r.priority} /></td>
              <td><StatusBadge status={r.status} /></td>
              <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.estimatedDelivery}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

// ── Food Orders Tab ──
const FoodTab = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
    <div className="ops-kpi-grid">
      <KPIBox icon={Utensils} label="Today's Orders" value="184" trend="+24%" trendUp color="#F59E0B" />
      <KPIBox icon={DollarSign} label="Revenue (ETB)" value="52,800" trend="+15%" trendUp color="#10B981" />
      <KPIBox icon={Clock} label="Avg Delivery" value="22 min" color="#0EA5E9" />
      <KPIBox icon={Star} label="Avg Rating" value="4.7" color="#6D28D9" />
    </div>
    <div className="card chart-card chart-card-premium accent-amber" style={{ padding: '20px 22px' }}>
      <div className="chart-header-premium">
        <div className="chart-header-left">
          <div className="chart-header-icon" style={{ background: '#F59E0B14', color: '#F59E0B' }}><Utensils size={16} /></div>
          <div className="chart-header-text"><h4>Order Volume by Hour</h4><p>Today's distribution · peak analysis</p></div>
        </div>
        <div className="period-pills">
          <button className="period-pill active">Today</button>
          <button className="period-pill">Week</button>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={200}>
        <AreaChart data={foodChartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
          <defs>
            <linearGradient id="foodGrad2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.4} />
              <stop offset="50%" stopColor="#F59E0B" stopOpacity={0.12} />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.3} />
          <XAxis dataKey="h" tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 600 }} axisLine={false} tickLine={false} tickFormatter={v => `${v}:00`} />
          <YAxis tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 500 }} axisLine={false} tickLine={false} />
          <Tooltip content={<PremiumTooltip />} />
          <Area type="monotone" dataKey="orders" name="Orders" stroke="#F59E0B" fill="url(#foodGrad2)" strokeWidth={2.5} activeDot={<GlowDot fill="#F59E0B" />} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
      <div className="chart-metrics-strip">
        <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#F59E0B' }} /><div><p className="chart-metric-label">Peak Hour</p><p className="chart-metric-value">20:00</p></div></div>
        <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#10B981' }} /><div><p className="chart-metric-label">Peak Orders</p><p className="chart-metric-value">72</p></div></div>
        <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#0EA5E9' }} /><div><p className="chart-metric-label">Avg/Hour</p><p className="chart-metric-value">44</p></div></div>
      </div>
    </div>
    <div className="card" style={{ padding: '18px 20px' }}>
      <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}>Recent Food Orders</h4>
      <table className="admin-table" style={{ marginTop: 0 }}>
        <thead><tr><th>Order ID</th><th>Meal</th><th>Customer</th><th>Restaurant</th><th>Cal</th><th>Amount</th><th>Status</th><th>Rating</th></tr></thead>
        <tbody>
          {foodOrders.map(o => (
            <tr key={o.id}>
              <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)' }}>{o.id}</td>
              <td style={{ fontWeight: 600, fontSize: 12 }}>{o.meal}</td>
              <td style={{ fontSize: 12 }}>{o.customer}</td>
              <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{o.restaurant}</td>
              <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{o.calories}</td>
              <td style={{ fontWeight: 700, fontSize: 13 }}>{o.amount} ETB</td>
              <td><StatusBadge status={o.status} /></td>
              <td>{o.rating ? <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 600, color: '#F59E0B' }}><Star size={11} fill="#F59E0B" />{o.rating}</span> : <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

// ── Main Component ──
const OperationsHub = () => {
  const [activeTab, setActiveTab] = useState('marketplace');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      {/* Tab Bar */}
      <div className="ops-tab-bar">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button key={tab.key} className={`ops-tab ${active ? 'active' : ''}`} onClick={() => setActiveTab(tab.key)}
              style={active ? { '--tab-color': tab.color } : {}}>
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'marketplace' && <MarketplaceTab />}
      {activeTab === 'hardware' && <HardwareTab />}
      {activeTab === 'food' && <FoodTab />}
    </div>
  );
};

export default OperationsHub;
