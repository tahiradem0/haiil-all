import React, { useCallback, useEffect, useState } from 'react';
import {
  ShoppingBag, DollarSign, Package, TrendingUp, Plus, Edit2, Trash2, Upload, MapPin, Phone, ArrowRight,
} from 'lucide-react';
import {
  AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell,
} from 'recharts';
import {
  PageHeader, SegmentedTabs, MetricCard, StatusPill, SearchField, ModalDialog, EmptyState, ChartTooltip, OrderItemsPreview,
} from '../components/AdminPrimitives';
import { useGlobalState } from '../context/GlobalState';
import { apiRequest, formatNumber } from '../utils/api';

const CATEGORIES = ['Supplements', 'Gear & Apparel', 'B2B Equipment', 'Accessories'];
const MARKET_FLOW = ['Pending', 'Paid', 'Processing', 'Shipped', 'Delivered'];

const Marketplace = () => {
  const { notify } = useGlobalState();
  const [tab, setTab] = useState('catalog');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [analytics, setAnalytics] = useState({ gmvTrend: [], categoryPie: [], kpis: { totalMonthlyGMV: 0, platformCommission: 0, growth: 0 } });
  const [deliveryFee, setDeliveryFee] = useState('100');
  const [savingFee, setSavingFee] = useState(false);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [form, setForm] = useState({
    name: '',
    price: '',
    stock: '',
    category: 'Supplements',
    isB2BOnly: false,
    description: '',
    vendor: '',
    sku: '',
    rating: '4.8',
    soldCount: '0',
  });

  const loadAll = useCallback(async () => {
    try {
      const [prods, ords, stats, fee] = await Promise.all([
        apiRequest('/market/products').catch(() => []),
        apiRequest('/market/orders').catch(() => []),
        apiRequest('/market/admin/analytics').catch(() => null),
        apiRequest('/admin/settings/MARKETPLACE_DELIVERY_FEE').catch(() => null),
      ]);
      setProducts(Array.isArray(prods) ? prods : []);
      setOrders(Array.isArray(ords) ? ords : []);
      if (stats?.kpis) setAnalytics(stats);
      if (fee !== null && !Number.isNaN(Number(fee))) setDeliveryFee(String(fee));
    } catch (err) {
      notify(err.message || 'Failed to load marketplace', 'error');
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      name: '', price: '', stock: '', category: 'Supplements', isB2BOnly: false,
      description: '', vendor: '', sku: '', rating: '4.8', soldCount: '0',
    });
    setImagePreview(null);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      name: p.title || '',
      price: String(p.price ?? ''),
      stock: String(p.stock ?? ''),
      category: p.category || 'Supplements',
      isB2BOnly: Boolean(p.isB2BOnly),
      description: p.description || '',
      vendor: p.vendor || '',
      sku: p.sku || '',
      rating: String(p.rating ?? 4.8),
      soldCount: String(p.soldCount ?? 0),
    });
    setImagePreview(p.imageUrls?.[0] || null);
    setModalOpen(true);
  };

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const saveProduct = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.price) return;
    try {
      const path = editingId ? `/market/admin/products/${editingId}` : '/market/admin/products';
      await apiRequest(path, {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.name.trim(),
          description: form.description,
          price: parseFloat(form.price),
          stock: parseInt(form.stock, 10) || 0,
          category: form.category,
          isB2BOnly: form.isB2BOnly,
          rating: parseFloat(form.rating) || 4.8,
          soldCount: parseInt(form.soldCount, 10) || 0,
          imageUrls: imagePreview ? [imagePreview] : [],
        }),
      });
      setModalOpen(false);
      notify(editingId ? 'Product updated' : 'Product added');
      loadAll();
    } catch (err) {
      notify(err.message || 'Failed to save product', 'error');
    }
  };

  const deleteProduct = async (id, title) => {
    if (!window.confirm(`Delete "${title}"?`)) return;
    try {
      await apiRequest(`/market/admin/products/${id}`, { method: 'DELETE' });
      notify('Product deleted');
      loadAll();
    } catch (err) {
      notify(err.message || 'Failed to delete product', 'error');
    }
  };

  const updateOrderStatus = async (orderId, status) => {
    try {
      await apiRequest(`/market/admin/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      setSelectedOrder((prev) => (prev && prev.id === orderId ? { ...prev, status } : prev));
      window.dispatchEvent(new Event('ordersUpdated'));
      notify(`Order marked ${status}`);
    } catch (err) {
      notify(err.message || 'Failed to update order status', 'error');
    }
  };

  const saveDeliveryFee = async () => {
    setSavingFee(true);
    try {
      await apiRequest('/admin/settings/MARKETPLACE_DELIVERY_FEE', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: String(deliveryFee) }),
      });
      notify(`Delivery fee saved (${deliveryFee} ETB)`);
    } catch (err) {
      notify(err.message || 'Failed to update delivery fee', 'error');
    } finally {
      setSavingFee(false);
    }
  };

  const pendingOrdersCount = orders.filter((o) => o.status !== 'Delivered').length;
  const filteredProducts = products.filter((p) => {
    const q = search.toLowerCase();
    return !q || String(p.title || '').toLowerCase().includes(q) || String(p.category || '').toLowerCase().includes(q);
  });
  const filteredOrders = orders.filter((o) => {
    const q = search.toLowerCase();
    return (
      !q ||
      String(o.id || '').toLowerCase().includes(q) ||
      String(o.customerName || o.buyerId || '').toLowerCase().includes(q) ||
      String(o.contactPhone || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="page-wrap">
      <PageHeader
        title="Marketplace & Orders"
        subtitle="Manage catalog inventory, delivery fees, Chapa checkout orders, and GMV analytics."
        actions={
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, padding: '4px 6px 4px 10px' }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Delivery (ETB):</span>
              <input
                type="number"
                min="0"
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                style={{ width: 64, border: 'none', background: 'transparent', color: 'var(--text-primary)', fontWeight: 700, outline: 'none' }}
              />
              <button type="button" className="btn btn-secondary btn-sm" onClick={saveDeliveryFee} disabled={savingFee}>
                {savingFee ? 'Saving...' : 'Save'}
              </button>
            </div>
            <button type="button" className="btn btn-primary" onClick={openAdd}>
              <Plus size={15} />
              <span>Add Product</span>
            </button>
          </>
        }
      />

      <div className="metrics-grid">
        <MetricCard label="Monthly GMV" value={`${formatNumber(analytics.kpis?.totalMonthlyGMV)} ETB`} icon={DollarSign} />
        <MetricCard label="Pending Orders" value={formatNumber(pendingOrdersCount)} sub={`${formatNumber(orders.length)} total orders`} icon={Package} />
        <MetricCard label="Platform Commission" value={`${formatNumber(analytics.kpis?.platformCommission)} ETB`} icon={TrendingUp} />
        <MetricCard label="Active Products" value={formatNumber(products.filter((p) => p.stock > 0).length)} sub={`${formatNumber(products.length)} total SKUs`} icon={ShoppingBag} />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <SegmentedTabs
          active={tab}
          onChange={setTab}
          tabs={[
            { key: 'catalog', label: `Catalog (${products.length})`, icon: ShoppingBag },
            { key: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { key: 'analytics', label: 'Analytics', icon: TrendingUp },
          ]}
        />
        {tab !== 'analytics' && (
          <SearchField value={search} onChange={setSearch} placeholder={tab === 'catalog' ? 'Search products...' : 'Search customer, phone, or order...'} />
        )}
      </div>

      {tab === 'catalog' && (
        <div className="surface card-pad">
          {filteredProducts.length === 0 ? (
            <EmptyState icon={ShoppingBag} title="No products in catalog" subtitle="Add a supplement, apparel item, or B2B equipment SKU." />
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Channel</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {p.imageUrls?.[0] ? (
                            <img src={p.imageUrls[0]} alt="" style={{ width: 34, height: 34, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border)' }} />
                          ) : (
                            <div style={{ width: 34, height: 34, borderRadius: 8, background: 'var(--bg-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <ShoppingBag size={14} color="var(--text-tertiary)" />
                            </div>
                          )}
                          <span style={{ fontWeight: 600 }}>{p.title}</span>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>{p.category}</td>
                      <td>{p.isB2BOnly ? 'B2B Gyms' : 'Public'}</td>
                      <td className="tabular" style={{ fontWeight: 600 }}>{formatNumber(p.price)} ETB</td>
                      <td className="tabular">{p.stock} units</td>
                      <td><StatusPill status={p.stock > 0 ? 'In Stock' : 'Out of Stock'} tone={p.stock > 0 ? 'ok' : 'danger'} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="icon-btn" onClick={() => openEdit(p)} title="Edit">
                            <Edit2 size={14} />
                          </button>
                          <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={() => deleteProduct(p.id, p.title)} title="Delete">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="surface card-pad">
          {filteredOrders.length === 0 ? (
            <EmptyState icon={Package} title="No customer orders yet" subtitle="Completed Marketplace checkouts appear here." />
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Phone & Address</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((o) => (
                    <tr
                      key={o.id}
                      className="clickable-row"
                      onClick={() => setSelectedOrder(o)}
                    >
                      <td className="tabular" style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        #{String(o.id).slice(0, 8).toUpperCase()}
                      </td>
                      <td style={{ fontWeight: 600 }}>{o.customerName || o.buyerId || 'Guest'}</td>
                      <td>
                        <div>{o.contactPhone || '—'}</div>
                        {o.shippingAddress && <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{o.shippingAddress}</div>}
                      </td>
                      <td>
                        <OrderItemsPreview
                          items={o.items}
                          getName={(it) => it.product?.title || 'Item'}
                          onOpen={() => setSelectedOrder(o)}
                        />
                      </td>
                      <td className="tabular" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{formatNumber(o.totalAmount)} ETB</td>
                      <td style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <StatusPill status={o.status} />
                          <select
                            className="input"
                            style={{ width: 120, padding: '5px 8px', fontSize: 12 }}
                            value={o.status}
                            onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                          >
                            {MARKET_FLOW.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'analytics' && (
        <div className="grid-chart-aside">
          <div className="surface card-pad">
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>GMV Trend</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>Gross merchandise volume</div>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={analytics.gmvTrend || []} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip suffix=" ETB" />} />
                <Area type="monotone" dataKey="gmv" name="GMV" stroke="var(--text-primary)" fill="var(--bg-hover)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="surface card-pad">
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Sales by Category</div>
            <ResponsiveContainer width="100%" height={170}>
              <PieChart>
                <Pie data={analytics.categoryPie || []} dataKey="value" innerRadius={42} outerRadius={64} paddingAngle={3} stroke="none">
                  {(analytics.categoryPie || []).map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip content={<ChartTooltip suffix="%" />} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
              {(analytics.categoryPie || []).map((d) => (
                <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: d.color }} />
                    {d.name}
                  </span>
                  <span className="tabular" style={{ fontWeight: 600 }}>{d.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ModalDialog isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Product' : 'Add Product'} maxWidth={560}>
        <form onSubmit={saveProduct} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <label
              style={{
                width: 96,
                height: 96,
                borderRadius: 12,
                border: '1px dashed var(--border-strong)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                overflow: 'hidden',
                flexShrink: 0,
                background: 'var(--bg-subtle)',
              }}
            >
              {imagePreview ? (
                <img src={imagePreview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <>
                  <Upload size={18} color="var(--text-secondary)" />
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>Image</span>
                </>
              )}
              <input type="file" accept="image/*" onChange={handleImageFile} style={{ display: 'none' }} />
            </label>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label className="field-label">Product Name *</label>
                <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label className="field-label">Category</label>
                <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="field-label">Price (ETB) *</label>
              <input type="number" step="0.01" className="input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
            </div>
            <div>
              <label className="field-label">Stock Quantity *</label>
              <input type="number" className="input" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required />
            </div>
          </div>

          <div>
            <label className="field-label">Description</label>
            <textarea className="input" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
            <input type="checkbox" checked={form.isB2BOnly} onChange={(e) => setForm({ ...form, isB2BOnly: e.target.checked })} />
            <span>Restrict to B2B Gym Owners only</span>
          </label>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editingId ? 'Save Changes' : 'Create Product'}</button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Order #${String(selectedOrder.id).slice(0, 8).toUpperCase()}` : ''}
        subtitle={selectedOrder?.createdAt ? `Placed ${new Date(selectedOrder.createdAt).toLocaleString()}` : undefined}
        maxWidth={620}
      >
        {selectedOrder && (() => {
          const items = Array.isArray(selectedOrder.items) ? selectedOrder.items : [];
          const itemsSubtotal = items.reduce(
            (sum, it) => sum + Number(it.priceAtPurchase ?? it.product?.price ?? 0) * Number(it.quantity || 1),
            0,
          );
          const deliveryEst = Math.max(0, Number(selectedOrder.totalAmount || 0) - itemsSubtotal);
          const idx = MARKET_FLOW.indexOf(selectedOrder.status);
          const nextStatus = idx >= 0 && idx < MARKET_FLOW.length - 1 ? MARKET_FLOW[idx + 1] : null;

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <StatusPill status={selectedOrder.status} />
                  <span className="pill pill-neutral">{selectedOrder.buyerType || 'User'}</span>
                  {selectedOrder.referralCode && (
                    <span className="pill pill-info">Ref: {selectedOrder.referralCode}</span>
                  )}
                </div>
              </div>

              <div className="order-step-track">
                {MARKET_FLOW.map((step, i) => (
                  <button
                    key={step}
                    type="button"
                    className={`order-step-btn ${selectedOrder.status === step ? 'current' : idx > i ? 'done' : ''}`}
                    onClick={() => updateOrderStatus(selectedOrder.id, step)}
                  >
                    {step}
                  </button>
                ))}
              </div>

              <div className="order-info-grid">
                <div className="order-info-tile">
                  <div className="order-info-k" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Phone size={11} /> Buyer
                  </div>
                  <div className="order-info-v">{selectedOrder.customerName || selectedOrder.buyerId || 'Guest'}</div>
                  {selectedOrder.contactPhone && (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{selectedOrder.contactPhone}</div>
                  )}
                </div>

                <div className="order-info-tile">
                  <div className="order-info-k" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={11} /> Shipping Address
                  </div>
                  <div className="order-info-v">{selectedOrder.shippingAddress || 'Addis Ababa'}</div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)', marginBottom: 8 }}>
                  Purchased Products ({items.length})
                </div>
                <div className="receipt-list">
                  {items.length === 0 ? (
                    <div style={{ padding: 18, textAlign: 'center', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      No items found in this order.
                    </div>
                  ) : (
                    items.map((it, i) => {
                      const unit = Number(it.priceAtPurchase ?? it.product?.price ?? 0);
                      const qty = Number(it.quantity || 1);
                      const img = it.product?.imageUrls?.[0];
                      return (
                        <div key={it.id || i} className="receipt-row">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                            <span className="receipt-qty">{qty}×</span>
                            {img && (
                              <img
                                src={img}
                                alt=""
                                style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover', flexShrink: 0, border: '1px solid var(--border)' }}
                              />
                            )}
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                                {it.product?.title || 'Product'}
                              </div>
                              {it.product?.category && (
                                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                                  {it.product.category}
                                </div>
                              )}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div className="tabular" style={{ fontSize: 13.5, fontWeight: 700 }}>
                              {formatNumber(unit * qty)} ETB
                            </div>
                            {qty > 1 && (
                              <div className="tabular" style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                                {formatNumber(unit)} ea
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="receipt-summary">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  <span>Items Subtotal</span>
                  <span className="tabular">{formatNumber(itemsSubtotal)} ETB</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  <span>Delivery Fee</span>
                  <span className="tabular">{deliveryEst > 0 ? `${formatNumber(deliveryEst)} ETB` : 'Free'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  <span>Total Paid</span>
                  <span className="tabular">{formatNumber(selectedOrder.totalAmount)} ETB</span>
                </div>
              </div>

              <div className="modal-footer" style={{ marginTop: 4 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedOrder(null)}>
                  Close
                </button>
                {nextStatus && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => updateOrderStatus(selectedOrder.id, nextStatus)}
                  >
                    <span>Mark {nextStatus}</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </ModalDialog>
    </div>
  );
};

export default Marketplace;
