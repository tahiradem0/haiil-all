import React from 'react';
import { Battery, Wifi, WifiOff, RefreshCw, MoreVertical, Cpu, CheckCircle, AlertCircle, ArrowUpRight } from 'lucide-react';
import {
  BarChart, Bar, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Cell
} from 'recharts';
import { useGlobalState } from '../context/GlobalState';

const fleetHealth = [
  { name: 'Online', value: 4, color: '#10B981' },
  { name: 'Offline', value: 1, color: '#EF4444' },
  { name: 'Reboot', value: 1, color: '#F59E0B' },
];

const batteryData = [
  { id: 'HW-001', level: 92 }, { id: 'HW-002', level: 78 },
  { id: 'HW-003', level: 45 }, { id: 'HW-004', level: 88 },
  { id: 'HW-005', level: 15 }, { id: 'HW-006', level: 95 },
];

const PremiumTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="premium-tooltip">
      <p className="premium-tooltip-label">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="premium-tooltip-row">
          <span className="premium-tooltip-dot" style={{ background: p.color || '#7C3AED' }} />
          <span className="premium-tooltip-name">{p.name}</span>
          <span className="premium-tooltip-val" style={{ color: p.color || '#7C3AED' }}>{p.value}%</span>
        </div>
      ))}
    </div>
  );
};

const Hardware = () => {
  const { doors, setDoors, executeAction } = useGlobalState();

  const handleReboot = (id) => {
    executeAction(`Reboot ${id}`, 'Initiating hardware restart sequence...', 3000);
    setDoors(doors.map(d => d.id === id ? { ...d, status: 'offline', lastSync: 'Rebooting...' } : d));
    
    // Simulate coming back online
    setTimeout(() => {
      setDoors(current => current.map(d => d.id === id ? { ...d, status: 'online', lastSync: 'Just now' } : d));
    }, 3000);
  };

  const onlineCount = doors.filter(d => d.status === 'online').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, overflowY: 'auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h2 className="page-title">Smart Door Fleet Management</h2>
        <div className="page-actions">
          <button className="btn-secondary" onClick={() => executeAction('Export Logs', 'Downloading system logs...', 1500)}>Export Logs</button>
          <button className="btn-primary" onClick={() => executeAction('Provision Hardware', 'Scanning network for unprovisioned devices...')}>Provision New Hardware</button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="ops-kpi-grid">
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><Cpu size={18} /></div>
          <div>
            <p className="ops-kpi-label">Total Devices</p>
            <span className="ops-kpi-value">{doors.length}</span>
          </div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#10B98112', color: '#10B981' }}><CheckCircle size={18} /></div>
          <div>
            <p className="ops-kpi-label">Online</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="ops-kpi-value">{onlineCount}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#10B981', display: 'flex', alignItems: 'center', gap: 2 }}><ArrowUpRight size={11} />{Math.round(onlineCount/doors.length*100)}%</span>
            </div>
          </div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#EF444412', color: '#EF4444' }}><AlertCircle size={18} /></div>
          <div>
            <p className="ops-kpi-label">Offline</p>
            <span className="ops-kpi-value">{doors.length - onlineCount}</span>
          </div>
        </div>
        <div className="ops-kpi">
          <div className="ops-kpi-icon" style={{ background: '#F59E0B12', color: '#F59E0B' }}><Battery size={18} /></div>
          <div>
            <p className="ops-kpi-label">Avg Battery</p>
            <span className="ops-kpi-value">69%</span>
          </div>
        </div>
      </div>

      {/* Battery Health Chart */}
      <div className="card chart-card chart-card-premium accent-blue" style={{ padding: '20px 22px' }}>
        <div className="chart-header-premium">
          <div className="chart-header-left">
            <div className="chart-header-icon" style={{ background: '#0EA5E912', color: '#0EA5E9' }}><Battery size={16} /></div>
            <div className="chart-header-text"><h4>Fleet Battery Health</h4><p>Battery levels across all devices</p></div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={batteryData} barSize={28} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
            <defs>
              <linearGradient id="battGood" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity={1} />
                <stop offset="100%" stopColor="#059669" stopOpacity={0.7} />
              </linearGradient>
              <linearGradient id="battWarn" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F59E0B" stopOpacity={1} />
                <stop offset="100%" stopColor="#D97706" stopOpacity={0.7} />
              </linearGradient>
              <linearGradient id="battCrit" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EF4444" stopOpacity={1} />
                <stop offset="100%" stopColor="#DC2626" stopOpacity={0.7} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.3} />
            <XAxis dataKey="id" tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 600 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: 'var(--text-secondary)', fontWeight: 500 }} axisLine={false} tickLine={false} domain={[0, 100]} tickFormatter={v => `${v}%`} />
            <Tooltip content={<PremiumTooltip />} />
            <Bar dataKey="level" name="Battery" radius={[8, 8, 2, 2]}>
              {batteryData.map((d, i) => (
                <Cell key={i} fill={d.level > 60 ? 'url(#battGood)' : d.level > 30 ? 'url(#battWarn)' : 'url(#battCrit)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="chart-metrics-strip">
          <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#10B981' }} /><div><p className="chart-metric-label">Healthy (&gt;60%)</p><p className="chart-metric-value">4</p></div></div>
          <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#F59E0B' }} /><div><p className="chart-metric-label">Warning</p><p className="chart-metric-value">1</p></div></div>
          <div className="chart-metric"><div className="chart-metric-dot" style={{ background: '#EF4444' }} /><div><p className="chart-metric-label">Critical</p><p className="chart-metric-value">1</p></div></div>
        </div>
      </div>

      {/* Device Table */}
      <div className="card" style={{ padding: '18px 20px' }}>
        <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}>Device Registry</h4>
        <table className="admin-table" style={{ marginTop: 0 }}>
          <thead>
            <tr>
              <th>Hardware MAC</th>
              <th>Assigned Gym</th>
              <th>Placement</th>
              <th>Battery Level</th>
              <th>Connection Status</th>
              <th>Last Sync</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {doors.map((door) => (
              <tr key={door.id}>
                <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{door.id}</td>
                <td>{door.gym}</td>
                <td>{door.type}</td>
                <td>
                   <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Battery size={16} color={door.battery > 20 ? '#10B981' : '#EF4444'} />
                      <span>{door.battery}%</span>
                   </div>
                </td>
                <td>
                  {door.status === 'online' ? 
                    <span className="status-badge status-active" style={{ display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}><Wifi size={12}/> Online</span> : 
                    <span className="status-badge status-offline" style={{ display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}><WifiOff size={12}/> {door.lastSync === 'Rebooting...' ? 'Rebooting' : 'Offline'}</span>
                  }
                </td>
                <td style={{ color: 'var(--text-secondary)' }}>{door.lastSync}</td>
                <td>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button className="action-btn" onClick={() => handleReboot(door.id)} title="Remote Reboot"><RefreshCw size={16} className={door.lastSync === 'Rebooting...' ? 'spinning' : ''} /></button>
                    <button className="action-btn"><MoreVertical size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Hardware;
