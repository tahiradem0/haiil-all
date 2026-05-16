import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Search, Plus, Smartphone, User, MoreVertical, Trash2, Shield, AlertTriangle, X, Dumbbell, Flame, Calendar, RefreshCw } from 'lucide-react';
import { useGym } from '../context/GymContext';

const Members = () => {
  const location = useLocation();
  const highlightId = location.state?.highlightId;
  const { members, deleteMember, toggleMemberFreeze, changeMemberPlan, subscriptionPlans } = useGym();
  const [showRegModal, setShowRegModal] = useState(false);
  const [regMode, setRegMode] = useState('smart');
  const [selectedMember, setSelectedMember] = useState(null);
  const [actionMenu, setActionMenu] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [planChangeModal, setPlanChangeModal] = useState(null);
  const [newPlanId, setNewPlanId] = useState('');
  const [newPlanMonths, setNewPlanMonths] = useState('1');

  const handleActionClick = (m, type) => {
    setActionMenu(null);
    if (type === 'changePlan') {
      setPlanChangeModal(m);
      setNewPlanId('');
      setNewPlanMonths('1');
    } else {
      setConfirmModal({ type, member: m });
    }
  };

  const executeAction = () => {
    if (!confirmModal) return;
    const { type, member } = confirmModal;
    if (type === 'delete') {
      deleteMember(member.id);
      toast.success(`${member.name}'s account has been permanently deleted.`);
    } else if (type === 'freeze') {
      toggleMemberFreeze(member.id);
      toast.success(`${member.name}'s account has been ${member.status === 'Frozen' ? 'unfrozen' : 'frozen'}.`);
    }
    setConfirmModal(null);
    setSelectedMember(null);
  };

  const handlePlanChange = () => {
    if (!newPlanId || !planChangeModal) return;
    const plan = subscriptionPlans.find(p => p.id === newPlanId);
    if (!plan) return;
    const months = parseInt(newPlanMonths, 10) || 1;
    const expiry = new Date();
    expiry.setMonth(expiry.getMonth() + months);
    const expiryStr = expiry.toISOString().split('T')[0];
    changeMemberPlan(planChangeModal.id, plan.name, `${months} Month${months > 1 ? 's' : ''}`, expiryStr);
    toast.success(`${planChangeModal.name}'s plan changed to ${plan.name} (${months} month${months > 1 ? 's' : ''}).`);
    setPlanChangeModal(null);
    setSelectedMember(null);
  };

  const activePlans = subscriptionPlans.filter(p => p.active);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800 }}>Members Management</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Member data, plans, app status, and account actions.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowRegModal(true)}>
          <Plus size={16} /> Register New Member
        </button>
      </div>

      <div className="card" style={{ padding: '0', minHeight: '60vh' }}>
        <div style={{ padding: '24px', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: '16px' }}>
          <div className="search-bar" style={{ flex: 1, position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '16px', top: '16px', color: 'var(--text-secondary)' }} />
            <input type="text" className="input-field" placeholder="Search by name, phone, or ID..." style={{ width: '100%', paddingLeft: '44px', borderRadius: '40px' }} />
          </div>
          <select className="input-field" style={{ width: '150px', borderRadius: '40px' }}>
            <option>All Status</option>
            <option>Active</option>
            <option>Frozen</option>
          </select>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th style={{ paddingLeft: '32px' }}>Member</th>
              <th>Contact</th>
              <th>Plan</th>
              <th>Duration</th>
              <th>App</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} style={{ cursor: 'pointer' }} className={m.id === highlightId ? 'highlight-target' : ''}>
                <td style={{ paddingLeft: '32px' }} onClick={() => setSelectedMember(m)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--primary-faint)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--primary-light)' }}>
                      {m.name.charAt(0)}
                    </div>
                    <div>
                      <p style={{ fontWeight: 600 }}>{m.name}</p>
                      <p style={{ fontSize: '11px', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{m.id}</p>
                    </div>
                  </div>
                </td>
                <td onClick={() => setSelectedMember(m)}>
                  <div style={{ fontSize: '12px', fontWeight: 500 }}>{m.phone}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{m.email}</div>
                </td>
                <td onClick={() => setSelectedMember(m)}><span className="badge badge-primary">{m.plan}</span></td>
                <td onClick={() => setSelectedMember(m)}>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{m.planDuration || '—'}</span>
                </td>
                <td onClick={() => setSelectedMember(m)}>
                  {m.appLinked ? (
                    <span className="badge badge-success" style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}>
                      <Smartphone size={12} /> Linked
                    </span>
                  ) : (
                    <span className="badge badge-warning" style={{ fontSize: '11px' }}>No App</span>
                  )}
                </td>
                <td onClick={() => setSelectedMember(m)}>
                  <span className={`badge ${m.status === 'Active' ? 'badge-success' : 'badge-warning'}`}>{m.status}</span>
                </td>
                <td style={{ textAlign: 'right', paddingRight: '32px', position: 'relative' }}>
                  <button className="icon-btn" onClick={() => setActionMenu(actionMenu === m.id ? null : m.id)} style={{ width: 32, height: 32, marginLeft: 'auto', boxShadow: 'none' }}>
                    <MoreVertical size={16} />
                  </button>
                  {actionMenu === m.id && (
                    <div className="card glass-panel" style={{ position: 'absolute', right: '32px', top: '40px', padding: '8px', zIndex: 10, width: '200px', display: 'flex', flexDirection: 'column', gap: '4px', textAlign: 'left' }}>
                      <button className="btn btn-secondary" style={{ padding: '8px 12px', justifyContent: 'flex-start', border: 'none', background: 'transparent' }} onClick={() => { setSelectedMember(m); setActionMenu(null); }}>
                        <User size={14}/> View Profile
                      </button>
                      <button className="btn btn-secondary" style={{ padding: '8px 12px', justifyContent: 'flex-start', border: 'none', background: 'transparent', color: 'var(--primary-light)' }} onClick={() => handleActionClick(m, 'changePlan')}>
                        <RefreshCw size={14}/> Change Plan
                      </button>
                      <button className="btn btn-secondary" style={{ padding: '8px 12px', justifyContent: 'flex-start', border: 'none', background: 'transparent', color: 'var(--warning)' }} onClick={() => handleActionClick(m, 'freeze')}>
                        <Shield size={14}/> {m.status === 'Frozen' ? 'Unfreeze' : 'Freeze'}
                      </button>
                      <button className="btn btn-secondary" style={{ padding: '8px 12px', justifyContent: 'flex-start', border: 'none', background: 'transparent', color: 'var(--danger)' }} onClick={() => handleActionClick(m, 'delete')}>
                        <Trash2 size={14}/> Delete
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Profile Modal */}
      {selectedMember && (
        <div className="modal-overlay" onClick={() => setSelectedMember(null)}>
          <div className="modal-content" style={{ width: '600px', padding: 0, overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
            <div style={{ height: '120px', background: 'linear-gradient(135deg, var(--primary-light), var(--primary-hover))', position: 'relative' }}>
              <button className="icon-btn" onClick={() => setSelectedMember(null)} style={{ position: 'absolute', top: 16, right: 16, background: 'rgba(255,255,255,0.2)', border: 'none', color: 'white' }}><X size={20} /></button>
            </div>
            <div style={{ padding: '0 32px 32px', marginTop: '-40px' }}>
              <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--bg-card)', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-md)', marginBottom: '16px' }}>
                <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: 'var(--primary-color)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', fontWeight: 800 }}>{selectedMember.name.charAt(0)}</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
                <div>
                  <h2 style={{ fontSize: '24px', fontWeight: 800 }}>{selectedMember.name}</h2>
                  <p style={{ color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{selectedMember.id}</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {selectedMember.appLinked ? (
                    <span className="badge badge-success" style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}><Smartphone size={14} /> App</span>
                  ) : (
                    <span className="badge badge-warning" style={{ padding: '6px 12px', fontSize: '12px' }}>No App</span>
                  )}
                  <span className={`badge ${selectedMember.status === 'Active' ? 'badge-success' : 'badge-warning'}`} style={{ padding: '6px 16px', fontSize: '14px' }}>{selectedMember.status}</span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                <div style={{ padding: '16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                  <p style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>Contact</p>
                  <p style={{ fontWeight: 600 }}>{selectedMember.phone}</p>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{selectedMember.email}</p>
                </div>
                <div style={{ padding: '16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                  <p style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>Membership</p>
                  <p style={{ fontWeight: 600 }}>{selectedMember.plan} — {selectedMember.planDuration || '—'}</p>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Expires: {selectedMember.planExpiry || '—'}</p>
                </div>
                <div style={{ padding: '16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                  <p style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>Gym Stats</p>
                  <p style={{ fontWeight: 600 }}>{selectedMember.visits} Visits</p>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Joined: {selectedMember.joinDate}</p>
                </div>
                <div style={{ padding: '16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                  <p style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '4px' }}>Haiil User ID</p>
                  <p style={{ fontWeight: 600, fontFamily: 'monospace' }}>{selectedMember.haiilUserId || '—'}</p>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Last Paid: {selectedMember.lastPayment}</p>
                </div>
              </div>

              {selectedMember.workoutStats && (
                <div style={{ padding: '20px', background: 'var(--primary-faint)', borderRadius: 'var(--radius-md)', marginBottom: '20px' }}>
                  <p style={{ fontSize: '13px', fontWeight: 700, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Dumbbell size={16} color="var(--primary-light)" /> Workout Activity
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 400, marginLeft: 'auto' }}>from Haiil User App</span>
                  </p>
                  <div style={{ display: 'flex', gap: '24px' }}>
                    <div style={{ textAlign: 'center' }}>
                      <p style={{ fontSize: '24px', fontWeight: 800, color: 'var(--primary-light)' }}>{selectedMember.workoutStats.totalSessions}</p>
                      <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Sessions</p>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <p style={{ fontSize: '24px', fontWeight: 800, color: 'var(--warning)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                        {selectedMember.workoutStats.currentStreak} <Flame size={18} />
                      </p>
                      <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Streak</p>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', marginTop: '4px' }}>
                        <Calendar size={14} /> {selectedMember.workoutStats.lastWorkout}
                      </p>
                      <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Last Workout</p>
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px' }}>
                <button className="btn btn-secondary" style={{ flex: 1, color: 'var(--primary-light)' }} onClick={() => { setPlanChangeModal(selectedMember); setNewPlanId(''); setNewPlanMonths('1'); }}>
                  <RefreshCw size={16}/> Change Plan
                </button>
                <button className="btn btn-secondary" style={{ flex: 1, color: 'var(--warning)' }} onClick={() => handleActionClick(selectedMember, 'freeze')}>
                  <Shield size={16}/> {selectedMember.status === 'Frozen' ? 'Unfreeze' : 'Freeze'}
                </button>
                <button className="btn btn-secondary" style={{ flex: 1, color: 'var(--danger)' }} onClick={() => handleActionClick(selectedMember, 'delete')}>
                  <Trash2 size={16}/> Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Plan Change Modal */}
      {planChangeModal && (
        <div className="modal-overlay" onClick={() => setPlanChangeModal(null)}>
          <div className="modal-content" style={{ width: '420px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Change Plan</h2>
              <button className="icon-btn" onClick={() => setPlanChangeModal(null)} style={{ border: 'none', boxShadow: 'none' }}><X size={16} /></button>
            </div>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              Changing plan for <strong>{planChangeModal.name}</strong> (current: {planChangeModal.plan} — {planChangeModal.planDuration || '—'})
            </p>
            <div className="form-group">
              <label>New Plan</label>
              <select className="input-field" value={newPlanId} onChange={(e) => setNewPlanId(e.target.value)}>
                <option value="">Select a plan...</option>
                {activePlans.map(p => (
                  <option key={p.id} value={p.id}>{p.name} — {p.price.toLocaleString()} {p.currency}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Subscription Length (months)</label>
              <select className="input-field" value={newPlanMonths} onChange={(e) => setNewPlanMonths(e.target.value)}>
                <option value="1">1 Month</option>
                <option value="3">3 Months</option>
                <option value="6">6 Months</option>
                <option value="12">12 Months</option>
              </select>
            </div>
            {newPlanId && (
              <div style={{ padding: '16px', background: 'var(--primary-faint)', borderRadius: 'var(--radius-md)', marginTop: '8px', marginBottom: '8px' }}>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  New expiry: <strong>{(() => { const d = new Date(); d.setMonth(d.getMonth() + parseInt(newPlanMonths, 10)); return d.toISOString().split('T')[0]; })()}</strong>
                </p>
              </div>
            )}
            <button className="btn btn-primary" style={{ width: '100%', marginTop: '16px' }} onClick={handlePlanChange} disabled={!newPlanId}>
              Confirm Plan Change
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <div className="modal-overlay" onClick={() => setConfirmModal(null)}>
          <div className="modal-content" style={{ width: '400px', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: confirmModal.type === 'delete' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(245, 158, 11, 0.1)', color: confirmModal.type === 'delete' ? 'var(--danger)' : 'var(--warning)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
              <AlertTriangle size={32} />
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '12px' }}>
              {confirmModal.type === 'delete' ? 'Delete Member?' : 'Freeze Member?'}
            </h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '32px', lineHeight: 1.5 }}>
              {confirmModal.type === 'delete'
                ? `Permanently delete ${confirmModal.member.name}'s account? This cannot be undone.`
                : `Freeze ${confirmModal.member.name}'s account? They won't be able to access the gym.`}
            </p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setConfirmModal(null)}>Cancel</button>
              <button className={`btn ${confirmModal.type === 'delete' ? 'btn-danger' : 'btn-primary'}`} style={{ flex: 1 }} onClick={executeAction}>
                {confirmModal.type === 'delete' ? 'Yes, Delete' : 'Yes, Freeze'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Registration Modal */}
      {showRegModal && (
        <div className="modal-overlay" onClick={() => setShowRegModal(false)}>
          <div className="modal-content" style={{ width: '500px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Register Member</h2>
              <button className="icon-btn" style={{ width: 32, height: 32, border: 'none', boxShadow: 'none' }} onClick={() => setShowRegModal(false)}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', background: 'var(--bg-main)', padding: '4px', borderRadius: '16px' }}>
              <button className={`btn ${regMode === 'smart' ? 'btn-primary' : 'btn-secondary'}`} style={{ flex: 1, padding: '10px', borderRadius: '12px', border: 'none', boxShadow: regMode === 'smart' ? 'var(--shadow-sm)' : 'none', background: regMode === 'smart' ? 'var(--bg-card)' : 'transparent', color: regMode === 'smart' ? 'var(--text-primary)' : 'var(--text-secondary)' }} onClick={() => setRegMode('smart')}>
                <Smartphone size={16}/> Smart Link
              </button>
              <button className={`btn ${regMode === 'manual' ? 'btn-primary' : 'btn-secondary'}`} style={{ flex: 1, padding: '10px', borderRadius: '12px', border: 'none', boxShadow: regMode === 'manual' ? 'var(--shadow-sm)' : 'none', background: regMode === 'manual' ? 'var(--bg-card)' : 'transparent', color: regMode === 'manual' ? 'var(--text-primary)' : 'var(--text-secondary)' }} onClick={() => setRegMode('manual')}>
                <User size={16}/> Manual Entry
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label>Full Name</label>
                <input type="text" className="input-field" placeholder="e.g. Abebe Kebede" />
              </div>
              <div className="form-group">
                <label>Phone Number</label>
                <input type="tel" className="input-field" placeholder="+251 9XX XXX XXX" />
              </div>
              {regMode === 'smart' ? (
                <>
                  <div className="form-group">
                    <label>Email (Optional)</label>
                    <input type="email" className="input-field" placeholder="member@mail.com" />
                  </div>
                  <button className="btn btn-primary" style={{ width: '100%', marginTop: '16px' }} onClick={() => { toast.success('Registration link sent via Haiil App!'); setShowRegModal(false); }}>
                    Send Registration Link
                  </button>
                </>
              ) : (
                <>
                  <div className="form-group">
                    <label>Subscription Plan</label>
                    <select className="input-field">
                      {activePlans.map(p => <option key={p.id}>{p.name} — {p.price.toLocaleString()} ETB</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Duration</label>
                    <select className="input-field">
                      <option>1 Month</option>
                      <option>3 Months</option>
                      <option>6 Months</option>
                      <option>12 Months</option>
                    </select>
                  </div>
                  <button className="btn btn-primary" style={{ width: '100%', marginTop: '16px' }} onClick={() => { toast.success('Member registered!'); setShowRegModal(false); }}>
                    Complete Registration
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Members;
