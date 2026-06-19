import React, { useState, useEffect } from 'react';
import { Award, Zap, TrendingUp, Gift, Plus, Edit2, Trash2, CheckCircle2, X } from 'lucide-react';

import { useGlobalState } from '../context/GlobalState';

const Gamification = () => {
  const { executeAction } = useGlobalState();
  const [rules, setRules] = useState([]);
  const [logs, setLogs] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [gyms, setGyms] = useState([]);
  const [newRule, setNewRule] = useState({ title: '', targetDays: '', reward: '', gymId: '' });

  const fetchRules = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/gamification/rules`);
      const data = await res.json();
      setRules(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/gamification/logs`);
      const data = await res.json();
      setLogs(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchGyms = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/gyms`);
      const data = await res.json();
      setGyms(data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchRules();
    fetchLogs();
    fetchGyms();
  }, []);

  const handleCreateRule = async (e) => {
    e.preventDefault();
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/admin/gamification/rules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newRule.title,
          targetDays: parseInt(newRule.targetDays),
          reward: newRule.reward,
          ...(newRule.gymId ? { gymId: newRule.gymId } : {})
        })
      });
      setShowModal(false);
      setNewRule({ title: '', targetDays: '', reward: '', gymId: '' });
      executeAction('Create Rule', 'Rule created successfully');
      fetchRules();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteRule = async (id) => {
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/admin/gamification/rules/${id}`, { method: 'DELETE' });
      executeAction('Delete Rule', 'Rule deleted successfully');
      fetchRules();
    } catch (e) {
      console.error(e);
    }
  };

  const toggleDeliveryStatus = async (logId, currentStatus) => {
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/admin/gamification/logs/${logId}/delivery`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDelivered: !currentStatus })
      });
      fetchLogs();
      executeAction('Delivery Status', `Reward delivery marked as ${!currentStatus ? 'Delivered' : 'Pending'}`);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto', position: 'relative' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h2 className="page-title">Gamification & Rewards Engine</h2>
        <div className="page-actions">
          <button className="btn-primary" onClick={() => setShowModal(true)} style={{ background: 'var(--primary-color)' }}>
            <Plus size={16} style={{marginRight: 6}} /> Create New Rule
          </button>
        </div>
      </div>

      <div className="ops-kpi-grid">
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#F59E0B12', color: '#F59E0B' }}><Award size={18} /></div>
          <div><p className="ops-kpi-label">Badges Awarded Today</p><span className="ops-kpi-value">{logs.filter(l => new Date(l.issuedAt).toDateString() === new Date().toDateString()).length}</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#10B98112', color: '#10B981' }}><Zap size={18} /></div>
          <div><p className="ops-kpi-label">Active Rules</p><span className="ops-kpi-value">{rules.length}</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><Gift size={18} /></div>
          <div><p className="ops-kpi-label">Total Rewards</p><span className="ops-kpi-value">{logs.length}</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#7C3AED12', color: '#7C3AED' }}><TrendingUp size={18} /></div>
          <div><p className="ops-kpi-label">Avg Engagement Boost</p><span className="ops-kpi-value">+22%</span></div>
        </div>
      </div>

      <div className="card" style={{ padding: '24px' }}>
        <h4 style={{ fontSize: 15, fontWeight: 800, marginBottom: 20, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>Active Reward Rules</h4>
        {rules.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>No active rules found. Create one to get started.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
            {rules.map((rule) => (
              <div key={rule.id} style={{ padding: 20, background: 'var(--bg-main)', borderRadius: 16, border: `1px solid ${rule.status === 'Active' ? 'var(--primary-color)' : 'var(--border-color)'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>Streak: {rule.targetDays} Days</span>
                    <h5 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>{rule.title}</h5>
                    {rule.gym && <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, display: 'block' }}>📍 {rule.gym.gymName}</span>}
                    {!rule.gym && <span style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2, display: 'block' }}>🌍 Global Rule</span>}
                  </div>
                  <span className={`status-badge ${rule.status === 'Active' ? 'status-active' : 'status-offline'}`}>{rule.status}</span>
                </div>
                <div style={{ padding: '12px', background: 'var(--bg-hover)', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <Gift size={16} color="var(--primary-color)" />
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{rule.reward}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button className="btn-secondary" onClick={() => handleDeleteRule(rule.id)} style={{ padding: '6px 12px', fontSize: 12, color: '#EF4444' }}><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card" style={{ padding: '24px' }}>
        <h4 style={{ fontSize: 15, fontWeight: 800, marginBottom: 20, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>Recent Reward Logs</h4>
        <div style={{ overflowX: 'auto' }}>
          <table className="admin-table" style={{ marginTop: 0, minWidth: 800 }}>
            <thead>
              <tr>
                <th>User Details</th>
                <th>Gym Details</th>
                <th>Triggered Rule</th>
                <th>Reward Issued</th>
                <th>Time</th>
                <th>Delivered</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{log.user?.name || 'Unknown User'}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{log.user?.email}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{log.user?.phone}</span>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{log.gym?.gymName}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{log.gym?.address}</span>
                    </div>
                  </td>
                  <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{log.rule?.title}</td>
                  <td>
                    <span style={{ padding: '4px 8px', background: '#10B98115', color: '#10B981', borderRadius: 6, fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <CheckCircle2 size={12} /> {log.rule?.reward}
                    </span>
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{new Date(log.issuedAt).toLocaleString()}</td>
                  <td>
                    <input 
                      type="checkbox" 
                      checked={log.isDelivered} 
                      onChange={() => toggleDeliveryStatus(log.id, log.isDelivered)}
                      style={{ cursor: 'pointer', width: 16, height: 16, accentColor: 'var(--primary-color)' }}
                    />
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 20 }}>No logs found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="card" style={{ padding: 24, width: 400, maxWidth: '90%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 800 }}>Create Reward Rule</h3>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}><X size={20}/></button>
            </div>
            <form onSubmit={handleCreateRule} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>Rule Title</label>
                <input required type="text" className="login-input" placeholder="e.g. 60-Day Streak" value={newRule.title} onChange={e => setNewRule({...newRule, title: e.target.value})} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>Target Streak Days</label>
                <input required type="number" className="login-input" placeholder="e.g. 60" value={newRule.targetDays} onChange={e => setNewRule({...newRule, targetDays: e.target.value})} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>Reward</label>
                <input required type="text" className="login-input" placeholder="e.g. Free Protein Shake" value={newRule.reward} onChange={e => setNewRule({...newRule, reward: e.target.value})} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>Target Gym House (Optional)</label>
                <select 
                  className="login-input" 
                  style={{ width: '100%', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-main)', color: 'var(--text-primary)', fontSize: '14px', appearance: 'none' }}
                  value={newRule.gymId} 
                  onChange={e => setNewRule({...newRule, gymId: e.target.value})}
                >
                  <option value="">🌍 Global (All Gyms)</option>
                  {gyms.map(gym => (
                    <option key={gym.id} value={gym.id}>{gym.gymName} ({gym.address})</option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn-primary" style={{ marginTop: 10 }}>Save Rule</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Gamification;

