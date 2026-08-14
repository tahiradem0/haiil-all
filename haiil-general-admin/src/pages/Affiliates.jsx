import React, { useState, useEffect } from 'react';
import { Users, DollarSign, Activity, Percent, Plus, Check, X, CreditCard } from 'lucide-react';

const Affiliates = () => {
  const [activeTab, setActiveTab] = useState('Overview'); // Overview, Rules, Withdrawals
  const [affiliates, setAffiliates] = useState([]);
  const [rules, setRules] = useState([]);
  const [newRule, setNewRule] = useState({ name: '', targetType: 'marketplace_general', commissionType: 'percentage', commissionValue: 10 });
  const [loading, setLoading] = useState(false);
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'Overview') {
        const res = await fetch(`${API_URL}/admin/affiliates`);
        if (res.ok) {
          setAffiliates(await res.json());
        }
      } else if (activeTab === 'Rules') {
        const res = await fetch(`${API_URL}/admin/affiliates/rules`);
        if (res.ok) {
          setRules(await res.json());
        }
      }
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      const res = await fetch(`${API_URL}/admin/affiliates/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateRule = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/affiliates/rules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRule)
      });
      if (res.ok) {
        setNewRule({ name: '', targetType: 'marketplace_general', commissionType: 'percentage', commissionValue: 10 });
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const renderOverview = () => (
    <div className="section-card">
      <div className="card-header">
        <h3>Registered Affiliates</h3>
        <p>Manage and monitor partner performance</p>
      </div>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Affiliate Name</th>
              <th>Referral Code</th>
              <th>Status</th>
              <th>Total Conversions</th>
              <th>Pending Balance</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {affiliates.map(aff => (
              <tr key={aff.id}>
                <td>
                  <strong>{aff.appUser?.name || 'Unknown'}</strong><br/>
                  <small style={{color: 'var(--text-secondary)'}}>{aff.appUser?.email}</small>
                </td>
                <td><span className="badge" style={{background: 'rgba(109, 40, 217, 0.1)', color: '#6D28D9'}}>{aff.referralCode}</span></td>
                <td>
                  <span className="badge" style={{
                    background: aff.status === 'Active' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                    color: aff.status === 'Active' ? '#10B981' : '#EF4444'
                  }}>
                    {aff.status}
                  </span>
                </td>
                <td>{aff.totalConversions}</td>
                <td>{aff.pendingBalance.toFixed(2)} ETB</td>
                <td>
                  {aff.status === 'Active' ? (
                    <button className="btn btn-outline" style={{borderColor: '#EF4444', color: '#EF4444'}} onClick={() => handleUpdateStatus(aff.id, 'Suspended')}>
                      Suspend
                    </button>
                  ) : (
                    <button className="btn btn-outline" style={{borderColor: '#10B981', color: '#10B981'}} onClick={() => handleUpdateStatus(aff.id, 'Active')}>
                      Activate
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {affiliates.length === 0 && !loading && (
              <tr><td colSpan="6" style={{textAlign: 'center', padding: '2rem'}}>No affiliates found</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderRules = () => (
    <div className="dashboard-grid" style={{ gridTemplateColumns: '1fr 2fr' }}>
      <div className="section-card">
        <h3>Create Commission Rule</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginTop: '15px' }}>
          <div>
            <label>Rule Name</label>
            <input type="text" className="form-input" value={newRule.name} onChange={e => setNewRule({...newRule, name: e.target.value})} placeholder="e.g. Summer Promo" />
          </div>
          <div>
            <label>Target Type</label>
            <select className="form-input" value={newRule.targetType} onChange={e => setNewRule({...newRule, targetType: e.target.value})}>
              <option value="marketplace_general">Marketplace General</option>
              <option value="gym_registration">Gym Registration</option>
            </select>
          </div>
          <div>
            <label>Commission Type</label>
            <select className="form-input" value={newRule.commissionType} onChange={e => setNewRule({...newRule, commissionType: e.target.value})}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (ETB)</option>
            </select>
          </div>
          <div>
            <label>Value</label>
            <input type="number" className="form-input" value={newRule.commissionValue} onChange={e => setNewRule({...newRule, commissionValue: parseFloat(e.target.value)})} />
          </div>
          <button className="btn btn-primary" onClick={handleCreateRule}><Plus size={16}/> Create Rule</button>
        </div>
      </div>

      <div className="section-card">
        <h3>Active Rules</h3>
        <div className="table-responsive" style={{ marginTop: '15px' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Target</th>
                <th>Value</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rules.map(r => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td><span className="badge">{r.targetType.replace('_', ' ')}</span></td>
                  <td>{r.commissionValue}{r.commissionType === 'percentage' ? '%' : ' ETB'}</td>
                  <td>
                    <span className="badge" style={{background: r.isActive ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', color: r.isActive ? '#10B981' : '#EF4444'}}>
                      {r.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
              {rules.length === 0 && !loading && (
                <tr><td colSpan="4" style={{textAlign: 'center', padding: '2rem'}}>No rules found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Affiliates & Referrals</h1>
          <p className="page-subtitle">Manage affiliate partners, commission rules, and payouts</p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className={`btn ${activeTab === 'Overview' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('Overview')}>
            <Users size={16}/> Overview
          </button>
          <button className={`btn ${activeTab === 'Rules' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('Rules')}>
            <Percent size={16}/> Rules
          </button>
        </div>
      </div>

      {activeTab === 'Overview' && renderOverview()}
      {activeTab === 'Rules' && renderRules()}
    </div>
  );
};

export default Affiliates;
