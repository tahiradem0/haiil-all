import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Search, CheckSquare, Square, Users, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useGym } from '../context/GymContext';

const Attendance = () => {
  const { members, liveLogs, toggleCheckIn, checkOutMember, checkedInCount, gymProfile, gymFullSignal, fetchAttendanceLogs, fetchMembersCheckIn } = useGym();
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);

  const visibleMembers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return members;
    return members.filter(m => String(m.name || '').toLowerCase().includes(term));
  }, [members, search]);

  // Load real attendance data from the backend on mount
  useEffect(() => {
    if (fetchAttendanceLogs) fetchAttendanceLogs();
    if (fetchMembersCheckIn) fetchMembersCheckIn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // One box does both: a click checks the member in, a second click checks
  // them out. The backend keeps one attendance day either way.
  const handleToggle = async (m) => {
    if (busyId) return;
    setBusyId(m.id);
    try {
      if (m.checkedIn) {
        const ok = await checkOutMember(m.id);
        toast[ok ? 'success' : 'error'](ok ? `${m.name} checked out` : 'Could not check out');
      } else {
        await toggleCheckIn(m.id);
        toast.success(`${m.name} checked in`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleManualRefresh = () => {
    if (fetchAttendanceLogs) fetchAttendanceLogs();
    if (fetchMembersCheckIn) fetchMembersCheckIn();
  };

  const checkedInMembers = members.filter(m => m.checkedIn);
  const capacityPercent = Math.min((checkedInCount / gymProfile.maxCapacity) * 100, 100);

  return (
    <div style={{ display: 'flex', gap: '24px' }}>
      <div style={{ flex: 2, display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ fontSize: '24px', fontWeight: 800 }}>Attendance & Access</h1>
            <p style={{ color: 'var(--text-secondary)' }}>Live gym status, check-ins, and smart door feed.</p>
          </div>
          <button 
            onClick={handleManualRefresh}
            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            <Clock size={16} /> Refresh
          </button>
        </div>

        {/* Live Gym Status Banner */}
        <div className="card" style={{
          padding: '24px',
          background: gymFullSignal ? 'rgba(239, 68, 68, 0.05)' : 'rgba(16, 185, 129, 0.05)',
          border: `1px solid ${gymFullSignal ? 'var(--danger)' : 'var(--success)'}`,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: 12, height: 12, borderRadius: '50%', background: gymFullSignal ? 'var(--danger)' : 'var(--success)', animation: 'pulse 2s infinite' }} />
              <h3 style={{ fontSize: '20px', fontWeight: 800 }}>
                {checkedInCount} {checkedInCount === 1 ? 'Person' : 'People'} Inside
              </h3>
              {gymFullSignal && (
                <span style={{ fontSize: '12px', background: 'var(--danger)', color: 'white', padding: '4px 12px', borderRadius: '40px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <AlertTriangle size={12} /> GYM FULL
                </span>
              )}
            </div>
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Max Capacity: {gymProfile.maxCapacity}
            </span>
          </div>
          {/* Capacity Bar */}
          <div style={{ height: '16px', background: 'var(--bg-card)', borderRadius: '40px', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${capacityPercent}%`,
              background: gymFullSignal ? 'var(--danger)' : capacityPercent > 70 ? 'var(--warning)' : 'var(--success)',
              borderRadius: '40px',
              transition: 'all 0.5s ease',
            }} />
          </div>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px' }}>
            {Math.round(capacityPercent)}% occupied · {gymProfile.maxCapacity - checkedInCount} spots available
          </p>

          {/* Currently Inside Avatars */}
          {checkedInMembers.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', marginTop: '16px', flexWrap: 'wrap' }}>
              {checkedInMembers.map(m => (
                <div key={m.id} style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  padding: '6px 12px 6px 6px', background: 'var(--bg-card)',
                  borderRadius: '40px', fontSize: '13px', fontWeight: 600,
                }}>
                  <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--primary-faint)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--primary-light)', fontSize: '11px' }}>
                    {m.name.charAt(0)}
                  </div>
                  {m.name.split(' ')[0]}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Member Check-in List */}
        <div className="card" style={{ padding: '0', display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div style={{ padding: '24px', borderBottom: '1px solid var(--border-color)' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Member Check-in List</h3>
            <div className="search-bar" style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '16px', top: '16px', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                className="input-field"
                placeholder="Search member to check in..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: '100%', paddingLeft: '44px', borderRadius: '40px' }}
              />
            </div>
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th style={{ paddingLeft: '32px', width: '60px' }}>In</th>
                <th>Member</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Last Check-in</th>
                <th>Check-out</th>
              </tr>
            </thead>
            <tbody>
              {visibleMembers.map((m) => (
                <tr key={m.id} style={{ background: m.checkedIn ? 'var(--bg-hover)' : 'transparent' }}>
                  <td style={{ paddingLeft: '32px' }}>
                    <button
                      disabled={busyId === m.id}
                      title={m.checkedIn ? 'Check out this member' : 'Check in manually'}
                      style={{ background: 'transparent', border: 'none', cursor: busyId === m.id ? 'wait' : 'pointer', color: m.checkedIn ? 'var(--success)' : 'var(--text-secondary)' }}
                      onClick={() => handleToggle(m)}
                    >
                      {m.checkedIn ? <CheckSquare size={24} /> : <Square size={24} />}
                    </button>
                  </td>
                  <td style={{ fontWeight: 600 }}>{m.name}</td>
                  <td><span className="badge badge-primary" style={{ fontSize: '11px' }}>{m.plan}</span></td>
                  <td><span className={`badge ${m.status === 'Active' ? 'badge-success' : 'badge-warning'}`}>{m.status}</span></td>
                  <td style={{ color: 'var(--text-secondary)' }}>{m.lastCheckIn}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>
                    {m.checkedOutAt ? `Out · ${m.checkedOutAt}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right Sidebar — Entry Log */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div className="card glass-panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid var(--border-color)', paddingBottom: '20px', marginBottom: '20px' }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--success)', animation: 'pulse 2s infinite' }}></div>
            <h3 style={{ fontSize: '18px', fontWeight: 700 }}>Entry Log</h3>
          </div>

          <div style={{ maxHeight: 'calc(100vh - 250px)', overflowY: 'auto', paddingRight: '8px' }} className="custom-scrollbar">
            {liveLogs.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px', padding: '20px 0' }}>No entries today.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {liveLogs.map((log, i) => (
                  <div key={log.id || i} style={{ 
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
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{log.date ? `${log.date} · ` : ''}{log.time}</span>
                          <span style={{ width: 4, height: 4, borderRadius: 2, background: 'var(--border-color)' }} />
                          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{log.method}</span>
                          {log.checkOutTime && (
                            <>
                              <span style={{ width: 4, height: 4, borderRadius: 2, background: 'var(--border-color)' }} />
                              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Out {log.checkOutTime}</span>
                            </>
                          )}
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
  );
};

export default Attendance;
