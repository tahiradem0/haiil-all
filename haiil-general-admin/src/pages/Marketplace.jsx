import React, { useState } from 'react';
import { MoreVertical, ShoppingBag, DollarSign, TrendingUp, Package, ArrowUpRight, Edit2, Snowflake, Trash2 } from 'lucide-react';
import {
  AreaChart, Area, PieChart, Pie, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { useGlobalState } from '../context/GlobalState';
import Modal from '../components/Modal';

const gmvTrend = [
  { day: 'Mon', gmv: 5200 }, { day: 'Tue', gmv: 7800 }, { day: 'Wed', gmv: 6100 },
  { day: 'Thu', gmv: 9200 }, { day: 'Fri', gmv: 8400 }, { day: 'Sat', gmv: 11200 },
  { day: 'Sun', gmv: 8600 },
];
const categoryPie = [
  { name: 'Supplements', value: 38, color: '#7C3AED' },
  { name: 'Equipment', value: 25, color: '#10B981' },
  { name: 'Apparel', value: 22, color: '#0EA5E9' },
  { name: 'Accessories', value: 15, color: '#F59E0B' },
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
          <span className="premium-tooltip-val" style={{ color: p.color }}>{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</span>
        </div>
      ))}
    </div>
  );
};

const GlowDot = ({ cx, cy, fill }) => (
  <g><circle cx={cx} cy={cy} r={8} fill={fill} opacity={0.15} /><circle cx={cx} cy={cy} r={4} fill={fill} stroke="white" strokeWidth={2} /></g>
);

const Marketplace = () => {
  const { products, setProducts, executeAction } = useGlobalState();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: '', price: '', stock: '' });

  const handleAddProduct = (e) => {
    e.preventDefault();
    if (!newProduct.name || !newProduct.price) return;
    const stockNum = parseInt(newProduct.stock) || 0;
    const productObj = {
      id: `PRD-0${products.length + 1}`,
      name: newProduct.name,
      price: parseFloat(newProduct.price),
      stock: stockNum,
      sales: 0,
      status: stockNum > 0 ? 'In Stock' : 'Out of Stock'
    };
    setProducts([...products, productObj]);
    setIsModalOpen(false);
    setNewProduct({ name: '', price: '', stock: '' });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h2 className="page-title">E-Commerce & Marketplace Oversight</h2>
        <div className="page-actions">
          <button className="btn-primary" onClick={() => setIsModalOpen(true)} style={{ background: 'var(--primary-color)' }}>+ Add Product</button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="ops-kpi-grid">
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#10B98112', color: '#10B981' }}><DollarSign size={18} /></div>
          <div>
            <p className="ops-kpi-label">Total Monthly GMV</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="ops-kpi-value">$45,200</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#10B981', display: 'flex', alignItems: 'center', gap: 2 }}><ArrowUpRight size={11} />12%</span>
            </div>
          </div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#F59E0B12', color: '#F59E0B' }}><Package size={18} /></div>
          <div>
            <p className="ops-kpi-label">Pending Orders</p>
            <span className="ops-kpi-value">142</span>
          </div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#6D28D912', color: '#6D28D9' }}><TrendingUp size={18} /></div>
          <div>
            <p className="ops-kpi-label">Platform Commission</p>
            <span className="ops-kpi-value">15%</span>
          </div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><ShoppingBag size={18} /></div>
          <div>
            <p className="ops-kpi-label">Active Products</p>
            <span className="ops-kpi-value">{products.length}</span>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 16 }}>
        <div className="card chart-card chart-card-premium accent-green" style={{ padding: '20px 22px' }}>
          <div className="chart-header-premium">
            <div className="chart-header-left">
              <div className="chart-header-icon" style={{ background: '#10B98112', color: '#10B981' }}><TrendingUp size={16} /></div>
              <div className="chart-header-text"><h4>GMV Trend</h4><p>Gross merchandise value · this week</p></div>
            </div>
            <div className="period-pills">
              <button className="period-pill active">W</button>
              <button className="period-pill">M</button>
              <button className="period-pill">Q</button>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={gmvTrend} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
              <defs>
                <linearGradient id="gmvGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity={0.4} />
                  <stop offset="50%" stopColor="#10B981" stopOpacity={0.1} />
                  <stop offset="100%" stopColor="#10B981" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.3} />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 600 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 500 }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
              <Tooltip content={<PremiumTooltip />} />
              <Area type="monotone" dataKey="gmv" name="GMV ($)" stroke="#10B981" fill="url(#gmvGrad)" strokeWidth={2.5} activeDot={<GlowDot fill="#10B981" />} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
          <div className="chart-metrics-strip">
            <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#10B981' }} /><div><p className="chart-metric-label">This Week</p><p className="chart-metric-value">$56.5K</p></div></div>
            <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#7C3AED' }} /><div><p className="chart-metric-label">Avg/Day</p><p className="chart-metric-value">$8.1K</p></div></div>
            <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#F59E0B' }} /><div><p className="chart-metric-label">Peak</p><p className="chart-metric-value">Sat</p></div></div>
          </div>
        </div>

        <div className="card chart-card-premium" style={{ padding: '20px 18px', alignItems: 'center', '--chart-accent': '#7C3AED', '--chart-accent-end': '#F59E0B' }}>
          <div className="chart-header-premium" style={{ width: '100%' }}>
            <div className="chart-header-text"><h4>By Category</h4><p>Revenue distribution</p></div>
          </div>
          <div className="donut-wrapper" style={{ width: '100%' }}>
            <ResponsiveContainer width="100%" height={140}>
              <PieChart>
                <defs>
                  {categoryPie.map((d, i) => (
                    <linearGradient key={i} id={`catPie${i}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor={d.color} stopOpacity={1} />
                      <stop offset="100%" stopColor={d.color} stopOpacity={0.7} />
                    </linearGradient>
                  ))}
                </defs>
                <Pie data={categoryPie} cx="50%" cy="50%" innerRadius={38} outerRadius={56} dataKey="value" strokeWidth={0} paddingAngle={3} cornerRadius={5}>
                  {categoryPie.map((d, i) => <Cell key={i} fill={`url(#catPie${i})`} />)}
                </Pie>
                <Tooltip formatter={v => `${v}%`} contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, fontSize: 12, boxShadow: '0 12px 32px rgba(0,0,0,0.12)' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <p className="donut-center-value">4</p>
              <p className="donut-center-label">Categories</p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, width: '100%', marginTop: 4 }}>
            {categoryPie.map(d => (
              <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                <span className="legend-item-premium"><span className="legend-dot-premium" style={{ background: d.color }} />{d.name}</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>{d.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="card" style={{ padding: '18px 20px' }}>
        <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}>Product Catalog</h4>
        <table className="admin-table" style={{ marginTop: 0 }}>
          <thead>
            <tr>
              <th>Product Name</th>
              <th>Price</th>
              <th>Stock Level</th>
              <th>Total Sales</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td style={{ fontWeight: 600 }}>{p.name}</td>
                <td>${p.price.toFixed(2)}</td>
                <td>{p.stock} units</td>
                <td>{p.sales.toLocaleString()}</td>
                <td>
                   <span className={`status-badge ${p.status === 'In Stock' ? 'status-active' : p.status === 'Low Stock' ? 'status-pending' : 'status-offline'}`}>{p.status}</span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="action-btn" title="Edit Product" onClick={() => executeAction(`Edit ${p.name}`, 'Loading product details...')}><Edit2 size={15} /></button>
                    <button className="action-btn" title="Freeze Listing" onClick={() => executeAction(`Freeze ${p.name}`, 'Suspending marketplace listing...', 800)}><Snowflake size={15} /></button>
                    <button className="action-btn" title="Delete Product" onClick={() => executeAction(`Delete ${p.name}`, 'Removing from catalog...', 800)} style={{ color: '#EF4444' }}><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Product to Marketplace">
        <form onSubmit={handleAddProduct}>
          <div className="form-group">
            <label>Product Name</label>
            <input type="text" placeholder="e.g. Haiil Dumbbells" value={newProduct.name} onChange={e => setNewProduct({...newProduct, name: e.target.value})} required />
          </div>
          <div className="form-group">
            <label>Price ($)</label>
            <input type="number" step="0.01" placeholder="99.99" value={newProduct.price} onChange={e => setNewProduct({...newProduct, price: e.target.value})} required />
          </div>
          <div className="form-group">
            <label>Initial Stock</label>
            <input type="number" placeholder="100" value={newProduct.stock} onChange={e => setNewProduct({...newProduct, stock: e.target.value})} required />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Add Product</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Marketplace;
