import React, { useState, useEffect } from 'react';
import { Users, DollarSign, Activity, Percent, Plus, Check, X, CreditCard } from 'lucide-react';

const Affiliates = () => {
  const [activeTab, setActiveTab] = useState('Overview'); // Overview, Rules, Withdrawals, Materials
  const [payoutTab, setPayoutTab] = useState('Pending'); // Pending, Completed
  const [affiliates, setAffiliates] = useState([]);
  const [rules, setRules] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [newRule, setNewRule] = useState({ name: '', targetType: 'marketplace_general', commissionType: 'percentage', commissionValue: 10, isActive: true });
  const [editingRuleId, setEditingRuleId] = useState(null);
  const [newMaterial, setNewMaterial] = useState({ title: '', url: '', type: 'Image', description: '' });
  const [editingMaterialId, setEditingMaterialId] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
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
      } else if (activeTab === 'Withdrawals') {
        const res = await fetch(`${API_URL}/admin/affiliates/withdrawals`);
        if (res.ok) {
          setWithdrawals(await res.json());
        }
      } else if (activeTab === 'Materials') {
        const res = await fetch(`${API_URL}/admin/affiliates/materials`);
        if (res.ok) {
          setMaterials(await res.json());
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

  const handleProcessWithdrawal = async (id, status) => {
    try {
      const res = await fetch(`${API_URL}/admin/affiliates/withdrawals/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        fetchData();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(`Failed to process: ${err.message || 'Server error'}`);
      }
    } catch (err) {
      console.error(err);
      alert('Network error while processing payout.');
    }
  };

  const handleCreateRule = async () => {
    try {
      const url = editingRuleId 
        ? `${API_URL}/admin/affiliates/rules/${editingRuleId}` 
        : `${API_URL}/admin/affiliates/rules`;
      const method = editingRuleId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRule)
      });
      if (res.ok) {
        setNewRule({ name: '', targetType: 'marketplace_general', commissionType: 'percentage', commissionValue: 10, isActive: true });
        setEditingRuleId(null);
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditRule = (rule) => {
    setNewRule({
      name: rule.name,
      targetType: rule.targetType,
      commissionType: rule.commissionType,
      commissionValue: rule.commissionValue,
      isActive: rule.isActive
    });
    setEditingRuleId(rule.id);
  };

  const handleCancelEdit = () => {
    setNewRule({ name: '', targetType: 'marketplace_general', commissionType: 'percentage', commissionValue: 10, isActive: true });
    setEditingRuleId(null);
  };

  const handleCreateMaterial = async () => {
    try {
      const url = editingMaterialId 
        ? `${API_URL}/admin/affiliates/materials/${editingMaterialId}` 
        : `${API_URL}/admin/affiliates/materials`;
      const method = editingMaterialId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMaterial)
      });
      if (res.ok) {
        setNewMaterial({ title: '', url: '', type: 'Image', description: '' });
        setEditingMaterialId(null);
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditMaterial = (m) => {
    setNewMaterial({
      title: m.title,
      url: m.url,
      type: m.type,
      description: m.description
    });
    setEditingMaterialId(m.id);
  };

  const handleDeleteMaterial = async (id) => {
    if(!confirm("Delete this material?")) return;
    try {
      const res = await fetch(`${API_URL}/admin/affiliates/materials/${id}`, { method: 'DELETE' });
      if (res.ok) fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCancelMaterialEdit = () => {
    setNewMaterial({ title: '', url: '', type: 'Image', description: '' });
    setEditingMaterialId(null);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const res = await fetch(`${API_URL}/admin/affiliates/materials/upload`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        setNewMaterial(prev => ({...prev, url: data.url}));
      } else {
        alert(data.message || 'Upload failed');
      }
    } catch (err) {
      console.error(err);
      alert('Upload failed');
    }
    setIsUploading(false);
  };

  const renderOverview = () => (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="card-header" style={{ padding: '24px 24px 0 24px' }}>
        <h3 style={{ fontSize: 20, fontWeight: 700 }}>Registered Affiliates</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>Manage and monitor partner performance</p>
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
              <th>Payout Info</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {affiliates.map(aff => (
              <tr key={aff.id}>
                <td>
                  <strong style={{ fontSize: 15, color: 'var(--text-primary)' }}>{aff.appUser?.name || 'Unknown'}</strong><br/>
                  <small style={{color: 'var(--text-secondary)', fontSize: 13}}>{aff.appUser?.email}</small>
                </td>
                <td><span className="badge" style={{background: 'rgba(0, 113, 227, 0.1)', color: 'var(--primary-color)'}}>{aff.referralCode}</span></td>
                <td>
                  <span className="status-badge" style={{
                    background: aff.status === 'Active' ? 'rgba(52, 199, 89, 0.1)' : 'rgba(255, 59, 48, 0.1)',
                    color: aff.status === 'Active' ? '#34C759' : '#FF3B30'
                  }}>
                    {aff.status}
                  </span>
                </td>
                <td style={{ fontWeight: 600 }}>{aff.totalConversions}</td>
                <td style={{ fontWeight: 600 }}>{aff.pendingBalance.toFixed(2)} ETB</td>
                <td>
                  <span style={{fontSize: 13, color: 'var(--text-secondary)'}}>
                    {aff.withdrawals && aff.withdrawals.length > 0 
                      ? `${aff.withdrawals[0].method}: ${aff.withdrawals[0].accountInfo}` 
                      : 'None'}
                  </span>
                </td>
                <td>
                  {aff.status === 'Active' ? (
                    <button className="btn-outline" style={{borderColor: '#FF3B30', color: '#FF3B30', padding: '6px 16px', fontSize: 12}} onClick={() => handleUpdateStatus(aff.id, 'Suspended')}>
                      Suspend
                    </button>
                  ) : (
                    <button className="btn-outline" style={{borderColor: '#34C759', color: '#34C759', padding: '6px 16px', fontSize: 12}} onClick={() => handleUpdateStatus(aff.id, 'Active')}>
                      Activate
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {affiliates.length === 0 && !loading && (
              <tr><td colSpan="7" style={{textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)'}}>No affiliates found</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderRules = () => (
    <div className="dashboard-grid" style={{ gridTemplateColumns: '1fr 2fr', gap: 24 }}>
      <div className="card">
        <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 24 }}>{editingRuleId ? 'Edit Rule' : 'Create Rule'}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label>Rule Name</label>
            <input type="text" value={newRule.name} onChange={e => setNewRule({...newRule, name: e.target.value})} placeholder="e.g. Summer Promo" />
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label>Target Type</label>
            <select value={newRule.targetType} onChange={e => setNewRule({...newRule, targetType: e.target.value})}>
              <option value="marketplace_general">Marketplace General</option>
              <option value="gym_registration">Gym Registration</option>
            </select>
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label>Commission Type</label>
            <select value={newRule.commissionType} onChange={e => setNewRule({...newRule, commissionType: e.target.value})}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (ETB)</option>
            </select>
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label>Value</label>
            <input type="number" value={newRule.commissionValue} onChange={e => setNewRule({...newRule, commissionValue: parseFloat(e.target.value)})} />
          </div>
          {editingRuleId && (
            <div className="form-group" style={{ margin: 0 }}>
              <label>Status</label>
              <select value={newRule.isActive ? 'true' : 'false'} onChange={e => setNewRule({...newRule, isActive: e.target.value === 'true'})}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn-primary" style={{ flex: 1 }} onClick={handleCreateRule}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                {editingRuleId ? <Check size={16}/> : <Plus size={16}/>} 
                {editingRuleId ? 'Update Rule' : 'Create Rule'}
              </div>
            </button>
            {editingRuleId && (
              <button className="btn-outline" onClick={handleCancelEdit}>
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '24px 24px 0 24px' }}>
          <h3 style={{ fontSize: 20, fontWeight: 700 }}>Active Rules</h3>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Target</th>
                <th>Value</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rules.map(r => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>{r.name}</td>
                  <td><span className="badge" style={{background: 'var(--bg-hover)', color: 'var(--text-primary)'}}>{r.targetType.replace('_', ' ')}</span></td>
                  <td style={{ fontWeight: 700 }}>{r.commissionValue}{r.commissionType === 'percentage' ? '%' : ' ETB'}</td>
                  <td>
                    <span className="status-badge" style={{background: r.isActive ? 'rgba(52, 199, 89, 0.1)' : 'rgba(255, 59, 48, 0.1)', color: r.isActive ? '#34C759' : '#FF3B30'}}>
                      {r.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <button className="btn-outline" style={{ padding: '4px 12px', fontSize: 12 }} onClick={() => handleEditRule(r)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {rules.length === 0 && !loading && (
                <tr><td colSpan="4" style={{textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)'}}>No rules found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const displayWithdrawals = withdrawals.filter(w => payoutTab === 'Pending' ? w.status === 'Pending' : w.status !== 'Pending');

  const bankNameMap = {
    '946': 'Commercial Bank of Ethiopia (CBE)',
    '855': 'Telebirr',
    '656': 'Awash Bank',
    '347': 'Bank of Abyssinia',
    '836': 'Cooperative Bank of Oromia'
  };

  const renderWithdrawals = () => (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="card-header" style={{ padding: '24px 24px 0 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h3 style={{ fontSize: 20, fontWeight: 700 }}>Payout Requests</h3>
          <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>Review and process affiliate withdrawals</p>
        </div>
        <div className="apple-segmented-control" style={{ margin: 0 }}>
          <button className={`apple-segment ${payoutTab === 'Pending' ? 'active' : ''}`} onClick={() => setPayoutTab('Pending')}>
            Pending
          </button>
          <button className={`apple-segment ${payoutTab === 'Completed' ? 'active' : ''}`} onClick={() => setPayoutTab('Completed')}>
            Completed
          </button>
        </div>
      </div>
      <div className="table-responsive" style={{ marginTop: '1rem' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Affiliate Name</th>
              <th>Method</th>
              <th>Account Details</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {displayWithdrawals.map(w => (
              <tr key={w.id}>
                <td>{new Date(w.requestedAt).toLocaleDateString()}</td>
                <td>
                  <strong style={{ fontSize: 15, color: 'var(--text-primary)' }}>{w.affiliate?.appUser?.name || 'Unknown'}</strong><br/>
                  <small style={{color: 'var(--text-secondary)', fontSize: 13}}>{w.affiliate?.appUser?.phone}</small>
                </td>
                <td style={{ fontWeight: 600 }}>{bankNameMap[w.method] || w.method}</td>
                <td>{w.accountInfo}</td>
                <td style={{ fontWeight: 700 }}>{w.amount.toLocaleString()} ETB</td>
                <td>
                  <span className="status-badge" style={{
                    background: w.status === 'Paid' ? 'rgba(52, 199, 89, 0.1)' : w.status === 'Rejected' ? 'rgba(255, 59, 48, 0.1)' : 'rgba(255, 149, 0, 0.1)',
                    color: w.status === 'Paid' ? '#34C759' : w.status === 'Rejected' ? '#FF3B30' : '#FF9500'
                  }}>
                    {w.status}
                  </span>
                </td>
                <td>
                  {w.status === 'Pending' && (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn-primary" style={{ padding: '6px 12px', fontSize: 12, background: '#34C759', border: 'none' }} onClick={() => handleProcessWithdrawal(w.id, 'Paid')}>
                        <Check size={14} style={{ marginRight: 4 }}/> Approve & Pay
                      </button>
                      <button className="btn-outline" style={{ borderColor: '#FF3B30', color: '#FF3B30', padding: '6px 12px', fontSize: 12 }} onClick={() => handleProcessWithdrawal(w.id, 'Rejected')}>
                        Reject
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {displayWithdrawals.length === 0 && !loading && (
              <tr><td colSpan="7" style={{textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)'}}>No {payoutTab.toLowerCase()} payout requests</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderMaterials = () => (
    <div className="dashboard-grid" style={{ gridTemplateColumns: '1fr 2fr', gap: 24 }}>
      <div className="card">
        <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 24 }}>{editingMaterialId ? 'Edit Material' : 'Add Material'}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label>Title</label>
            <input type="text" value={newMaterial.title} onChange={e => setNewMaterial({...newMaterial, title: e.target.value})} placeholder="e.g. Gym OS Promo Video" />
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label>Type</label>
            <select value={newMaterial.type} onChange={e => setNewMaterial({...newMaterial, type: e.target.value, url: ''})}>
              <option value="Image">Image</option>
              <option value="Video">Video</option>
              <option value="Document">Document</option>
              <option value="Copy">Copy (Text)</option>
              <option value="Tool">Tool</option>
            </select>
          </div>
          {newMaterial.type !== 'Copy' ? (
            <div className="form-group" style={{ margin: 0 }}>
              <label>Upload File {newMaterial.url && <span style={{color: '#34C759'}}>(Uploaded ✓)</span>}</label>
              <input type="file" onChange={handleFileUpload} accept={newMaterial.type === 'Image' ? 'image/*' : newMaterial.type === 'Video' ? 'video/*' : '*/*'} />
              {isUploading && <p style={{fontSize: 12, color: 'var(--text-secondary)', marginTop: 4}}>Uploading file, please wait...</p>}
            </div>
          ) : (
            <div className="form-group" style={{ margin: 0 }}>
              <label>Copy Text Snippet</label>
              <textarea style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-input)' }} rows="4" value={newMaterial.url} onChange={e => setNewMaterial({...newMaterial, url: e.target.value})} placeholder="Paste your exact copy here..." />
            </div>
          )}
          <div className="form-group" style={{ margin: 0 }}>
            <label>Description</label>
            <textarea style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-input)' }} rows="3" value={newMaterial.description} onChange={e => setNewMaterial({...newMaterial, description: e.target.value})} placeholder="Short description..." />
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn-primary" style={{ flex: 1 }} onClick={handleCreateMaterial} disabled={!newMaterial.title || !newMaterial.url}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                {editingMaterialId ? <Check size={16}/> : <Plus size={16}/>} 
                {editingMaterialId ? 'Update Material' : 'Add Material'}
              </div>
            </button>
            {editingMaterialId && (
              <button className="btn-outline" onClick={handleCancelMaterialEdit}>
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '24px 24px 0 24px' }}>
          <h3 style={{ fontSize: 20, fontWeight: 700 }}>Available Materials</h3>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>URL</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {materials.map(m => (
                <tr key={m.id}>
                  <td style={{ fontWeight: 600 }}>{m.title}<br/><small style={{color: 'var(--text-secondary)'}}>{m.description}</small></td>
                  <td><span className="badge" style={{background: 'var(--bg-hover)', color: 'var(--text-primary)'}}>{m.type}</span></td>
                  <td><a href={m.url} target="_blank" rel="noopener noreferrer" style={{color: 'var(--primary-color)', fontSize: 13}}>View Link</a></td>
                  <td>
                    <div style={{display: 'flex', gap: 8}}>
                      <button className="btn-outline" style={{ padding: '4px 12px', fontSize: 12 }} onClick={() => handleEditMaterial(m)}>Edit</button>
                      <button className="btn-outline" style={{ padding: '4px 12px', fontSize: 12, borderColor: '#EF4444', color: '#EF4444' }} onClick={() => handleDeleteMaterial(m.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {materials.length === 0 && !loading && (
                <tr><td colSpan="4" style={{textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)'}}>No materials found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  return (
    <div className="page-container" style={{ paddingBottom: 40 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Affiliates & Referrals</h1>
          <p className="page-subtitle">Manage affiliate partners, commission rules, and payouts</p>
        </div>
        <div className="apple-segmented-control">
          <button className={`apple-segment ${activeTab === 'Overview' ? 'active' : ''}`} onClick={() => setActiveTab('Overview')}>
            <Users size={16}/> Overview
          </button>
          <button className={`apple-segment ${activeTab === 'Rules' ? 'active' : ''}`} onClick={() => setActiveTab('Rules')}>
            <Percent size={16}/> Rules
          </button>
          <button className={`apple-segment ${activeTab === 'Withdrawals' ? 'active' : ''}`} onClick={() => setActiveTab('Withdrawals')}>
            <DollarSign size={16}/> Payouts
          </button>
          <button className={`apple-segment ${activeTab === 'Materials' ? 'active' : ''}`} onClick={() => setActiveTab('Materials')}>
            <Plus size={16}/> Materials
          </button>
        </div>
      </div>

      {activeTab === 'Overview' && renderOverview()}
      {activeTab === 'Rules' && renderRules()}
      {activeTab === 'Withdrawals' && renderWithdrawals()}
      {activeTab === 'Materials' && renderMaterials()}
    </div>
  );
};

export default Affiliates;
