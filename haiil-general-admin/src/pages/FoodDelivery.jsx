import React, { useCallback, useEffect, useState } from 'react';
import {
  Utensils, DollarSign, Package, CheckCircle2, RefreshCw, MapPin, Phone, ArrowRight, XCircle, Bike, Send, MessageSquare,
} from 'lucide-react';
import { AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import {
  PageHeader, MetricCard, StatusPill, SearchField, EmptyState, ChartTooltip, ModalDialog, OrderItemsPreview,
} from '../components/AdminPrimitives';
import { useGlobalState } from '../context/GlobalState';
import { apiRequest, formatNumber } from '../utils/api';

const ORDER_STATUSES = ['pending', 'paid', 'preparing', 'delivering', 'delivered', 'cancelled'];
const FLOW_STEPS = ['pending', 'paid', 'preparing', 'delivering', 'delivered'];

const FoodDelivery = () => {
  const { notify } = useGlobalState();
  const [enabled, setEnabled] = useState(false);
  const [ratePerMeter, setRatePerMeter] = useState(0.05);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [courierForm, setCourierForm] = useState({ courierName: '', courierPhone: '', courierNote: '' });
  const [savingCourier, setSavingCourier] = useState(false);
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const openOrderModal = useCallback((order) => {
    setSelectedOrder(order);
    setCourierForm({
      courierName: order?.courierName || '',
      courierPhone: order?.courierPhone || '',
      courierNote: order?.courierNote || '',
    });
    setChatText('');
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [avail, list] = await Promise.all([
        apiRequest('/nutrition/orders/availability'),
        apiRequest('/nutrition/orders'),
      ]);
      setEnabled(Boolean(avail?.enabled));
      if (avail?.ratePerMeter !== undefined) setRatePerMeter(Number(avail.ratePerMeter));
      const cleanList = Array.isArray(list) ? list : [];
      setOrders(cleanList);
      setSelectedOrder((prev) => (prev ? cleanList.find((o) => o.id === prev.id) || prev : null));
    } catch (err) {
      notify(err.message || 'Failed to load food orders', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!selectedOrder?.id) return undefined;
    const id = selectedOrder.id;
    const poll = setInterval(async () => {
      try {
        const fresh = await apiRequest(`/nutrition/orders/${id}`);
        if (fresh?.id) {
          setSelectedOrder((prev) => (prev && prev.id === id ? fresh : prev));
          setOrders((prev) => prev.map((o) => (o.id === id ? fresh : o)));
        }
      } catch {
        // silent poll retry
      }
    }, 5000);
    return () => clearInterval(poll);
  }, [selectedOrder?.id]);

  const saveCourier = async (nextStatus) => {
    if (!selectedOrder?.id || savingCourier) return;
    setSavingCourier(true);
    try {
      const updated = await apiRequest(`/nutrition/orders/${selectedOrder.id}/courier`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courierName: courierForm.courierName,
          courierPhone: courierForm.courierPhone,
          courierNote: courierForm.courierNote,
          ...(nextStatus ? { status: nextStatus } : {}),
        }),
      });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setSelectedOrder(updated);
      window.dispatchEvent(new Event('ordersUpdated'));
      notify(nextStatus ? `Courier assigned · Order ${nextStatus}` : 'Courier details saved');
    } catch (err) {
      notify(err.message || 'Failed to assign courier', 'error');
    } finally {
      setSavingCourier(false);
    }
  };

  const sendAdminMessage = async (e) => {
    e?.preventDefault?.();
    const clean = chatText.trim();
    if (!clean || !selectedOrder?.id || sendingChat) return;
    setSendingChat(true);
    try {
      const updated = await apiRequest(`/nutrition/orders/${selectedOrder.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean,
          senderName: courierForm.courierName || selectedOrder.courierName || 'Courier Dispatch',
        }),
      });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setSelectedOrder(updated);
      setChatText('');
    } catch (err) {
      notify(err.message || 'Failed to send message', 'error');
    } finally {
      setSendingChat(false);
    }
  };

  const setDeliveryMode = async (nextVal) => {
    if (toggling || nextVal === enabled) return;
    setToggling(true);
    try {
      await apiRequest('/admin/settings/FOOD_DELIVERY_ENABLED', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: String(nextVal) }),
      });
      setEnabled(nextVal);
      notify(
        nextVal
          ? 'Food Delivery turned ON in Mobile App'
          : 'Food Delivery turned OFF — members now see Home Kitchen recipes',
      );
    } catch (err) {
      notify(err.message || 'Could not update delivery toggle', 'error');
    } finally {
      setToggling(false);
    }
  };

  const updateOrderStatus = async (id, status) => {
    try {
      await apiRequest(`/nutrition/orders/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
      setSelectedOrder((prev) => (prev && prev.id === id ? { ...prev, status } : prev));
      window.dispatchEvent(new Event('ordersUpdated'));
      notify(`Order updated to ${status.replace('_', ' ')}`);
    } catch (err) {
      notify(err.message || 'Failed to update status', 'error');
    }
  };

  const paidGmv = orders
    .filter((o) => o.status !== 'pending' && o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

  const activeCount = orders.filter((o) => ['pending', 'paid', 'preparing', 'delivering', 'on_the_way'].includes(o.status)).length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;

  const filtered = orders.filter((o) => {
    if (filter !== 'all' && o.status !== filter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      String(o.contact || '').toLowerCase().includes(q) ||
      String(o.gymName || '').toLowerCase().includes(q) ||
      String(o.courierName || '').toLowerCase().includes(q) ||
      String(o.courierPhone || '').toLowerCase().includes(q) ||
      String(o.id || '').toLowerCase().includes(q)
    );
  });

  // Hourly distribution computed from actual orders
  const hourBuckets = {};
  orders.forEach((o) => {
    if (!o.createdAt) return;
    const h = `${String(new Date(o.createdAt).getHours()).padStart(2, '0')}:00`;
    hourBuckets[h] = (hourBuckets[h] || 0) + 1;
  });
  const chartData = Object.entries(hourBuckets)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, count]) => ({ time, orders: count }));

  return (
    <div className="page-wrap">
      <PageHeader
        title="Food Delivery & Meal Orders"
        subtitle="Control meal ordering across the User App & Gym OS kitchens."
        actions={
          <>
            <div className="seg-tabs">
              <button
                type="button"
                disabled={toggling}
                className={`seg-tab ${!enabled ? 'active' : ''}`}
                onClick={() => setDeliveryMode(false)}
              >
                Off · Home Kitchen
              </button>
              <button
                type="button"
                disabled={toggling}
                className={`seg-tab ${enabled ? 'active' : ''}`}
                onClick={() => setDeliveryMode(true)}
              >
                On · Delivery Active
              </button>
            </div>
            <button type="button" className="btn btn-secondary" onClick={loadData}>
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>
          </>
        }
      />

      <div className="metrics-grid">
        <MetricCard
          label="Service Mode"
          value={enabled ? 'Active' : 'Paused'}
          sub={enabled ? `Active · ${ratePerMeter} ETB / meter` : `Off · ${ratePerMeter} ETB / meter when on`}
          icon={Utensils}
        />
        <MetricCard
          label="Paid Food GMV"
          value={`${formatNumber(paidGmv)} ETB`}
          sub="Confirmed kitchen revenue"
          icon={DollarSign}
        />
        <MetricCard
          label="Active Queue"
          value={formatNumber(activeCount)}
          sub="Pending, preparing & en route"
          icon={Package}
        />
        <MetricCard
          label="Delivered"
          value={formatNumber(deliveredCount)}
          sub={`${formatNumber(orders.length)} total orders`}
          icon={CheckCircle2}
        />
      </div>

      {chartData.length > 0 && (
        <div className="surface card-pad">
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Order Volume by Hour</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>
            Distribution derived from live orders
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={chartData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="orders" name="Orders" stroke="var(--text-primary)" fill="var(--bg-hover)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="surface card-pad">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div className="seg-tabs">
            {['all', ...ORDER_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                className={`seg-tab ${filter === st ? 'active' : ''}`}
                onClick={() => setFilter(st)}
                style={{ textTransform: 'capitalize' }}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>
          <SearchField value={search} onChange={setSearch} placeholder="Search contact, gym, or ID..." />
        </div>

        {loading ? (
          <div className="center-loading">
            <div className="spinner" />
            <span>Loading orders...</span>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Utensils} title="No food orders found" subtitle="Orders placed by members appear here in real time." />
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Destination</th>
                  <th>Items</th>
                  <th>Courier</th>
                  <th>Payment</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => {
                  const msgCount = Array.isArray(o.messages) ? o.messages.length : 0;
                  return (
                  <tr
                    key={o.id}
                    className="clickable-row"
                    onClick={() => openOrderModal(o)}
                  >
                    <td className="tabular" style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      #{String(o.id).slice(0, 8).toUpperCase()}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{o.contact || o.contactPhone || 'Member'}</div>
                      {o.gymName && <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{o.gymName}</div>}
                    </td>
                    <td style={{ fontSize: 12.5 }}>
                      {o.deliveryType === 'gym' ? 'Gym Pickup' : o.deliveryAddress || 'Custom Address'}
                      {o.distanceMeters > 0 && (
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{formatNumber(o.distanceMeters)} m</div>
                      )}
                    </td>
                    <td>
                      <OrderItemsPreview
                        items={o.items}
                        getName={(it) => it.foodName}
                        onOpen={() => openOrderModal(o)}
                      />
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="item-preview-btn"
                        style={{ padding: '4px 10px' }}
                        onClick={() => openOrderModal(o)}
                      >
                        <Bike size={13} />
                        <span className="item-preview-name">
                          {o.courierName || 'Assign Courier'}
                        </span>
                        {msgCount > 0 && (
                          <span className="item-preview-badge">{msgCount}</span>
                        )}
                      </button>
                    </td>
                    <td>
                      <span className={`pill ${String(o.paymentMethod || 'chapa').toLowerCase() === 'chapa' ? 'pill-info' : 'pill-neutral'}`}>
                        {o.paymentMethod || 'chapa'}
                      </span>
                    </td>
                    <td className="tabular" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{formatNumber(o.totalAmount)} ETB</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <StatusPill status={o.status} />
                        <select
                          className="input"
                          style={{ width: 128, padding: '5px 8px', fontSize: 12 }}
                          value={o.status}
                          onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>{s.replace('_', ' ')}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Interactive Food Order Pop-Up */}
      <ModalDialog
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Order #${String(selectedOrder.id).slice(0, 8).toUpperCase()}` : ''}
        subtitle={selectedOrder?.createdAt ? `Placed ${new Date(selectedOrder.createdAt).toLocaleString()}` : undefined}
        maxWidth={620}
      >
        {selectedOrder && (() => {
          const items = Array.isArray(selectedOrder.items) ? selectedOrder.items : [];
          const itemsSubtotal = items.reduce((s, it) => s + Number(it.price || 0) * Number(it.quantity || 1), 0);
          const deliveryFee = Number(selectedOrder.deliveryFee || 0);
          const currentStepIdx = FLOW_STEPS.indexOf(selectedOrder.status);
          const nextStep = currentStepIdx >= 0 && currentStepIdx < FLOW_STEPS.length - 1
            ? FLOW_STEPS[currentStepIdx + 1]
            : null;
          const totalCals = items.reduce((s, it) => s + Number(it.calories || 0) * Number(it.quantity || 1), 0);

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Status bar & quick pipeline */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <StatusPill status={selectedOrder.status} />
                  <span className={`pill ${String(selectedOrder.paymentMethod || 'chapa').toLowerCase() === 'chapa' ? 'pill-info' : 'pill-neutral'}`}>
                    {String(selectedOrder.paymentMethod || 'chapa').toUpperCase()}
                  </span>
                  {selectedOrder.txRef && (
                    <span style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-tertiary)' }}>
                      {selectedOrder.txRef}
                    </span>
                  )}
                </div>
                {totalCals > 0 && (
                  <span className="tabular" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                    {formatNumber(totalCals)} kcal total
                  </span>
                )}
              </div>

              <div className="order-step-track">
                {FLOW_STEPS.map((step, idx) => {
                  const isCurrent = selectedOrder.status === step;
                  const isDone = currentStepIdx > idx;
                  return (
                    <button
                      key={step}
                      type="button"
                      className={`order-step-btn ${isCurrent ? 'current' : isDone ? 'done' : ''}`}
                      onClick={() => updateOrderStatus(selectedOrder.id, step)}
                    >
                      {step}
                    </button>
                  );
                })}
              </div>

              {/* Customer & Destination Tiles */}
              <div className="order-info-grid">
                <div className="order-info-tile">
                  <div className="order-info-k" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Phone size={11} /> Customer
                  </div>
                  <div className="order-info-v">{selectedOrder.contact || selectedOrder.contactPhone || 'Member'}</div>
                  {selectedOrder.contactPhone && selectedOrder.contactPhone !== selectedOrder.contact && (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {selectedOrder.contactPhone}
                    </div>
                  )}
                </div>

                <div className="order-info-tile">
                  <div className="order-info-k" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={11} /> {selectedOrder.deliveryType === 'gym' ? 'Gym Pickup' : 'Delivery Address'}
                  </div>
                  <div className="order-info-v">
                    {selectedOrder.deliveryType === 'gym'
                      ? (selectedOrder.gymName || 'Member Gym')
                      : (selectedOrder.deliveryAddress || 'Custom Address')}
                  </div>
                  {selectedOrder.deliveryType === 'gym' && selectedOrder.deliveryAddress && (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {selectedOrder.deliveryAddress}
                    </div>
                  )}
                </div>
              </div>

              {/* Itemized Receipt List */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)' }}>
                    Order Items ({items.length})
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                    Scrollable receipt
                  </span>
                </div>
                <div className="receipt-list">
                  {items.length === 0 ? (
                    <div style={{ padding: 18, textAlign: 'center', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      No line items recorded for this order.
                    </div>
                  ) : (
                    items.map((it, idx) => {
                      const qty = Number(it.quantity || 1);
                      const lineTotal = Number(it.price || 0) * qty;
                      const hasMacros = Number(it.protein) > 0 || Number(it.carbs) > 0 || Number(it.fat) > 0;
                      return (
                        <div key={it.id || idx} className="receipt-row">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                            <span className="receipt-qty">{qty}×</span>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                                {it.emoji ? `${it.emoji} ` : ''}{it.foodName}
                              </div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                                {it.calories ? `${it.calories} kcal` : ''}
                                {hasMacros ? ` · P ${Math.round(it.protein || 0)}g · C ${Math.round(it.carbs || 0)}g · F ${Math.round(it.fat || 0)}g` : ''}
                              </div>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div className="tabular" style={{ fontSize: 13.5, fontWeight: 700 }}>
                              {formatNumber(lineTotal)} ETB
                            </div>
                            {qty > 1 && (
                              <div className="tabular" style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                                {formatNumber(it.price)} ea
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Financial Summary */}
              <div className="receipt-summary">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  <span>Items Subtotal</span>
                  <span className="tabular">{formatNumber(itemsSubtotal)} ETB</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  <span>
                    Delivery Fee{selectedOrder.distanceMeters > 0 ? ` (${formatNumber(selectedOrder.distanceMeters)} m)` : ''}
                  </span>
                  <span className="tabular">{deliveryFee > 0 ? `${formatNumber(deliveryFee)} ETB` : 'Free'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  <span>Order Total</span>
                  <span className="tabular">{formatNumber(selectedOrder.totalAmount)} ETB</span>
                </div>
              </div>

              {/* Minimalist Courier Assignment */}
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-subtle)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Bike size={13} /> Assigned Delivery Man
                  </span>
                  {selectedOrder.courierName && (
                    <span className="pill pill-ok">{selectedOrder.courierName}</span>
                  )}
                </div>

                <div className="order-info-grid">
                  <div>
                    <label className="field-label">Delivery Man Name</label>
                    <input
                      className="input"
                      placeholder="e.g. Dawit Tadesse"
                      value={courierForm.courierName}
                      onChange={(e) => setCourierForm((p) => ({ ...p, courierName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="field-label">Phone Number</label>
                    <input
                      className="input"
                      placeholder="e.g. +251 911 234 567"
                      value={courierForm.courierPhone}
                      onChange={(e) => setCourierForm((p) => ({ ...p, courierPhone: e.target.value }))}
                    />
                  </div>
                </div>

                <div>
                  <label className="field-label">Live Update Note (Visible to Customer)</label>
                  <input
                    className="input"
                    placeholder="e.g. On the way via Bole road · bike #14"
                    value={courierForm.courierNote}
                    onChange={(e) => setCourierForm((p) => ({ ...p, courierNote: e.target.value }))}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    disabled={savingCourier}
                    className="btn btn-secondary"
                    onClick={() => saveCourier()}
                  >
                    {savingCourier ? 'Saving...' : 'Save Courier'}
                  </button>
                  {selectedOrder.status !== 'delivering' && selectedOrder.status !== 'delivered' && (
                    <button
                      type="button"
                      disabled={savingCourier}
                      className="btn btn-primary"
                      onClick={() => saveCourier('delivering')}
                    >
                      Save &amp; Mark Delivering
                    </button>
                  )}
                </div>
              </div>

              {/* Minimalist Two-Way Chat with Customer */}
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-subtle)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <MessageSquare size={13} /> Live Order Messages ({Array.isArray(selectedOrder.messages) ? selectedOrder.messages.length : 0})
                </div>

                <div style={{ maxHeight: 160, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(!Array.isArray(selectedOrder.messages) || selectedOrder.messages.length === 0) ? (
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', padding: '6px 0' }}>
                      No messages yet. Customer texts appear here in real time.
                    </div>
                  ) : (
                    selectedOrder.messages.map((m, i) => {
                      const isCourier = m.sender !== 'member';
                      return (
                        <div
                          key={m.id || i}
                          style={{
                            alignSelf: isCourier ? 'flex-end' : 'flex-start',
                            maxWidth: '82%',
                            padding: '8px 11px',
                            borderRadius: 10,
                            background: isCourier ? 'var(--accent-bg)' : 'var(--bg-card)',
                            color: isCourier ? 'var(--accent-fg)' : 'var(--text-primary)',
                            border: isCourier ? 'none' : '1px solid var(--border)',
                            fontSize: 12.5,
                          }}
                        >
                          <div style={{ fontSize: 10, opacity: 0.7, marginBottom: 2 }}>
                            {m.senderName || (isCourier ? 'Courier' : 'Customer')} · {m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                          </div>
                          <div>{m.text}</div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form onSubmit={sendAdminMessage} style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input"
                    placeholder="Send message as delivery agent..."
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                  />
                  <button type="submit" disabled={sendingChat || !chatText.trim()} className="btn btn-primary">
                    <Send size={13} />
                    <span>Send</span>
                  </button>
                </form>
              </div>

              {/* Quick Actions Footer */}
              <div className="modal-footer" style={{ justifyContent: 'space-between', marginTop: 4 }}>
                <div>
                  {selectedOrder.status !== 'cancelled' && selectedOrder.status !== 'delivered' && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => updateOrderStatus(selectedOrder.id, 'cancelled')}
                    >
                      <XCircle size={14} />
                      <span>Cancel Order</span>
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setSelectedOrder(null)}>
                    Close
                  </button>
                  {nextStep && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => updateOrderStatus(selectedOrder.id, nextStep)}
                    >
                      <span style={{ textTransform: 'capitalize' }}>Mark {nextStep}</span>
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </ModalDialog>
    </div>
  );
};

export default FoodDelivery;
