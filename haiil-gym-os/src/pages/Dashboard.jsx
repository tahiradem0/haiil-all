import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, DollarSign, Activity, Wifi, WifiOff, Smartphone,
  TrendingUp, Zap, ChevronDown, Dumbbell,
} from 'lucide-react';
import { useGym } from '../context/GymContext';

const Dashboard = () => {
  const {
    members, transactions, checkedInCount,
    activeMembers, gymProfile, hqAnnouncements, gymFullSignal,
    appLinkedCount, liveLogs, monthlyRevenue,
    busyEquipmentCount, idleEquipmentCount, maintenanceCount, equipment,
  } = useGym();

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const currentMonthRevenue = monthlyRevenue[currentMonthKey] || 0;

  // Build last 6 months for revenue display
  const revenueMonths = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en', { month: 'short', year: '2-digit' });
    revenueMonths.push({ key, label, total: monthlyRevenue[key] || 0 });
  }

  const [showAnnouncements, setShowAnnouncements] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      {/* Welcome Hero */}
      <div style={{
        background: 'linear-gradient(135deg, #6D28D9, #8B5CF6)',
        borderRadius: 'var(--radius-xl)',
        padding: '40px',
        color: 'white',
        position: 'relative',
        overflow: 'hidden',
        boxShadow: '0 20px 40px rgba(109, 40, 217, 0.2)'
      }}>
        <div style={{ position: 'absolute', right: '10%', top: '20%', opacity: 0.5, fontSize: '100px', lineHeight: 1 }}>✦</div>
        <div style={{ position: 'absolute', right: '30%', bottom: '10%', opacity: 0.2, fontSize: '60px', lineHeight: 1 }}>✦</div>
        <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px', opacity: 0.8 }}>Dashboard Overview</p>
        <h1 style={{ fontSize: '32px', fontWeight: 800, maxWidth: '70%', lineHeight: 1.2, marginBottom: '12px' }}>
          Welcome back, {gymProfile.name}
        </h1>
        <p style={{ fontSize: '14px', opacity: 0.75, maxWidth: '60%' }}>
          {activeMembers} active members · {checkedInCount} checked in now · {currentMonthRevenue.toLocaleString()} ETB this month
        </p>
      </div>

      {/* KPI Pills Row */}
      <div style={{ display: 'flex', gap: '16px' }}>
        {/* Live Capacity */}
        <div className="card" style={{ flex: 1, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', borderRadius: '40px' }}>
          <div style={{ padding: '12px', borderRadius: '50%', background: 'var(--primary-faint)', color: 'var(--primary-light)' }}><Users size={20} /></div>
          <div>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{checkedInCount}/{gymProfile.maxCapacity} Capacity</p>
            <h4 style={{ fontSize: '15px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              Live Status
              {gymFullSignal && <span style={{ fontSize: '10px', background: 'var(--danger)', color: 'white', padding: '2px 8px', borderRadius: '40px', fontWeight: 600 }}>FULL</span>}
            </h4>
          </div>
        </div>
        {/* Monthly Revenue */}
        <div className="card" style={{ flex: 1, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', borderRadius: '40px' }}>
          <div style={{ padding: '12px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)' }}><DollarSign size={20} /></div>
          <div>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>This Month</p>
            <h4 style={{ fontSize: '15px', fontWeight: 700 }}>{currentMonthRevenue.toLocaleString()} ETB</h4>
          </div>
        </div>
        {/* Equipment Live */}
        <div className="card" style={{ flex: 1, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', borderRadius: '40px' }}>
          <div style={{ padding: '12px', borderRadius: '50%', background: 'rgba(59, 130, 246, 0.1)', color: 'var(--info)' }}><Dumbbell size={20} /></div>
          <div>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{busyEquipmentCount} Busy · {idleEquipmentCount} Idle · {maintenanceCount} Down</p>
            <h4 style={{ fontSize: '15px', fontWeight: 700 }}>Equipment Live</h4>
          </div>
        </div>
        {/* App Linked */}
        <div className="card" style={{ flex: 1, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', borderRadius: '40px' }}>
          <div style={{ padding: '12px', borderRadius: '50%', background: 'rgba(139, 92, 246, 0.1)', color: 'var(--primary-light)' }}><Smartphone size={20} /></div>
          <div>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{appLinkedCount}/{members.length} Linked</p>
            <h4 style={{ fontSize: '15px', fontWeight: 700 }}>Haiil App</h4>
          </div>
        </div>
      </div>

      {/* Main Content — Two Columns */}
      <div style={{ display: 'flex', gap: '32px' }}>
        {/* Left — Revenue Chart + Tables */}
        <div style={{ flex: 2, display: 'flex', flexDirection: 'column', gap: '32px' }}>
          {/* Monthly Revenue — Area Line Chart */}
          <div className="card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Monthly Revenue</h2>
              <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Last 6 months</span>
            </div>
            {(() => {
              const chartW = 600, chartH = 180, padL = 60, padR = 20, padT = 20, padB = 40;
              const innerW = chartW - padL - padR;
              const innerH = chartH - padT - padB;
              const max = Math.max(...revenueMonths.map(m => m.total), 1);
              const points = revenueMonths.map((m, i) => ({
                x: padL + (i / Math.max(revenueMonths.length - 1, 1)) * innerW,
                y: padT + innerH - (m.total / max) * innerH,
                ...m,
              }));
              // Smooth bezier path
              const lineD = points.map((p, i) => {
                if (i === 0) return `M ${p.x} ${p.y}`;
                const prev = points[i - 1];
                const cpx = (prev.x + p.x) / 2;
                return `C ${cpx} ${prev.y}, ${cpx} ${p.y}, ${p.x} ${p.y}`;
              }).join(' ');
              const areaD = lineD + ` L ${points[points.length - 1].x} ${padT + innerH} L ${points[0].x} ${padT + innerH} Z`;
              // Y-axis grid lines
              const gridLines = 4;
              const gridValues = Array.from({ length: gridLines + 1 }, (_, i) => Math.round((max / gridLines) * i));

              return (
                <svg viewBox={`0 0 ${chartW} ${chartH}`} style={{ width: '100%', height: 'auto' }}>
                  <defs>
                    <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary-light)" stopOpacity="0.15" />
                      <stop offset="100%" stopColor="var(--primary-light)" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  {/* Grid lines + Y labels */}
                  {gridValues.map((val, i) => {
                    const y = padT + innerH - (val / max) * innerH;
                    return (
                      <g key={i}>
                        <line x1={padL} x2={chartW - padR} y1={y} y2={y} stroke="var(--border-color)" strokeWidth="1" strokeDasharray={i === 0 ? '0' : '4 4'} />
                        <text x={padL - 10} y={y + 4} textAnchor="end" fill="var(--text-muted)" fontSize="10" fontFamily="Inter, sans-serif">
                          {val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}
                        </text>
                      </g>
                    );
                  })}
                  {/* Area fill */}
                  <path d={areaD} fill="url(#areaGrad)" />
                  {/* Line */}
                  <path d={lineD} fill="none" stroke="var(--primary-light)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  {/* Dots + X labels */}
                  {points.map((p, i) => (
                    <g key={i}>
                      <circle cx={p.x} cy={p.y} r={p.key === currentMonthKey ? 5 : 3} fill={p.key === currentMonthKey ? 'var(--primary-light)' : 'var(--text-muted)'} stroke="var(--bg-card)" strokeWidth="2" />
                      {p.key === currentMonthKey && (
                        <text x={p.x} y={p.y - 12} textAnchor="middle" fill="var(--primary-light)" fontSize="11" fontWeight="700" fontFamily="Inter, sans-serif">
                          {p.total >= 1000 ? `${(p.total / 1000).toFixed(1)}k` : p.total}
                        </text>
                      )}
                      <text x={p.x} y={chartH - 8} textAnchor="middle" fill="var(--text-muted)" fontSize="10" fontWeight="600" fontFamily="Inter, sans-serif">
                        {p.label}
                      </text>
                    </g>
                  ))}
                </svg>
              );
            })()}
          </div>

          {/* Recent Payments + Latest Walk-ins — vertical stack */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Recent Payments */}
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Recent Payments</h2>
                <Link to="/billing" style={{ color: 'var(--primary-light)', fontWeight: 600, fontSize: '13px', textDecoration: 'none' }}>View All</Link>
              </div>
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Amount</th>
                      <th>Method</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.slice(0, 5).map((trx) => (
                      <tr key={trx.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--primary-faint)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--primary-light)', fontSize: '12px' }}>
                              {(trx.member || '?').charAt(0)}
                            </div>
                            <div>
                              <p style={{ fontWeight: 600, fontSize: '13px' }}>{trx.member}</p>
                              <p style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{trx.date}</p>
                            </div>
                          </div>
                        </td>
                        <td style={{ fontWeight: 700, color: 'var(--success)', fontSize: '13px' }}>
                          {typeof trx.amount === 'number' ? trx.amount.toLocaleString() : trx.amount} ETB
                        </td>
                        <td>
                          <span className={`badge ${trx.method === 'Cash' ? 'badge-warning' : 'badge-success'}`} style={{ fontSize: '10px' }}>{trx.method || '—'}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Entry Log */}
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Entry Log</h2>
                <Link to="/attendance" style={{ color: 'var(--primary-light)', fontWeight: 600, fontSize: '13px', textDecoration: 'none' }}>View All</Link>
              </div>
              <div className="card" style={{ padding: '16px', overflow: 'hidden' }}>
                <div style={{ maxHeight: '350px', overflowY: 'auto', paddingRight: '8px' }} className="custom-scrollbar">
                  {liveLogs.length === 0 ? (
                    <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px', padding: '20px 0' }}>No entries today.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {liveLogs.slice(0, 30).map((log, i) => (
                        <div key={i} style={{ 
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
                          padding: '12px', background: 'var(--bg-hover)', borderRadius: '12px',
                          transition: 'all 0.2s ease', cursor: 'default'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{ 
                              width: 36, height: 36, borderRadius: '10px', 
                              background: log.status === 'Success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', 
                              display: 'flex', alignItems: 'center', justifyContent: 'center', 
                              fontWeight: 700, color: log.status === 'Success' ? 'var(--success)' : 'var(--danger)', fontSize: '14px' 
                            }}>
                              {(log.member || '?').charAt(0)}
                            </div>
                            <div>
                              <p style={{ fontWeight: 600, fontSize: '14px', color: 'var(--text-primary)' }}>{log.member}</p>
                              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '2px' }}>
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{log.time}</span>
                                <span style={{ width: 4, height: 4, borderRadius: 2, background: 'var(--border-color)' }} />
                                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{log.method}</span>
                              </div>
                            </div>
                          </div>
                          <div>
                            {log.status === 'Success' ? (
                              <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}>Granted</div>
                            ) : (
                              <div style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}>Denied</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Gym Live Status Card */}
          <div className="card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px' }}>Gym Live Status</h3>
            {/* Capacity Bar */}
            <div style={{ marginBottom: '20px' }}>
              <div style={{ height: '14px', background: 'var(--bg-hover)', borderRadius: '40px', overflow: 'hidden' }}>
                <div style={{
                  height: '100%',
                  width: `${Math.min((checkedInCount / gymProfile.maxCapacity) * 100, 100)}%`,
                  background: gymFullSignal ? 'var(--danger)' : checkedInCount > gymProfile.maxCapacity * 0.7 ? 'var(--warning)' : 'var(--success)',
                  borderRadius: '40px',
                  transition: 'all 0.5s ease',
                }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                <span><strong style={{ color: 'var(--text-primary)' }}>{checkedInCount}</strong> inside now</span>
                <span>Max {gymProfile.maxCapacity}</span>
              </div>
            </div>
            {/* Hardware Status */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {gymProfile.hardware.status === 'Online' ? <Wifi size={16} color="var(--success)" /> : <WifiOff size={16} color="var(--danger)" />}
                <span style={{ fontSize: '13px', fontWeight: 600 }}>Smart Door</span>
              </div>
              <span className={`badge ${gymProfile.hardware.status === 'Online' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '10px' }}>{gymProfile.hardware.status}</span>
            </div>
            {/* Hub Score */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <TrendingUp size={16} color="var(--primary-light)" />
                <span style={{ fontSize: '13px', fontWeight: 600 }}>Hub Score</span>
              </div>
              <span style={{ fontSize: '14px', fontWeight: 800, color: 'var(--primary-light)' }}>{gymProfile.hubScore}/1000</span>
            </div>
          </div>

          {/* HQ Announcements — Collapsible Banner */}
          <div className="card" style={{ padding: '0', overflow: 'hidden', border: '1px solid var(--warning)', background: 'rgba(245, 158, 11, 0.03)' }}>
            <button
              onClick={() => setShowAnnouncements(!showAnnouncements)}
              style={{
                width: '100%', padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-primary)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Zap size={16} color="var(--warning)" />
                <span style={{ fontSize: '14px', fontWeight: 700 }}>HQ Announcements</span>
                <span className="badge badge-warning" style={{ fontSize: '10px' }}>{hqAnnouncements.length}</span>
              </div>
              <ChevronDown size={16} style={{ transform: showAnnouncements ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s' }} />
            </button>
            {showAnnouncements && (
              <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {hqAnnouncements.map((ann) => (
                  <div key={ann.id} style={{
                    padding: '12px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-hover)',
                    borderLeft: `4px solid ${ann.type === 'maintenance' ? 'var(--warning)' : ann.type === 'feature' ? 'var(--success)' : 'var(--info)'}`,
                  }}>
                    <p style={{ fontSize: '13px', fontWeight: 700, marginBottom: '4px' }}>{ann.title}</p>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{ann.body}</p>
                    <p style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '6px' }}>{ann.date}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Equipment Status Summary */}
          <div className="card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700 }}>Equipment Status</h3>
              <Link to="/equipment" style={{ color: 'var(--primary-light)', fontWeight: 600, fontSize: '12px', textDecoration: 'none' }}>Manage</Link>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {equipment.slice(0, 5).map((eq) => {
                const dotColor = eq.busyStatus === 'Busy' ? 'var(--warning)' : eq.busyStatus === 'Offline' ? 'var(--danger)' : 'var(--success)';
                return (
                  <div key={eq.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: dotColor }} />
                      <span style={{ fontSize: '13px', fontWeight: 600 }}>{eq.name}</span>
                    </div>
                    <span style={{ fontSize: '11px', color: dotColor, fontWeight: 600 }}>{eq.busyStatus}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
