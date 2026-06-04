import React, { useState } from 'react';
import { MoreVertical, ShoppingBag, DollarSign, TrendingUp, Package, ArrowUpRight, Edit2, Snowflake, Trash2, Image as ImageIcon } from 'lucide-react';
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

const CATEGORIES = ['Supplements', 'Equipment', 'Apparel', 'Accessories', 'Food', 'Hardware', 'Recovery', 'Access Control', 'Wearables', 'General'];

const Marketplace = () => {
  const { executeAction } = useGlobalState();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [newProduct, setNewProduct] = useState({ name: '', price: '', stock: '', category: 'Supplements', isB2BOnly: false, description: '', vendor: '', sku: '' });
  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [editingProductId, setEditingProductId] = useState(null);
  const [orders, setOrders] = useState([]);
  const [isOrdersModalOpen, setIsOrdersModalOpen] = useState(false);

  React.useEffect(() => {
    fetchProducts();
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const res = await fetch('http://localhost:4000/market/orders');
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
      const res = await fetch('http://localhost:4000/market/products');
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
        ? `http://localhost:4000/market/admin/products/${editingProductId}` 
        : 'http://localhost:4000/market/admin/products';
      const method = editingProductId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newProduct.name,
          description: newProduct.description,
          price: parseFloat(newProduct.price),
          stock: stockNum,
          category: newProduct.category || 'General',
          isB2BOnly: newProduct.isB2BOnly,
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
      sku: p.sku || ''
    });
    setImagePreview(p.imageUrls && p.imageUrls.length > 0 ? p.imageUrls[0] : null);
    setImageFile(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingProductId(null);
    setNewProduct({ name: '', price: '', stock: '', category: 'Supplements', isB2BOnly: false, description: '', vendor: '', sku: '' });
    setImagePreview(null);
    setImageFile(null);
  };

  const handleDeleteProduct = async (id, name) => {
    if (!window.confirm(`Delete ${name}?`)) return;
    try {
      await fetch(`http://localhost:4000/market/admin/products/${id}`, { method: 'DELETE' });
      fetchProducts();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      await fetch(`http://localhost:4000/market/admin/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      fetchOrders();
    } catch (err) {
      console.error('Failed to update order status', err);
    }
  };

  const pendingOrdersCount = orders.filter(o => o.status === 'Pending').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h2 className="page-title">E-Commerce & Marketplace Oversight</h2>
        <div className="page-actions">
          <button className="btn-primary" onClick={() => { closeModal(); setIsModalOpen(true); }} style={{ background: 'var(--primary-color)' }}>+ Add Product</button>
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
              <defs><linearGradient id="gmvGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10B981" stopOpacity={0.18} /><stop offset="100%" stopColor="#10B981" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid vertical={false} stroke="var(--border-color)" strokeDasharray="3 3" />
              <XAxis dataKey="day" tick={{ fill: 'var(--text-secondary)', fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<PremiumTooltip />} />
              <Area type="monotone" dataKey="gmv" name="GMV" stroke="#10B981" strokeWidth={2.5} fill="url(#gmvGrad)" dot={false} activeDot={<GlowDot fill="#10B981" />} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card" style={{ padding: '20px 18px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>By Category</h4>
          <div style={{ position: 'relative' }}>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={categoryPie} dataKey="value" innerRadius={48} outerRadius={68} paddingAngle={4} stroke="none">
                  {categoryPie.map((d, i) => <Cell key={i} fill={d.color} />)}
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
        <form onSubmit={handleAddProduct} style={{ display: 'flex', gap: 24 }}>
          {/* Top row: Image + Name/Description */}
          <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
            <label style={{ width: 120, height: 120, borderRadius: 16, border: '2px dashed var(--border-color)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: 'var(--bg-hover)', flexShrink: 0, overflow: 'hidden', transition: 'border-color 0.2s' }}>
              {imagePreview ? (
                <img src={imagePreview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <>
                  <ImageIcon size={24} color="var(--text-secondary)" />
                  <span style={{ fontSize: 11, color: 'var(--primary-color)', marginTop: 4, fontWeight: 600 }}>Upload Image</span>
                </>
              )}
              <input type="file" accept="image/*" onChange={handleImageChange} style={{ display: 'none' }} />
            </label>
            <div style={{ flex: 1 }}>
              <div className="form-group" style={{ marginBottom: 8 }}>
                <label>Product Name *</label>
                <input placeholder="e.g. Mass Gainer 5kg" value={newProduct.name} onChange={e => setNewProduct({...newProduct, name: e.target.value})} required />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Description</label>
                <input placeholder="Short description..." value={newProduct.description} onChange={e => setNewProduct({...newProduct, description: e.target.value})} />
              </div>
            </div>
          </div>

          {/* Price / Stock / Vendor / SKU grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label>Price (ETB) *</label>
              <input type="number" step="0.01" placeholder="e.g. 850" value={newProduct.price} onChange={e => setNewProduct({...newProduct, price: e.target.value})} required />
            </div>
            <div className="form-group">
              <label>Initial Stock *</label>
              <input type="number" placeholder="e.g. 100" value={newProduct.stock} onChange={e => setNewProduct({...newProduct, stock: e.target.value})} required />
            </div>
            <div className="form-group">
              <label>Vendor</label>
              <input placeholder="e.g. NutriSupply" value={newProduct.vendor} onChange={e => setNewProduct({...newProduct, vendor: e.target.value})} />
            </div>
            <div className="form-group">
              <label>SKU</label>
              <input placeholder="e.g. WP-2KG-001" value={newProduct.sku} onChange={e => setNewProduct({...newProduct, sku: e.target.value})} />
            </div>
          </div>

          {/* Category dropdown */}
          <div className="form-group" style={{ marginTop: 4 }}>
            <label>Category</label>
            <select value={newProduct.category} onChange={e => setNewProduct({...newProduct, category: e.target.value})}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* B2B toggle */}
          <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}>
            <input type="checkbox" checked={newProduct.isB2BOnly} onChange={e => setNewProduct({...newProduct, isB2BOnly: e.target.checked})} id="b2b-modal" />
            <label htmlFor="b2b-modal" style={{ margin: 0, fontWeight: 500 }}>B2B Wholesale Only (Hide from public store)</label>
          </div>

          <div className="modal-actions" style={{ marginTop: 24, padding: 0, justifyContent: 'flex-start' }}>
            <button type="button" className="btn-secondary" onClick={closeModal}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={!newProduct.name || !newProduct.price}>
              {editingProductId ? 'Update Product' : 'List Product'}
            </button>
          </div>
        </form>
      </Modal>
      <Modal isOpen={isOrdersModalOpen} onClose={() => setIsOrdersModalOpen(false)} title="Customer Orders">
        <h2 style={{ marginBottom: 20 }}>Manage Orders</h2>
        {orders.length === 0 ? (
          <p style={{ color: 'var(--gray-500)', textAlign: 'center', padding: '40px 0' }}>No orders found.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {orders.map(order => (
              <div key={order.id} style={{ padding: 16, border: '1px solid var(--gray-200)', borderRadius: 'var(--radius)', background: 'var(--gray-50)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>Order ID: {order.id.slice(0,8).toUpperCase()}</div>
                    <div style={{ fontSize: 13, color: 'var(--gray-500)' }}>Date: {new Date(order.createdAt).toLocaleDateString()}</div>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>{order.totalAmount.toLocaleString()} ETB</div>
                </div>
                
                <div style={{ fontSize: 14, color: 'var(--gray-700)', marginBottom: 16 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>Delivery Info:</div>
                  <div>Name: {order.buyerType || 'User'}</div>
                  <div>Phone: {order.contactPhone || 'N/A'}</div>
                  <div>Address: {order.shippingAddress || 'N/A'}</div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gray-500)', marginBottom: 8, textTransform: 'uppercase' }}>Items:</div>
                  {order.items?.map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4 }}>
                      <span>{item.quantity}x {item.product?.title || 'Unknown Product'}</span>
                      <span>{(item.priceAtPurchase * item.quantity).toLocaleString()} ETB</span>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderTop: '1px solid var(--gray-200)', paddingTop: 16 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--gray-600)' }}>Status:</span>
                  <span className={`status-badge ${order.status === 'Pending' ? 'status-offline' : 'status-active'}`}>{order.status}</span>
                  
                  <div style={{ flex: 1 }} />
                  
                  {order.status === 'Pending' && (
                    <button className="btn btn-primary" onClick={() => handleUpdateOrderStatus(order.id, 'Delivered')} style={{ padding: '6px 12px', fontSize: 13 }}>
                      Mark Delivered
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

    </div>
  );
}

export default Marketplace;
