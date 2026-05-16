import React from 'react';
import { Eye, CheckCircle, AlertCircle, RefreshCw, Filter, BrainCircuit, Activity } from 'lucide-react';

import { useGlobalState } from '../context/GlobalState';

const AIVisionLog = () => {
  const { executeAction } = useGlobalState();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h2 className="page-title">AI Vision Moderation Log</h2>
        <div className="page-actions">
          <button className="btn-secondary" onClick={() => executeAction('Filter Logs', 'Loading filters...') }><Filter size={16} style={{marginRight: 6}}/> Filter Flags</button>
          <button className="btn-primary" onClick={() => executeAction('Force Retrain', 'Initiating model transfer learning...', 3000)} style={{ background: 'var(--primary-color)' }}><BrainCircuit size={16} style={{marginRight: 6}}/> Force Model Retrain</button>
        </div>
      </div>

      <div className="ops-kpi-grid">
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#7C3AED12', color: '#7C3AED' }}><Eye size={18} /></div>
          <div><p className="ops-kpi-label">Total Scans Today</p><span className="ops-kpi-value">4,281</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#10B98112', color: '#10B981' }}><CheckCircle size={18} /></div>
          <div><p className="ops-kpi-label">High Confidence (&gt;90%)</p><span className="ops-kpi-value">88.5%</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#EF444412', color: '#EF4444' }}><AlertCircle size={18} /></div>
          <div><p className="ops-kpi-label">User Reported Errors</p><span className="ops-kpi-value">12</span></div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><Activity size={18} /></div>
          <div><p className="ops-kpi-label">Avg Inference Time</p><span className="ops-kpi-value">1.2s</span></div>
        </div>
      </div>

      <div className="card" style={{ padding: '24px' }}>
        <h4 style={{ fontSize: 15, fontWeight: 800, marginBottom: 20, color: 'var(--text-primary)', fontFamily: "'Outfit','Inter',sans-serif" }}>Recent Scans Requiring Moderation</h4>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {[
            { id: 'SCN-8821', user: 'Tahir Adem', predicted: 'Grilled Chicken Salad', confidence: 65, status: 'Flagged by System', time: '5 mins ago', actual: '' },
            { id: 'SCN-8820', user: 'Dawit M.', predicted: 'Beef Tibs', confidence: 42, status: 'User Reported Incorrect', time: '12 mins ago', actual: 'Shiro Wot' },
            { id: 'SCN-8819', user: 'Sara K.', predicted: 'Protein Shake', confidence: 78, status: 'Low Confidence', time: '25 mins ago', actual: '' },
          ].map((log) => (
            <div key={log.id} style={{ display: 'flex', gap: 20, padding: 20, background: 'var(--bg-main)', borderRadius: 16, border: '1px solid var(--border-color)' }}>
              <div style={{ width: 120, height: 120, borderRadius: 12, background: 'var(--bg-hover)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
                {/* Mock Image Placeholder */}
                <Eye size={32} opacity={0.5} />
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h5 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px 0' }}>AI Prediction: {log.predicted}</h5>
                    <span style={{ fontSize: 12, padding: '4px 8px', borderRadius: 8, background: '#EF444415', color: '#EF4444', fontWeight: 600 }}>{log.status}</span>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>Scan ID: {log.id} • User: {log.user} • {log.time}</p>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
                    <div style={{ flex: 1, height: 6, background: 'var(--bg-hover)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${log.confidence}%`, background: log.confidence > 80 ? '#10B981' : log.confidence > 50 ? '#F59E0B' : '#EF4444' }} />
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{log.confidence}% Confidence</span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                  {log.actual ? (
                    <div style={{ padding: '8px 12px', background: '#10B98115', color: '#10B981', borderRadius: 8, fontSize: 12, fontWeight: 600, flex: 1 }}>
                      Corrected to: {log.actual}
                    </div>
                  ) : (
                    <input type="text" placeholder="Correct the prediction..." style={{ flex: 1, padding: '8px 12px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8, color: 'var(--text-primary)', fontSize: 13 }} />
                  )}
                  <button className="btn-primary" onClick={() => executeAction('Verify Model', 'Uploading corrected tensors...')} style={{ background: '#10B981', padding: '8px 16px' }}>Verify & Train</button>
                  <button className="btn-secondary" onClick={() => executeAction('Discard Log', 'Removing scan from queue...', 800)} style={{ padding: '8px 16px' }}>Discard</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AIVisionLog;
