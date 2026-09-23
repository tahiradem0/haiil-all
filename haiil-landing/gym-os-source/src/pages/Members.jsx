import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Search, Plus, Smartphone, QrCode, User, MoreVertical, Trash2, Shield, AlertTriangle, X, Dumbbell, Flame, Calendar, RefreshCw } from 'lucide-react';
import { useGym } from '../context/GymContext';

const Members = () => {
  const location = useLocation();
  const highlightId = location.state?.highlightId;
  const { members, fetchRealMembers, fetchRealTransactions, subscriptionPlans, adminId } = useGym();
  const [showRegModal, setShowRegModal] = useState(false);
  
  // Registration Form State
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPlanId, setRegPlanId] = useState('');
  const [regDuration, setRegDuration] = useState('1');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedMember, setSelectedMember] = useState(null);
  const [actionMenu, setActionMenu] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [planChangeModal, setPlanChangeModal] = useState(null);
  const [newPlanId, setNewPlanId] = useState('');
  const [newPlanMonths, setNewPlanMonths] = useState('1');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const filteredMembers = members.filter((m) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q || 
      m.name.toLowerCase().includes(q) || 
      (m.phone && m.phone.toLowerCase().includes(q)) ||
      (m.email && m.email.toLowerCase().includes(q)) ||
      m.id.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'All' || m.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activePlans = subscriptionPlans.filter(p => p.active);

  const handleRegisterMember = async () => {
    if (!regName || !regPhone) {
      toast.error('Name and Phone are required.');
      return;
    }
    
    setIsSubmitting(true);
    try {
      const plan = activePlans.find(p => p.id === (regPlanId || activePlans[0]?.id));
      const planName = plan ? plan.name : 'Basic';
      
      const payload = {
        gymId: adminId || 'mock-gym-id',
        name: regName,
        phone: regPhone,
        email: regEmail || undefined,
        plan: planName,
        duration: parseInt(regDuration, 10)
      };

      const res = await fetchWithFailover('/members/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Failed to add member: ${errText}`);
      }
      
      toast.success(`${regName} has been registered successfully!`);
      setShowRegModal(false);
      setRegName('');
      setRegPhone('');
      setRegEmail('');
      setRegPlanId('');
      setRegDuration('1');
      
      if (fetchRealMembers) fetchRealMembers();
    } catch (error) {
      console.error('Add Member Error:', error);
      toast.error('Failed to register member. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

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

  const executeAction = async () => {
    if (!confirmModal) return;
    const { type, member } = confirmModal;
    
    try {
      if (type === 'delete') {
        const res = await fetchWithFailover(`/members/${member.id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete member');
        toast.success(`${member.name}'s account has been permanently deleted.`);
      } else if (type === 'freeze') {
        const res = await fetchWithFailover(`/members/${member.id}/freeze`, { method: 'PUT' });
        if (!res.ok) throw new Error('Failed to freeze/unfreeze member');
        toast.success(`${member.name}'s account has been ${member.status === 'Frozen' ? 'unfrozen' : 'frozen'}.`);
      }
      
      // Refresh the real members list from the backend
      if (fetchRealMembers) fetchRealMembers();
    } catch (err) {
      console.error(err);
      toast.error('An error occurred. Please try again.');
    }

    setConfirmModal(null);
    setSelectedMember(null);
  };

  const handlePlanChange = async () => {
    if (!newPlanId || !planChangeModal) return;
    const plan = subscriptionPlans.find(p => p.id === newPlanId);
    if (!plan) return;
    const months = parseInt(newPlanMonths, 10) || 1;
    
    try {
      const res = await fetchWithFailover(`/members/${planChangeModal.id}/plan`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: plan.name, duration: months })
      });
      
      if (!res.ok) throw new Error('Failed to change plan');
      
      toast.success(`${planChangeModal.name}'s plan changed to ${plan.name} (${months} month${months > 1 ? 's' : ''}).`);
      
      // Refresh the real members and transactions from the backend
      if (fetchRealMembers) fetchRealMembers();
      if (fetchRealTransactions) fetchRealTransactions();
    } catch (err) {
      console.error(err);
      toast.error('An error occurred while changing plan. Please try again.');
    }

    setPlanChangeModal(null);
    setSelectedMember(null);
  };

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
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input type="text" className="input-field" placeholder="Search by name, phone, or ID..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} style={{ width: '100%', paddingLeft: '44px', borderRadius: '40px' }} />
          </div>
          <div style={{ display: 'flex', gap: '6px', background: 'var(--bg-main)', padding: '4px', borderRadius: '40px' }}>
            {[
              { value: 'All', label: 'All', color: null },
              { value: 'Active', label: 'Active', color: 'var(--success)' },
              { value: 'Pending', label: 'Pending', color: 'var(--warning)' },
              { value: 'Frozen', label: 'Frozen', color: 'var(--info, #3b82f6)' }
            ].map(opt => (
              <button
                key={opt.value}
                onClick={() => setStatusFilter(opt.value)}
                style={{
                  padding: '6px 16px',
                  borderRadius: '40px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: statusFilter === opt.value ? 700 : 500,
                  background: statusFilter === opt.value ? 'var(--bg-card)' : 'transparent',
                  color: statusFilter === opt.value ? (opt.color || 'var(--text-primary)') : 'var(--text-secondary)',
                  boxShadow: statusFilter === opt.value ? 'var(--shadow-sm)' : 'none',
                  transition: 'all 0.2s ease',
                  whiteSpace: 'nowrap'
                }}
              >
                {opt.color && statusFilter === opt.value && <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: opt.color, marginRight: '6px' }} />}
                {opt.label}
              </button>
            ))}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', fontWeight: 600 }}>
            {filteredMembers.length} member{filteredMembers.length !== 1 ? 's' : ''}
          </div>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th style={{ paddingLeft: '32px' }}>Member</th>
              <th>Contact</th>
              <th>Plan</th>
              <th>Duration</th>
              <th>Paid</th>
              <th>App</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filteredMembers.map((m) => (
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
                  {m.paymentStatus === 'Paid' ? (
                    <div>
                      <span className="badge badge-success" style={{ fontSize: '10px' }}>✓ Paid</span>
                      <p style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '2px' }}>{m.billAmount?.toLocaleString()} ETB</p>
                    </div>
                  ) : m.paymentStatus === 'Unpaid' ? (
                    <div>
                      <span className="badge badge-warning" style={{ fontSize: '10px' }}>Unpaid</span>
                      <p style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '2px' }}>{m.billAmount?.toLocaleString()} ETB</p>
                    </div>
                  ) : (
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>—</span>
                  )}
                </td>
                <td onClick={() => setSelectedMember(m)}>
                  {m.appLinked ? (
                    <span className="badge badge-success" style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content', whiteSpace: 'nowrap' }}>
                      <Smartphone size={12} /> On App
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
                    <span className="badge badge-success" style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}><Smartphone size={14} /> On App</span>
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
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Last Paid: {selectedMember.lastPayment || '—'}</p>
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
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>Select New Plan *</label>
              <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '8px' }}>
                {activePlans.map(p => {
                  const isSelected = newPlanId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setNewPlanId(p.id)}
                      style={{
                        flex: '1',
                        minWidth: '105px',
                        padding: '12px 8px',
                        background: isSelected ? 'var(--primary-faint)' : 'var(--bg-card)',
                        border: isSelected ? '2px solid var(--primary-light)' : '1px solid var(--border-color)',
                        borderRadius: '12px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '2px',
                        boxShadow: isSelected ? '0 4px 12px rgba(124, 58, 237, 0.12)' : 'none'
                      }}
                    >
                      <span style={{ fontSize: '13px', fontWeight: 700, color: isSelected ? 'var(--primary-light)' : 'var(--text-primary)', whiteSpace: 'nowrap' }}>{p.name}</span>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>{p.price.toLocaleString()} {p.currency}</span>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{p.duration}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            
            <div className="form-group">
              <label>Subscription Length (1 - 12 Months) *</label>
              <input 
                type="number" 
                className="input-field" 
                min="1" 
                max="12" 
                value={newPlanMonths} 
                onChange={e => {
                  let val = parseInt(e.target.value, 10);
                  if (isNaN(val)) val = '';
                  else if (val < 1) val = 1;
                  else if (val > 12) val = 12;
                  setNewPlanMonths(val);
                }}
              />
            </div>

            {newPlanId && (
              <div style={{ padding: '16px', background: 'var(--bg-main)', border: '1px solid var(--border-color)', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', marginBottom: '8px' }}>
                {(() => {
                  const plan = activePlans.find(p => p.id === newPlanId);
                  if (!plan) return null;
                  const months = parseInt(newPlanMonths, 10) || 1;
                  const total = plan.price * months;
                  const expiryDate = new Date();
                  expiryDate.setMonth(expiryDate.getMonth() + months);
                  const expiryStr = expiryDate.toISOString().split('T')[0];
                  return (
                    <>
                      <div>
                        <p style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>New Billing Summary</p>
                        <p style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px', color: 'var(--text-primary)' }}>
                          {plan.name} &times; {months} Month{months > 1 ? 's' : ''}
                        </p>
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          New expiry: <strong>{expiryStr}</strong>
                        </p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          {plan.price.toLocaleString()} {plan.currency}/mo
                        </p>
                        <p style={{ fontSize: '18px', fontWeight: 800, color: 'var(--primary-light)', marginTop: '2px' }}>
                          {total.toLocaleString()} {plan.currency}
                        </p>
                      </div>
                    </>
                  );
                })()}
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
          <div className="modal-content" style={{ width: '640px', padding: '32px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Register Manual Member</h2>
                <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>Enter manual subscription details below.</p>
              </div>
              <button className="icon-btn" style={{ width: 32, height: 32, border: 'none', boxShadow: 'none' }} onClick={() => setShowRegModal(false)}><X size={16} /></button>
            </div>
            
            <div style={{ display: 'flex', gap: '24px', marginBottom: '20px' }}>
              {/* Left Column: Form Inputs */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* Row 1: Name & Phone */}
                <div style={{ display: 'flex', gap: '16px' }}>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Full Name *</label>
                    <input type="text" className="input-field" placeholder="e.g. Abebe Kebede" value={regName} onChange={(e) => setRegName(e.target.value)} disabled={isSubmitting} />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Phone Number *</label>
                    <input type="tel" className="input-field" placeholder="+251 9XX XXX XXX" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} disabled={isSubmitting} />
                  </div>
                </div>

                {/* Row 2: Email & Plan Dropdown */}
                <div style={{ display: 'flex', gap: '16px' }}>
                  <div className="form-group" style={{ flex: 1.2 }}>
                    <label>Email (Optional)</label>
                    <input type="email" className="input-field" placeholder="member@mail.com" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} disabled={isSubmitting} />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Membership Plan *</label>
                    <select className="input-field" value={regPlanId} onChange={(e) => setRegPlanId(e.target.value)} disabled={isSubmitting}>
                      <option value="">Select plan...</option>
                      {activePlans.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.price.toLocaleString()} {p.currency})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Numeric Duration Input */}
                <div className="form-group">
                  <label>Duration (1 - 12 Months) *</label>
                  <input 
                    type="number" 
                    className="input-field" 
                    min="1" 
                    max="12" 
                    value={regDuration} 
                    onChange={e => {
                      let val = parseInt(e.target.value, 10);
                      if (isNaN(val)) val = '';
                      else if (val < 1) val = 1;
                      else if (val > 12) val = 12;
                      setRegDuration(val);
                    }} 
                    disabled={isSubmitting}
                  />
                </div>

                {/* Dynamic Billing Calculator */}
                {(() => {
                  const selectedId = regPlanId || activePlans[0]?.id;
                  const plan = activePlans.find(p => p.id === selectedId);
                  if (!plan) return null;
                  const months = parseInt(regDuration, 10) || 1;
                  const total = plan.price * months;
                  return (
                    <div style={{ background: 'var(--bg-main)', border: '1px solid var(--border-color)', padding: '16px', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <p style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Billing Summary</p>
                        <p style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px', color: 'var(--text-primary)' }}>
                          {plan.name} Plan &times; {months} Month{months > 1 ? 's' : ''}
                        </p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          {plan.price.toLocaleString()} {plan.currency}/mo
                        </p>
                        <p style={{ fontSize: '18px', fontWeight: 800, color: 'var(--primary-light)', marginTop: '2px' }}>
                          {total.toLocaleString()} {plan.currency}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Right Column: Visible QR Code Panel */}
              <div style={{ width: '160px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-hover)', padding: '20px', borderRadius: '16px', border: '1px solid var(--border-color)', height: 'fit-content', alignSelf: 'flex-start', marginTop: '4px' }}>
                <QrCode size={96} color="var(--primary-color)" style={{ marginBottom: '12px' }} />
                <p style={{ fontSize: '12px', textAlign: 'center', color: 'var(--text-primary)', fontWeight: 700, margin: '0 0 4px 0' }}>Scan QR Code</p>
                <p style={{ fontSize: '10px', textAlign: 'center', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>To install Haiil App & register instantly</p>
              </div>
            </div>

            <button className="btn btn-primary" style={{ width: '100%', height: '48px', fontSize: '14px', fontWeight: 700, borderRadius: '12px', marginTop: '8px' }} onClick={handleRegisterMember} disabled={isSubmitting}>
              {isSubmitting ? 'Registering...' : 'Complete & Register Member'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Members;


async function fetchWithFailover(endpoint, options = {}) {
  const servers = ['https://haiil-backend-2.onrender.com', 'https://haiil-backend-2.onrender.com'];
  let activeIndex = parseInt(localStorage.getItem('activeServerIndex') || '0');
  for (let i = 0; i < servers.length; i++) {
    const idx = (activeIndex + i) % servers.length;
    try {
      const res = await fetch(servers[idx] + endpoint, options);
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 404)) {
        localStorage.setItem('activeServerIndex', idx.toString());
        return res;
      }
    } catch (e) { console.warn('Server ' + servers[idx] + ' failed'); }
  }
  throw new Error('All servers failed');
}
