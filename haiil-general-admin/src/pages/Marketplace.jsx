import React, { useState } from 'react';
import { MoreVertical, ShoppingBag, DollarSign, TrendingUp, Package, ArrowUpRight, Edit2, Snowflake, Trash2, Image as ImageIcon, Check } from 'lucide-react';
import {
  AreaChart, Area, PieChart, Pie, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { useGlobalState } from '../context/GlobalState';
import Modal from '../components/Modal';

// Removed hardcoded data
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

const CATEGORIES = ['Supplements', 'Equipment', 'Apparel', 'Accessories', 'Food', 'Hardware', 'Recovery', 'Access Control', 'Wearables', 'General'];

const Marketplace = () => {
  const { executeAction } = useGlobalState();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [newProduct, setNewProduct] = useState({ name: '', price: '', stock: '', category: 'Supplements', isB2BOnly: false, description: '', vendor: '', sku: '', rating: 4.8, soldCount: 120 });
  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [editingProductId, setEditingProductId] = useState(null);
  const [orders, setOrders] = useState([]);
  const [isOrdersModalOpen, setIsOrdersModalOpen] = useState(false);

  const [analytics, setAnalytics] = useState({
    gmvTrend: [],
    categoryPie: [],
    kpis: { totalMonthlyGMV: 0, growth: 0, platformCommission: 0 }
  });
  
  const [deliveryFee, setDeliveryFee] = useState(500);
  const [isUpdatingFee, setIsUpdatingFee] = useState(false);

  React.useEffect(() => {
    fetchProducts();
    fetchOrders();
    fetchAnalytics();
    
    fetch(`${import.meta.env.VITE_API_URL}/admin/settings/MARKETPLACE_DELIVERY_FEE`)
      .then(res => res.text())
      .then(text => {
        if (text && !isNaN(Number(text))) setDeliveryFee(Number(text));
      })
      .catch(err => console.error('Failed to fetch delivery fee', err));
  }, []);

  const fetchAnalytics = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/market/admin/analytics`);
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
      }
    } catch (err) {
      console.error('Failed to fetch analytics', err);
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/market/orders`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error('Failed to fetch orders', err);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/market/products`);
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      }
    } catch (err) {
      console.error('Failed to fetch products', err);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!newProduct.name || !newProduct.price) return;
    const stockNum = parseInt(newProduct.stock) || 0;
    
    try {
      const url = editingProductId 
        ? `${import.meta.env.VITE_API_URL}/market/admin/products/${editingProductId}` 
        : `${import.meta.env.VITE_API_URL}/market/admin/products`;
      const method = editingProductId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newProduct.name,
          description: newProduct.description,
          price: parseFloat(newProduct.price),
          stock: parseInt(newProduct.stock),
          category: newProduct.category,
          isB2BOnly: newProduct.isB2BOnly,
          rating: parseFloat(newProduct.rating),
          soldCount: parseInt(newProduct.soldCount),
          imageUrls: imagePreview ? [imagePreview] : []
        })
      });

      if (res.ok) {
        fetchProducts();
        closeModal();
      }
    } catch (err) {
      console.error('Failed to save product', err);
    }
  };

  const openEditModal = (p) => {
    setEditingProductId(p.id);
    setNewProduct({
      name: p.title,
      price: p.price.toString(),
      stock: p.stock.toString(),
      category: p.category || 'Supplements',
      isB2BOnly: !!p.isB2BOnly,
      description: p.description || '',
      vendor: p.vendor || '',
      sku: p.sku || '',
      rating: p.rating || 4.8,
      soldCount: p.soldCount || 120
    });
    setImagePreview(p.imageUrls && p.imageUrls.length > 0 ? p.imageUrls[0] : null);
    setImageFile(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingProductId(null);
    setNewProduct({ name: '', price: '', stock: '', category: 'Supplements', isB2BOnly: false, description: '', vendor: '', sku: '', rating: 4.8, soldCount: 120 });
    setImagePreview(null);
    setImageFile(null);
  };

  const handleDeleteProduct = async (id, name) => {
    if (!window.confirm(`Delete ${name}?`)) return;
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/market/admin/products/${id}`, { method: 'DELETE' });
      fetchProducts();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/market/admin/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchOrders();
        window.dispatchEvent(new Event('ordersUpdated'));
      }
    } catch (err) {
      console.error('Failed to update order status', err);
    }
  };

  const pendingOrdersCount = orders.filter(o => o.status === 'Pending').length;

  const handleUpdateDeliveryFee = async () => {
    setIsUpdatingFee(true);
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/admin/settings/MARKETPLACE_DELIVERY_FEE`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: deliveryFee.toString() })
      });
      executeAction('Settings Updated', `Marketplace delivery fee updated to ${deliveryFee} ETB`);
    } catch (err) {
      console.error(err);
      alert('Failed to update delivery fee');
    }
    setIsUpdatingFee(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      <div className="card" style={{ flex: 1 }}>
        <div className="header-actions">
          <h2 className="page-title">E-Commerce & Marketplace Oversight</h2>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-canvas)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '4px 8px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginRight: '8px' }}>Delivery Fee:</span>
              <input 
                type="number" 
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                style={{ width: '60px', padding: '4px', border: 'none', background: 'transparent', fontWeight: 700, outline: 'none' }}
              />
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginLeft: '4px', marginRight: '8px' }}>ETB</span>
              <button 
                onClick={handleUpdateDeliveryFee} 
                disabled={isUpdatingFee}
                style={{ background: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 10px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
              >
                {isUpdatingFee ? 'Saving...' : 'Save'}
              </button>
            </div>
            <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
              <ShoppingBag width={18} height={18} /> Add Product
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="ops-kpi-grid">
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#10B98112', color: '#10B981' }}><DollarSign size={18} /></div>
          <div>
            <p className="ops-kpi-label">Total Monthly GMV</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="ops-kpi-value">${analytics.kpis.totalMonthlyGMV.toLocaleString()}</span>
              {analytics.kpis.growth > 0 && (
                <span style={{ fontSize: 11, fontWeight: 700, color: '#10B981', display: 'flex', alignItems: 'center', gap: 2 }}><ArrowUpRight size={11} />{analytics.kpis.growth}%</span>
              )}
            </div>
          </div>
        </div>
        <div className="ops-kpi" onClick={() => setIsOrdersModalOpen(true)} style={{ cursor: 'pointer' }}>
          <div className="ops-kpi-icon" style={{ background: '#F59E0B12', color: '#F59E0B' }}><Package size={18} /></div>
          <div>
            <p className="ops-kpi-label">Pending Orders</p>
            <span className="ops-kpi-value">{pendingOrdersCount}</span>
          </div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#6D28D912', color: '#6D28D9' }}><TrendingUp size={18} /></div>
          <div>
            <p className="ops-kpi-label">Platform Commission</p>
            <span className="ops-kpi-value">${analytics.kpis.platformCommission.toLocaleString()}</span>
          </div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><ShoppingBag size={18} /></div>
          <div>
            <p className="ops-kpi-label">Active Products</p>
            <span className="ops-kpi-value">{products.filter(p => p.stock > 0).length}</span>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 16 }}>
        <div className="card chart-card chart-card-premium accent-green" style={{ padding: '20px 22px', minWidth: 0, minHeight: 0 }}>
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
            <AreaChart data={analytics.gmvTrend} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
              <defs><linearGradient id="gmvGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10B981" stopOpacity={0.18} /><stop offset="100%" stopColor="#10B981" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid vertical={false} stroke="var(--border-color)" strokeDasharray="3 3" />
              <XAxis dataKey="day" tick={{ fill: 'var(--text-secondary)', fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<PremiumTooltip />} />
              <Area type="monotone" dataKey="gmv" name="GMV" stroke="#10B981" strokeWidth={2.5} fill="url(#gmvGrad)" dot={false} activeDot={<GlowDot fill="#10B981" />} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card" style={{ padding: '20px 18px', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, minHeight: 0 }}>
          <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>By Category</h4>
          <div style={{ position: 'relative' }}>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={analytics.categoryPie} dataKey="value" innerRadius={48} outerRadius={68} paddingAngle={4} stroke="none">
                  {analytics.categoryPie.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip formatter={v => `${v}%`} contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, fontSize: 12, boxShadow: '0 12px 32px rgba(0,0,0,0.12)' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <p className="donut-center-value">{analytics.categoryPie.length}</p>
              <p className="donut-center-label">Categories</p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, width: '100%', marginTop: 4 }}>
            {analytics.categoryPie.map(d => (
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
              <th>Category</th>
              <th>B2B / B2C</th>
              <th>Price</th>
              <th>Stock Level</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td style={{ fontWeight: 600 }}>{p.title}</td>
                <td>{p.category}</td>
                <td>{p.isB2BOnly ? 'B2B Only' : 'Public'}</td>
                <td>${p.price.toFixed(2)}</td>
                <td>{p.stock} units</td>
                <td>
                   <span className={`status-badge ${p.stock > 0 ? 'status-active' : 'status-offline'}`}>{p.stock > 0 ? 'In Stock' : 'Out of Stock'}</span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="action-btn" title="Edit Product" onClick={() => openEditModal(p)}><Edit2 size={15} /></button>
                    <button className="action-btn" title="Delete Product" onClick={() => handleDeleteProduct(p.id, p.title)} style={{ color: '#EF4444' }}><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={closeModal} title="Product Management">
        <h2>{editingProductId ? 'Edit Product' : 'Add New Product'}</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>{editingProductId ? 'Update product details.' : 'Fill out the details to list a new product in the Haiil Marketplace.'}</p>
        <form onSubmit={handleAddProduct} style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: '8px 0' }}>
          {/* Top row: Image + Name/Description */}
          <div style={{ display: 'flex', gap: 20 }}>
            <label style={{ width: 140, height: 140, borderRadius: 20, border: '2px dashed var(--border-color)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: 'var(--bg-main)', flexShrink: 0, overflow: 'hidden', transition: 'all 0.2s ease', position: 'relative' }}>
              {imagePreview ? (
                <>
                  <img src={imagePreview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: 'opacity 0.2s' }} onMouseEnter={e => e.currentTarget.style.opacity = 1} onMouseLeave={e => e.currentTarget.style.opacity = 0}>
                    <span style={{ color: 'white', fontSize: 12, fontWeight: 600 }}>Change Image</span>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--primary-faint)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                    <ImageIcon size={24} color="var(--primary-light)" />
                  </div>
                  <span style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 600 }}>Upload Image</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>PNG, JPG up to 5MB</span>
                </>
              )}
              <input type="file" accept="image/*" onChange={handleImageChange} style={{ display: 'none' }} />
            </label>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>Product Name *</label>
                <input className="input-field" placeholder="e.g. Mass Gainer 5kg" value={newProduct.name} onChange={e => setNewProduct({...newProduct, name: e.target.value})} required style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid var(--border-color)', background: 'var(--bg-main)', fontSize: 14 }} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>Short Description</label>
                <textarea className="input-field" placeholder="Highlight key features..." value={newProduct.description} onChange={e => setNewProduct({...newProduct, description: e.target.value})} style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid var(--border-color)', background: 'var(--bg-main)', fontSize: 14, minHeight: '60px', resize: 'none' }} />
              </div>
            </div>
          </div>

          {/* Price / Stock / Vendor / SKU grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, background: 'var(--bg-hover)', padding: 20, borderRadius: 16, border: '1px solid var(--border-color)' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Price (ETB) *</label>
              <div style={{ position: 'relative' }}>
                <DollarSign size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                <input type="number" step="0.01" className="input-field" placeholder="0.00" value={newProduct.price} onChange={e => setNewProduct({...newProduct, price: e.target.value})} required style={{ padding: '10px 16px 10px 38px', borderRadius: 10, background: 'var(--bg-card)' }} />
              </div>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Initial Stock *</label>
              <div style={{ position: 'relative' }}>
                <Package size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                <input type="number" className="input-field" placeholder="0" value={newProduct.stock} onChange={e => setNewProduct({...newProduct, stock: e.target.value})} required style={{ padding: '10px 16px 10px 38px', borderRadius: 10, background: 'var(--bg-card)' }} />
              </div>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Vendor / Brand</label>
              <input className="input-field" placeholder="e.g. NutriSupply" value={newProduct.vendor} onChange={e => setNewProduct({...newProduct, vendor: e.target.value})} style={{ padding: '10px 16px', borderRadius: 10, background: 'var(--bg-card)' }} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>SKU / Barcode</label>
              <input className="input-field" placeholder="e.g. WP-2KG-001" value={newProduct.sku} onChange={e => setNewProduct({...newProduct, sku: e.target.value})} style={{ padding: '10px 16px', borderRadius: 10, background: 'var(--bg-card)', fontFamily: 'monospace' }} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Rating</label>
              <input type="number" step="0.1" className="input-field" placeholder="e.g. 4.8" value={newProduct.rating} onChange={e => setNewProduct({...newProduct, rating: e.target.value})} style={{ padding: '10px 16px', borderRadius: 10, background: 'var(--bg-card)' }} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Sold Count</label>
              <input type="number" className="input-field" placeholder="e.g. 120" value={newProduct.soldCount} onChange={e => setNewProduct({...newProduct, soldCount: e.target.value})} style={{ padding: '10px 16px', borderRadius: 10, background: 'var(--bg-card)' }} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 20 }}>
            {/* Category dropdown */}
            <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>Category</label>
              <select className="input-field" value={newProduct.category} onChange={e => setNewProduct({...newProduct, category: e.target.value})} style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid var(--border-color)', background: 'var(--bg-main)' }}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            
            {/* B2B toggle */}
            <div className="form-group" style={{ flex: 1, marginBottom: 0, justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', background: newProduct.isB2BOnly ? 'var(--primary-faint)' : 'var(--bg-main)', border: `1px solid ${newProduct.isB2BOnly ? 'var(--primary-color)' : 'var(--border-color)'}`, borderRadius: 12, cursor: 'pointer', transition: 'all 0.2s', margin: 0, height: '43px' }}>
                <input type="checkbox" checked={newProduct.isB2BOnly} onChange={e => setNewProduct({...newProduct, isB2BOnly: e.target.checked})} style={{ width: 18, height: 18, accentColor: 'var(--primary-color)' }} />
                <span style={{ fontSize: 13, fontWeight: 600, color: newProduct.isB2BOnly ? 'var(--primary-light)' : 'var(--text-primary)' }}>B2B Wholesale Only</span>
              </label>
            </div>
          </div>

          <div className="modal-actions" style={{ marginTop: 8, padding: '20px 0 0', borderTop: '1px solid var(--border-color)', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={closeModal} style={{ padding: '10px 24px', fontWeight: 600 }}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={!newProduct.name || !newProduct.price} style={{ padding: '10px 24px', fontWeight: 600 }}>
              {editingProductId ? 'Save Changes' : 'Publish Product'}
            </button>
          </div>
        </form>
      </Modal>
      <Modal isOpen={isOrdersModalOpen} onClose={() => setIsOrdersModalOpen(false)} title="Manage Orders">
        {orders.length === 0 ? (
          <p style={{ color: 'var(--gray-500)', textAlign: 'center', padding: '40px 0' }}>No orders found.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxHeight: '65vh', overflowY: 'auto', paddingRight: 8 }}>
            {orders.map(order => (
              <div key={order.id} style={{ padding: 16, border: '1px solid var(--border-color)', borderRadius: 12, background: 'var(--bg-card)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 800, color: 'var(--text-primary)' }}>Order #{order.id.slice(0,8).toUpperCase()}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>{new Date(order.createdAt).toLocaleDateString()}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--primary-color)' }}>{order.totalAmount.toLocaleString()} ETB</div>
                    <span className={`status-badge ${order.status === 'Pending' ? 'status-offline' : 'status-active'}`}>{order.status}</span>
                  </div>
                </div>
                
                <details style={{ cursor: 'pointer', background: 'var(--bg-main)', padding: '10px 14px', borderRadius: 8, outline: 'none' }}>
                  <summary style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', outline: 'none' }}>View Order Details & Items</summary>
                  <div style={{ marginTop: 12, borderTop: '1px solid var(--border-color)', paddingTop: 12 }}>
                    <div style={{ fontSize: 13, color: 'var(--text-primary)', marginBottom: 16 }}>
                      <div style={{ fontWeight: 700, marginBottom: 4, color: 'var(--text-secondary)' }}>Delivery Info:</div>
                      <div><span style={{fontWeight:600}}>Name:</span> {order.buyerType || 'User'}</div>
                      <div><span style={{fontWeight:600}}>Phone:</span> {order.contactPhone || 'N/A'}</div>
                      <div><span style={{fontWeight:600}}>Address:</span> {order.shippingAddress || 'N/A'}</div>
                    </div>

                    <div style={{ marginBottom: 16 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8, textTransform: 'uppercase' }}>Items:</div>
                      {order.items?.map((item, idx) => (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6, fontWeight: 500 }}>
                          <span style={{ color: 'var(--text-primary)' }}>{item.quantity}x {item.product?.title || 'Unknown Product'}</span>
                          <span style={{ fontWeight: 700 }}>{(item.priceAtPurchase * item.quantity).toLocaleString()} ETB</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </details>

                {order.status === 'Pending' && (
                  <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                    <button className="btn btn-primary" onClick={() => handleUpdateOrderStatus(order.id, 'Delivered')} style={{ padding: '8px 16px', fontSize: 13, fontWeight: 600 }}>
                      Mark as Delivered <Check size={16} style={{marginLeft: 6}} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

    </div>
  );
}

export default Marketplace;

