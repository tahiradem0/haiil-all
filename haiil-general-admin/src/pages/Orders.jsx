import React, { useState, useEffect } from 'react';
import { Package, RefreshCw, Phone, MapPin, CheckCircle, Clock, Truck } from 'lucide-react';

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchOrders(); }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${import.meta.env.VITE_API_URL}/market/orders`);
      if (res.ok) setOrders(await res.json());
    } catch (err) {
      console.error('Failed to fetch orders', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleDelivered = async (order) => {
    const newStatus = order.status === 'Delivered' ? 'Pending' : 'Delivered';
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/market/admin/orders/${order.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      fetchOrders();
      window.dispatchEvent(new Event('ordersUpdated'));
    } catch (err) {
      console.error('Failed to update', err);
    }
  };

  const pendingCount = orders.filter(o => o.status !== 'Delivered').length;
  const deliveredCount = orders.filter(o => o.status === 'Delivered').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, flex: 1, overflowY: 'auto' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Orders</h2>
          <p style={{ fontSize: 14, color: 'var(--gray-500)', margin: '4px 0 0' }}>
            {pendingCount} pending · {deliveredCount} delivered
          </p>
        </div>
        <button onClick={fetchOrders} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', borderRadius: 8, border: '1px solid var(--gray-200)', background: 'var(--white)', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--gray-600)' }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Table */}
      <div style={{ background: 'var(--white)', borderRadius: 12, border: '1px solid var(--gray-200)', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-400)' }}>Loading orders...</div>
        ) : orders.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-400)' }}>
            <Package size={32} style={{ marginBottom: 12, opacity: 0.4 }} />
            <div style={{ fontSize: 16, fontWeight: 600 }}>No orders yet</div>
            <div style={{ fontSize: 13, marginTop: 4 }}>Orders will appear here when customers place them.</div>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--gray-200)', background: 'var(--gray-50)' }}>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: 'var(--gray-500)', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>Delivered</th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: 'var(--gray-500)', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>Order</th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: 'var(--gray-500)', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>Customer</th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: 'var(--gray-500)', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>Phone</th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: 'var(--gray-500)', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>Address</th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: 'var(--gray-500)', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>Items</th>
                <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, color: 'var(--gray-500)', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>Total</th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: 'var(--gray-500)', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>Date</th>
              </tr>
            </thead>
            <tbody>
              {orders.map(order => {
                const isDelivered = order.status === 'Delivered';
                return (
                  <tr key={order.id} style={{ borderBottom: '1px solid var(--gray-100)', opacity: isDelivered ? 0.55 : 1, transition: 'opacity 0.3s' }}>
                    {/* Delivered Checkbox */}
                    <td style={{ padding: '14px 16px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={isDelivered}
                          onChange={() => toggleDelivered(order)}
                          style={{ display: 'none' }}
                        />
                        <div 
                          style={{ 
                            width: 24, height: 24, borderRadius: 8, cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            border: isDelivered ? 'none' : '2px solid var(--border-color)',
                            background: isDelivered ? '#10B981' : 'transparent',
                            transition: 'all 0.2s',
                            boxShadow: isDelivered ? '0 4px 12px rgba(16, 185, 129, 0.25)' : 'none'
                          }}
                        >  {isDelivered && <CheckCircle size={14} color="#fff" />}
                        </div>
                      </label>
                    </td>

                    {/* Order ID */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontWeight: 700, fontSize: 13, fontFamily: 'monospace', textDecoration: isDelivered ? 'line-through' : 'none' }}>
                        #{order.id.slice(0, 8).toUpperCase()}
                      </div>
                    </td>

                    {/* Customer Name */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontWeight: 600 }}>{order.buyerId || 'Customer'}</div>
                    </td>

                    {/* Phone */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gray-600)' }}>
                        <Phone size={13} /> {order.contactPhone || '—'}
                      </div>
                    </td>

                    {/* Address */}
                    <td style={{ padding: '14px 16px', maxWidth: 200 }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, color: 'var(--gray-600)', lineHeight: 1.4 }}>
                        <MapPin size={13} style={{ marginTop: 2, flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block', maxWidth: 180 }}>{order.shippingAddress || '—'}</span>
                      </div>
                    </td>

                    {/* Items */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {order.items?.map((item, i) => (
                          <div key={i} style={{ fontSize: 13, color: 'var(--gray-700)' }}>
                            {item.quantity}× {item.product?.title?.slice(0, 20)}{item.product?.title?.length > 20 ? '…' : ''}
                          </div>
                        ))}
                      </div>
                    </td>

                    {/* Total */}
                    <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{order.totalAmount?.toLocaleString()} ETB</div>
                    </td>

                    {/* Date */}
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontSize: 12, color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} /> {new Date(order.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
