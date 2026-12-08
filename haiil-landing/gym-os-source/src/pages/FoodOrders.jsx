import React, { useState, useEffect, useCallback } from 'react';
import { Utensils, Truck, CheckCircle, MapPin, Power, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { useGym } from '../context/GymContext';
import { fetchWithFailover } from '../utils/api';

const FoodOrders = () => {
  const { adminId } = useGym();
  const [orders, setOrders] = useState([]);
  const [deliveryEnabled, setDeliveryEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    try {
      const [availRes, ordersRes] = await Promise.all([
        fetchWithFailover('/nutrition/orders/availability'),
        adminId ? fetchWithFailover(`/nutrition/orders/gym/${adminId}`) : Promise.resolve(null),
      ]);
      if (availRes.ok) {
        const a = await availRes.json();
        setDeliveryEnabled(Boolean(a?.enabled));
      }
      if (ordersRes && ordersRes.ok) {
        const data = await ordersRes.json();
        if (Array.isArray(data)) setOrders(data);
      }
    } catch (err) {
      console.error('Failed to load gym food orders:', err);
    } finally {
      setLoading(false);
    }
  }, [adminId]);

  useEffect(() => {
    loadOrders();
    const timer = setInterval(loadOrders, 25000);
    return () => clearInterval(timer);
  }, [loadOrders]);

  const handleStatusChange = async (orderId, nextStatus) => {
    try {
      const res = await fetchWithFailover(`/nutrition/orders/gym/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error('Update failed');
      toast.success(`Order updated to ${nextStatus}`);
      loadOrders();
    } catch (err) {
      toast.error(err?.message || 'Could not update order status');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 6 }}>Food Delivery & Gym Pickups</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
            Track nutrition meals ordered by your gym members for Gym Pickup or Home Delivery.
          </p>
        </div>
        <button className="btn btn-secondary" onClick={loadOrders} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div
        style={{
          padding: '16px 20px',
          borderRadius: 'var(--radius-lg)',
          border: `1px solid ${deliveryEnabled ? 'rgba(16,185,129,0.4)' : 'var(--border-color)'}`,
          background: deliveryEnabled ? 'rgba(16,185,129,0.08)' : 'var(--bg-card)',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Power size={18} color={deliveryEnabled ? '#10B981' : '#F59E0B'} />
        <div>
          <strong style={{ fontSize: 14 }}>
            Platform Food Delivery: {deliveryEnabled ? 'ACTIVE (Members can order)' : 'OFF (Home Kitchen Mode)'}
          </strong>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {deliveryEnabled
              ? 'Food ordering is enabled by Super Admin. Orders for your gym appear automatically below.'
              : 'Super Admin currently has Food Delivery turned OFF. Members see recipe guides to prepare meals at home.'}
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 24 }}>
        {loading ? (
          <p style={{ color: 'var(--text-secondary)' }}>Loading food orders...</p>
        ) : orders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-secondary)' }}>
            <Utensils size={36} style={{ opacity: 0.4, marginBottom: 12 }} />
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>No Food Orders Yet</div>
            <div style={{ fontSize: 13 }}>When members place nutrition orders for pickup or delivery, they will appear here.</div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: 12 }}>
                  <th style={{ padding: '12px 8px' }}>Order</th>
                  <th>Member Contact</th>
                  <th>Items</th>
                  <th>Fulfillment</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '14px 8px', fontFamily: 'monospace', fontWeight: 700 }}>
                      {order.id.slice(0, 8).toUpperCase()}
                    </td>
                    <td>{order.contact}</td>
                    <td>{order.items?.map((i) => `${i.quantity || 1}x ${i.foodName}`).join(', ')}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <MapPin size={14} />
                        {order.deliveryType === 'gym' ? 'Gym Pickup' : (order.deliveryAddress || 'Home Delivery')}
                      </div>
                    </td>
                    <td style={{ fontWeight: 700 }}>{order.totalAmount} ETB</td>
                    <td style={{ textTransform: 'uppercase', fontSize: 12, fontWeight: 700 }}>{order.paymentMethod}</td>
                    <td>
                      <span
                        style={{
                          padding: '4px 10px',
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 700,
                          background: order.status === 'delivered' ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)',
                          color: order.status === 'delivered' ? '#10B981' : '#D97706',
                        }}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td>
                      {order.status === 'preparing' && (
                        <button className="btn btn-secondary" onClick={() => handleStatusChange(order.id, 'delivering')} style={{ padding: '6px 10px', fontSize: 12 }}>
                          <Truck size={14} /> Dispatch
                        </button>
                      )}
                      {order.status === 'delivering' && (
                        <button className="btn btn-primary" onClick={() => handleStatusChange(order.id, 'delivered')} style={{ padding: '6px 10px', fontSize: 12 }}>
                          <CheckCircle size={14} /> Delivered
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default FoodOrders;
