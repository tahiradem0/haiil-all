import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Bell, ShoppingCart, Cpu, AlertTriangle, CreditCard, Truck,
  CheckCircle, XCircle, Info, Zap, Filter, MoreHorizontal, RefreshCw
} from 'lucide-react';

const NOTIFS = [
  { id: 1, category: 'transactions', type: 'success', icon: CreditCard, title: 'Payment Received', body: 'Gym house "Iron Wolf Fitness" paid 3,000 ETB monthly subscription.', time: '2 min ago', read: false },
  { id: 2, category: 'transactions', type: 'warning', icon: CreditCard, title: 'Payment Failed', body: 'User Tahir Adem — invoice #INV-0089 failed. Card declined.', time: '18 min ago', read: false },
  { id: 3, category: 'deliveries', type: 'info', icon: Truck, title: 'Order Shipped', body: 'Product "Whey Protein 2kg" dispatched to customer. ETA: 2 days.', time: '1 hr ago', read: false },
  { id: 4, category: 'deliveries', type: 'success', icon: CheckCircle, title: 'Delivery Complete', body: 'Food delivery #FD-0441 to user Meron T. confirmed delivered.', time: '2 hr ago', read: true },
  { id: 5, category: 'hardware', type: 'error', icon: Cpu, title: 'Smart Door Offline', body: 'Door unit at "FitZone Addis" (ID: HW-003) is unresponsive. Check power.', time: '3 hr ago', read: false },
  { id: 6, category: 'hardware', type: 'warning', icon: AlertTriangle, title: 'Low Battery Alert', body: 'RFID reader at "Alpha Gym" battery at 8%. Replace within 24 hrs.', time: '5 hr ago', read: true },
  { id: 7, category: 'hardware', type: 'success', icon: Zap, title: 'Firmware Updated', body: 'HW-001 at Iron Wolf Fitness updated to firmware v2.4.1 successfully.', time: 'Yesterday', read: true },
  { id: 8, category: 'alerts', type: 'error', icon: XCircle, title: 'System Error #ERR-501', body: 'API timeout on /gym/check-in endpoint. Affecting 3 gyms. Investigating.', time: '6 hr ago', read: false },
  { id: 9, category: 'alerts', type: 'warning', icon: AlertTriangle, title: 'High Traffic Warning', body: 'Marketplace server load at 89%. Auto-scaling triggered.', time: '8 hr ago', read: true },
  { id: 10, category: 'products', type: 'info', icon: ShoppingCart, title: 'New Product Listed', body: '"Mass Gainer 5kg" added to marketplace by vendor SupaGains Ltd.', time: '1 day ago', read: true },
  { id: 11, category: 'products', type: 'warning', icon: ShoppingCart, title: 'Low Stock Alert', body: 'Product "Resistance Bands Set" — only 3 units remaining.', time: '1 day ago', read: true },
  { id: 12, category: 'transactions', type: 'success', icon: CreditCard, title: 'Payout Processed', body: 'Restaurant "NutriKitchen" received payout of 12,500 ETB for weekly orders.', time: '2 days ago', read: true },
];

const TABS = ['all', 'transactions', 'deliveries', 'hardware', 'products', 'alerts', 'equipment'];
const TYPE_STYLES = {
  success: { color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  warning: { color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
  error:   { color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
  info:    { color: '#8C6DFD', bg: 'rgba(140,109,253,0.1)' },
  action:  { color: '#3B82F6', bg: 'rgba(59,130,246,0.1)' },
};

const NotificationsPage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('all');
  const [notifs, setNotifs] = useState(NOTIFS);
  const [equipmentRequests, setEquipmentRequests] = useState([]);

  React.useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/admin/equipment-requests`)
      .then(res => res.json())
      .then(data => {
        setEquipmentRequests(data.map(req => ({
          id: req.id,
          category: 'equipment',
          type: req.status === 'Pending' ? 'action' : (req.status === 'Approved' ? 'success' : 'error'),
          icon: req.status === 'Pending' ? AlertTriangle : (req.status === 'Approved' ? CheckCircle : XCircle),
          title: `Equipment Request: ${req.machineName}`,
          body: `Gym ID: ${req.gymId} requested to add ${req.machineName} (${req.type}). Note: ${req.note || 'None'}`,
          time: new Date(req.submittedDate).toLocaleDateString(),
          read: req.status !== 'Pending',
          rawRequest: req
        })));
      })
      .catch(err => console.error(err));
  }, []);

  const allNotifs = [...notifs, ...equipmentRequests].sort((a,b) => b.id > a.id ? 1 : -1);

  const filtered = activeTab === 'all' ? allNotifs : allNotifs.filter(n => n.category === activeTab);
  const unreadCount = allNotifs.filter(n => !n.read).length;

  const markAllRead = () => setNotifs(prev => prev.map(n => ({ ...n, read: true })));
  const markRead = (id) => setNotifs(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));

  const updateRequestStatus = async (id, status) => {
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/admin/equipment-requests/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      setEquipmentRequests(prev => prev.map(req => {
        if (req.rawRequest.id === id) {
          return {
            ...req,
            type: status === 'Approved' ? 'success' : 'error',
            icon: status === 'Approved' ? CheckCircle : XCircle,
            read: true,
            rawRequest: { ...req.rawRequest, status }
          };
        }
        return req;
      }));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 24 }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button onClick={() => navigate(-1)} style={{ background: 'var(--bg-hover)', border: 'none', width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-primary)' }}>
            <ArrowLeft size={18} />
          </button>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>Notifications</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{unreadCount} unread notifications</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={markAllRead} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-hover)', border: '1px solid var(--border-color)', padding: '8px 16px', borderRadius: 20, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
            <CheckCircle size={14} /> Mark all read
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {TABS.map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{
            padding: '8px 18px', borderRadius: 20, border: '1px solid var(--border-color)',
            background: activeTab === tab ? 'var(--primary-color)' : 'var(--bg-hover)',
            color: activeTab === tab ? 'white' : 'var(--text-secondary)',
            fontSize: 13, fontWeight: 600, cursor: 'pointer', textTransform: 'capitalize',
            transition: 'all 0.2s'
          }}>
            {tab}
          </button>
        ))}
      </div>

      {/* Notification List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', flex: 1 }}>
        {filtered.map(n => {
          const style = TYPE_STYLES[n.type];
          const Icon = n.icon;
          return (
            <div key={n.id} onClick={() => markRead(n.id)} style={{
              display: 'flex', gap: 16, alignItems: 'flex-start', padding: '16px 20px',
              background: n.read ? 'var(--bg-card)' : 'var(--bg-hover)',
              border: `1px solid ${n.read ? 'var(--border-color)' : 'var(--primary-light)'}`,
              borderRadius: 16, cursor: 'pointer', transition: 'all 0.2s',
              borderLeft: `4px solid ${style.color}`,
            }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: style.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon size={18} color={style.color} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{n.title}</span>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{n.time}</span>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{n.body}</p>
                <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 10px', borderRadius: 10, background: style.bg, color: style.color, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {n.type}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{n.category}</span>
                  {!n.read && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--primary-color)', display: 'inline-block' }} />}
                </div>
                {n.category === 'equipment' && n.rawRequest?.status === 'Pending' && (
                  <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                    <button 
                      onClick={(e) => { e.stopPropagation(); updateRequestStatus(n.rawRequest.id, 'Approved'); }}
                      style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: 'var(--primary-color)', color: 'white', fontWeight: 600, cursor: 'pointer', fontSize: '12px' }}>
                      Approve
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); updateRequestStatus(n.rawRequest.id, 'Rejected'); }}
                      style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid var(--danger)', background: 'transparent', color: 'var(--danger)', fontWeight: 600, cursor: 'pointer', fontSize: '12px' }}>
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default NotificationsPage;

