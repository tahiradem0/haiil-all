import React, { useState } from 'react';
import { Award, Zap, TrendingUp, Gift, Plus, Edit2, Trash2, CheckCircle2 } from 'lucide-react';

import { useGlobalState } from '../context/GlobalState';

const GAMIFICATION_RULES = [
  { id: 'R-01', title: '7-Day Streak', reward: 'Bronze Badge + 50 Points', status: 'Active' },
  { id: 'R-02', title: '30-Day Streak', reward: '10% Marketplace Discount', status: 'Active' },
  { id: 'R-03', title: 'First 10 Workouts', reward: 'Free Protein Shake Coupon', status: 'Active' },
  { id: 'R-04', title: 'Perfect Month (Nutrition)', reward: 'Gold Badge + 500 Points', status: 'Paused' },
];

const Gamification = () => {
  const { executeAction } = useGlobalState();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h2 className="page-title">Gamification & Rewards Engine</h2>
        <div className="page-actions">
          <button className="btn-primary" onClick={() => executeAction('Create Rule', 'Opening reward builder...')} style={{ background: 'var(--primary-color)' }}><Plus size={16} style={{marginRight: 6}} /> Create New Rule</button>
        </div>
      </div>

      <div className="ops-kpi-grid">
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#F59E0B12', color: '#F59E0B' }}><Award size={18} /></div>
          <div><p className="ops-kpi-label">Badges Awarded Today</p><span className="ops-kpi-value">142</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#10B98112', color: '#10B981' }}><Zap size={18} /></div>
          <div><p className="ops-kpi-label">Active Streaks (&gt;7 Days)</p><span className="ops-kpi-value">1,824</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><Gift size={18} /></div>
          <div><p className="ops-kpi-label">Coupons Redeemed</p><span className="ops-kpi-value">84</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#7C3AED12', color: '#7C3AED' }}><TrendingUp size={18} /></div>
          <div><p className="ops-kpi-label">Avg Engagement Boost</p><span className="ops-kpi-value">+22%</span></div>
        </div>
      </div>

      <div className="card" style={{ padding: '24px' }}>
        <h4 style={{ fontSize: 15, fontWeight: 800, marginBottom: 20, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>Active Reward Rules</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {GAMIFICATION_RULES.map((rule) => (
            <div key={rule.id} style={{ padding: 20, background: 'var(--bg-main)', borderRadius: 16, border: `1px solid ${rule.status === 'Active' ? 'var(--primary-color)' : 'var(--border-color)'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{rule.id}</span>
                  <h5 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>{rule.title}</h5>
                </div>
                <span className={`status-badge ${rule.status === 'Active' ? 'status-active' : 'status-offline'}`}>{rule.status}</span>
              </div>
              <div style={{ padding: '12px', background: 'var(--bg-hover)', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <Gift size={16} color="var(--primary-color)" />
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{rule.reward}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button className="btn-secondary" onClick={() => executeAction(`Edit ${rule.id}`, 'Fetching rule config...')} style={{ padding: '6px 12px', fontSize: 12 }}><Edit2 size={14} style={{marginRight: 4}}/> Edit</button>
                <button className="btn-secondary" onClick={() => executeAction(`Delete ${rule.id}`, 'Removing rule from engine...', 800)} style={{ padding: '6px 12px', fontSize: 12, color: '#EF4444' }}><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ padding: '24px' }}>
        <h4 style={{ fontSize: 15, fontWeight: 800, marginBottom: 20, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>Recent Reward Logs</h4>
        <table className="admin-table" style={{ marginTop: 0 }}>
          <thead>
            <tr>
              <th>User</th>
              <th>Triggered Rule</th>
              <th>Reward Issued</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {[
              { user: 'Tahir Adem', rule: '30-Day Streak', reward: '10% Marketplace Discount', time: '10 mins ago' },
              { user: 'Sara K.', rule: 'First 10 Workouts', reward: 'Free Protein Shake Coupon', time: '1 hour ago' },
              { user: 'Dawit M.', rule: '7-Day Streak', reward: 'Bronze Badge + 50 Points', time: '2 hours ago' },
            ].map((log, i) => (
              <tr key={i}>
                <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{log.user}</td>
                <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{log.rule}</td>
                <td>
                  <span style={{ padding: '4px 8px', background: '#10B98115', color: '#10B981', borderRadius: 6, fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <CheckCircle2 size={12} /> {log.reward}
                  </span>
                </td>
                <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{log.time}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Gamification;
