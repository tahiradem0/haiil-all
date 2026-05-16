import React from 'react';
import { Receipt, DollarSign, AlertCircle, RefreshCw, Filter, Download, ArrowUpRight, Search } from 'lucide-react';

import { useGlobalState } from '../context/GlobalState';

const InvoiceManager = () => {
  const { executeAction } = useGlobalState();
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
          <div><p className="ops-kpi-label">Processed Today</p><span className="ops-kpi-value">124.5K ETB</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#F59E0B12', color: '#F59E0B' }}><RefreshCw size={18} /></div>
          <div><p className="ops-kpi-label">Pending Refunds</p><span className="ops-kpi-value">12</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#EF444412', color: '#EF4444' }}><AlertCircle size={18} /></div>
          <div><p className="ops-kpi-label">Active Disputes</p><span className="ops-kpi-value">3</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><Receipt size={18} /></div>
          <div><p className="ops-kpi-label">Invoices Generated</p><span className="ops-kpi-value">482</span></div>
        </div>
      </div>

      <div className="card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h4 style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>Recent Transactions</h4>
          <div style={{ position: 'relative', width: 300 }}>
            <Search size={16} color="var(--text-secondary)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input type="text" placeholder="Search Invoice ID, User..." style={{ width: '100%', padding: '8px 16px 8px 36px', background: 'var(--bg-main)', border: '1px solid var(--border-color)', borderRadius: 10, color: 'var(--text-primary)', fontSize: 13 }} />
          </div>
        </div>
        
        <table className="admin-table" style={{ marginTop: 0 }}>
          <thead>
            <tr>
              <th>Invoice ID</th>
              <th>Date & Time</th>
              <th>User</th>
              <th>Recipient (Gym/Vendor)</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {[
              { id: 'INV-9921', time: 'Today, 14:30', user: 'Tahir Adem', recipient: 'Iron Wolf Fitness (Sub)', amount: '1,200 ETB', status: 'Paid' },
              { id: 'INV-9920', time: 'Today, 12:15', user: 'Dawit M.', recipient: 'FitBite (Food)', amount: '450 ETB', status: 'Paid' },
              { id: 'INV-9919', time: 'Yesterday, 09:00', user: 'Sara K.', recipient: 'Haiil Store (Whey)', amount: '4,500 ETB', status: 'Disputed' },
              { id: 'INV-9918', time: 'Yesterday, 08:30', user: 'Yonas B.', recipient: 'Alpha Gym (Day Pass)', amount: '150 ETB', status: 'Refund Pending' },
              { id: 'INV-9917', time: 'Yesterday, 07:45', user: 'Meron T.', recipient: 'Iron Wolf Fitness (Sub)', amount: '1,200 ETB', status: 'Failed' },
            ].map((inv) => (
              <tr key={inv.id}>
                <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--text-primary)' }}>{inv.id}</td>
                <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{inv.time}</td>
                <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{inv.user}</td>
                <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{inv.recipient}</td>
                <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{inv.amount}</td>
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
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default InvoiceManager;
