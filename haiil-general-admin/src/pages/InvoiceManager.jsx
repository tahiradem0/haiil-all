import React, { useState, useEffect } from 'react';
import { Receipt, DollarSign, AlertCircle, RefreshCw, Filter, Download, ArrowUpRight, Search } from 'lucide-react';
import { useGlobalState } from '../context/GlobalState';

const formatK = (val) => {
  if (!val) return '0';
  if (val < 1000 && val > -1000) return val.toString();
  return (val/1000).toFixed(1).replace(/\.0$/, '') + 'K';
};

const InvoiceManager = () => {
  const { executeAction } = useGlobalState();
  const [data, setData] = useState({ invoices: [], metrics: {} });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchInvoices = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/finance/invoices`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const filteredInvoices = data.invoices.filter(i => 
    i.id.toLowerCase().includes(search.toLowerCase()) || 
    i.user.toLowerCase().includes(search.toLowerCase()) ||
    i.recipient.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h2 className="page-title">Invoice & Dispute Resolution</h2>
        <div className="page-actions">
          <button className="btn-secondary" onClick={() => executeAction('Filter Invoices', 'Loading filter pane...')}><Filter size={16} style={{marginRight: 6}}/> Filter Status</button>
          <button className="btn-secondary" onClick={() => executeAction('Export Data', 'Generating CSV export...', 2500)}><Download size={16} style={{marginRight: 6}}/> Export CSV</button>
        </div>
      </div>

      <div className="ops-kpi-grid">
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#10B98112', color: '#10B981' }}><DollarSign size={18} /></div>
          <div><p className="ops-kpi-label">Processed Today</p><span className="ops-kpi-value">{loading ? '...' : formatK(data.metrics.processedToday || 0)} ETB</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#F59E0B12', color: '#F59E0B' }}><RefreshCw size={18} /></div>
          <div><p className="ops-kpi-label">Pending Refunds</p><span className="ops-kpi-value">{loading ? '...' : data.metrics.pendingRefunds || 0}</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#EF444412', color: '#EF4444' }}><AlertCircle size={18} /></div>
          <div><p className="ops-kpi-label">Active Disputes</p><span className="ops-kpi-value">{loading ? '...' : data.metrics.activeDisputes || 0}</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><Receipt size={18} /></div>
          <div><p className="ops-kpi-label">Invoices Generated</p><span className="ops-kpi-value">{loading ? '...' : data.metrics.generated || 0}</span></div>
        </div>
      </div>

      <div className="card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h4 style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>Recent Transactions</h4>
          <div style={{ position: 'relative', width: 300 }}>
            <Search size={16} color="var(--text-secondary)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input type="text" placeholder="Search Invoice ID, User..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: '100%', padding: '8px 16px 8px 36px', background: 'var(--bg-main)', border: '1px solid var(--border-color)', borderRadius: 10, color: 'var(--text-primary)', fontSize: 13 }} />
          </div>
        </div>
        
        <table className="admin-table" style={{ marginTop: 0 }}>
          <thead>
            <tr>
              <th>Invoice ID</th>
              <th>Date & Time</th>
              <th>User</th>
              <th>Recipient (Gym/Vendor)</th>
              <th>Type</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: 'var(--text-secondary)' }}>Loading transactions...</td></tr>
            ) : filteredInvoices.length === 0 ? (
              <tr><td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: 'var(--text-secondary)' }}>No transactions found.</td></tr>
            ) : (
              filteredInvoices.map((inv) => (
                <tr key={inv.originalId}>
                  <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--text-primary)' }}>{inv.id}</td>
                  <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {new Date(inv.date).toLocaleDateString('en-US', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' })}
                  </td>
                  <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{inv.user}</td>
                  <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{inv.recipient}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{inv.type}</td>
                  <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{inv.amount.toLocaleString()} ETB</td>
                  <td>
                    <span className={`status-badge ${inv.status === 'Paid' ? 'status-active' : inv.status === 'Failed' ? 'status-offline' : 'status-pending'}`}>
                      {inv.status}
                    </span>
                  </td>
                  <td>
                    <button className="btn-secondary" onClick={() => executeAction(`${inv.status === 'Disputed' ? 'Resolving' : inv.status === 'Refund Pending' ? 'Refunding' : 'Viewing'} Invoice ${inv.id}`, 'Processing transaction...')} style={{ padding: '6px 12px', fontSize: 12 }}>
                      {inv.status === 'Disputed' ? 'Resolve' : inv.status === 'Refund Pending' ? 'Process Refund' : 'View Details'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default InvoiceManager;
