import React, { useState, useEffect } from 'react';
import { Package, Truck, CheckCircle, Clock, MapPin } from 'lucide-react';
import { useGlobalState } from '../context/GlobalState';

const NutritionOrders = () => {
  const { executeAction } = useGlobalState();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchOrders = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/nutrition/orders`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      executeAction(`Update Order ${id.slice(0, 8)}`, `Setting status to ${status}`);
      const res = await fetch(`${import.meta.env.VITE_API_URL}/nutrition/orders/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (res.ok) fetchOrders();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h2 className="page-title">Nutrition Orders</h2>
      </div>

      <div className="card" style={{ padding: '20px 24px' }}>
        {loading ? (
          <p>Loading orders...</p>
        ) : orders.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>No nutrition orders found.</p>
        ) : (
          <table className="admin-table" style={{ marginTop: 0 }}>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer Contact</th>
                <th>Items</th>
                <th>Delivery Location</th>
                <th>Total (ETB)</th>
                <th>Payment Method</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td style={{ fontWeight: 700, color: 'var(--primary-color)' }}>{order.id.slice(0, 8).toUpperCase()}</td>
                  <td>{order.contact}</td>
                  <td>{order.items?.map(i => `${i.quantity || 1}x ${i.foodName}`).join(', ')}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <MapPin size={14} color="var(--text-secondary)" style={{ marginTop: 2, flexShrink: 0 }} />
                      <div style={{ fontSize: 13, color: 'var(--text-primary)', maxWidth: 220, whiteSpace: 'normal', lineHeight: 1.4 }}>
                        {order.deliveryType === 'gym' 
                          ? <strong>Gym Pickup: {order.gymName || 'Iron Wolf Fitness'}</strong> 
                          : <span>{order.deliveryAddress || <i style={{color: 'var(--text-muted)'}}>Address not provided</i>}</span>}
                      </div>
                    </div>
                  </td>
                  <td style={{ fontWeight: 700 }}>{order.totalAmount}</td>
                  <td>
                    <span className="badge" style={{ backgroundColor: order.paymentMethod === 'chapa' ? '#10B98122' : '#F59E0B22', color: order.paymentMethod === 'chapa' ? '#10B981' : '#F59E0B', padding: '4px 8px', borderRadius: '4px', fontSize: 12, fontWeight: 600 }}>
                      {order.paymentMethod.toUpperCase()}
                    </span>
                  </td>
                  <td>
                    <span className={`status-badge ${order.status === 'delivered' ? 'status-active' : order.status === 'delivering' ? 'status-pending' : order.status === 'pending' ? 'status-offline' : 'status-pending'}`} style={{ backgroundColor: order.status === 'pending' ? '#FEE2E2' : undefined, color: order.status === 'pending' ? '#EF4444' : undefined }}>
                      {order.status === 'pending' ? 'Unpaid' : order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {order.status === 'preparing' && (
                        <button className="action-btn" title="Mark as Delivering" onClick={() => updateStatus(order.id, 'delivering')}>
                          <Truck size={15} color="#0EA5E9" />
                        </button>
                      )}
                      {order.status === 'delivering' && (
                        <button className="action-btn" title="Mark as Delivered" onClick={() => updateStatus(order.id, 'delivered')}>
                          <CheckCircle size={15} color="#10B981" />
                        </button>
                      )}
                    </div>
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

export default NutritionOrders;
