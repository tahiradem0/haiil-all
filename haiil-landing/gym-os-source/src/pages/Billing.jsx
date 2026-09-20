import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Download, Plus, Edit3, Trash2, X, ToggleLeft, ToggleRight, Banknote, CheckSquare, Square } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useGym } from '../context/GymContext';

const Billing = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { transactions, fetchRealTransactions, subscriptionPlans, addPlan, updatePlan, deletePlan, addTransaction, processManualPayment, members } = useGym();
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planForm, setPlanForm] = useState({ name: '', price: '', duration: '1 Month', features: '' });

  // Record Payment state
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [payForm, setPayForm] = useState({ isNew: false, memberId: '', memberName: '', phone: '', planId: '', planName: '', months: '1', amount: '', cashReceived: false });

  useEffect(() => {
    if (location.state?.openManualPayment) {
      // Inline the modal open logic directly — calling openNewPaymentModal()
      // doesn't work here because the function reference is stale in the effect closure.
      setPayForm({
        isNew: true,
        memberId: '',
        memberName: '',
        phone: '',
        planId: '',
        planName: '',
        months: '1',
        amount: '',
        cashReceived: false
      });
      setShowPaymentModal(true);
      // Clear the state so it doesn't re-open on refresh
      navigate('/billing', { replace: true, state: {} });
    }
  }, [location.state, navigate]);

  // Auto-refresh transactions every 10 seconds to catch mobile app payments
  useEffect(() => {
    if (fetchRealTransactions) {
      const interval = setInterval(() => {
        fetchRealTransactions();
      }, 10000);
      return () => clearInterval(interval);
    }
  }, [fetchRealTransactions]);

  const openNewPlan = () => {
    setEditingPlan(null);
    setPlanForm({ name: '', price: '', duration: '1 Month', features: '' });
    setShowPlanModal(true);
  };

  const openEditPlan = (plan) => {
    setEditingPlan(plan);
    setPlanForm({ name: plan.name, price: String(plan.price), duration: plan.duration, features: plan.features.join(', ') });
    setShowPlanModal(true);
  };

  const savePlan = () => {
    if (!planForm.name || !planForm.price) { toast.error('Name and price required.'); return; }
    const data = {
      name: planForm.name, price: parseInt(planForm.price, 10), currency: 'ETB',
      duration: planForm.duration,
      features: planForm.features.split(',').map((f) => f.trim()).filter(Boolean),
      active: true,
    };
    if (editingPlan) {
      updatePlan(editingPlan.id, data);
      toast.success(`"${data.name}" updated!`);
    } else {
      addPlan({ ...data, id: `PLAN-${Date.now()}` });
      toast.success(`"${data.name}" created!`);
    }
    setShowPlanModal(false);
  };

  const openNewPaymentModal = () => {
    setPayForm({
      isNew: true,
      memberId: '',
      memberName: '',
      phone: '',
      planId: '',
      planName: '',
      months: '1',
      amount: '',
      cashReceived: false
    });
    setShowPaymentModal(true);
  };

  // Record cash payment
  const openPaymentModal = (trx) => {
    if (trx.status === 'Success') return; // Only allow payment for pending bills
    setPayForm({ 
      id: trx.id,
      isNew: false,
      memberName: trx.member, 
      phone: trx.phone || '', 
      planId: trx.planId || '', 
      planName: trx.type || 'Manual Payment',
      months: String(trx.months || 1), 
      amount: String(trx.amount || ''), 
      cashReceived: false 
    });
    setShowPaymentModal(true);
  };

  const handleRecordPayment = async () => {
    if (!payForm.cashReceived) { toast.error('Please confirm cash received.'); return; }
    if (payForm.isNew && (!payForm.memberName || !payForm.planId)) { toast.error('Please select a member and a plan.'); return; }
    
    if (payForm.isNew) {
      const trxData = {
        member: payForm.memberName,
        phone: payForm.phone,
        planId: payForm.planId,
        months: payForm.months,
        amount: payForm.amount
      };
      await addTransaction(trxData);
      toast.success(`Manual payment of ${parseInt(payForm.amount, 10).toLocaleString()} ETB recorded for ${payForm.memberName}!`);
    } else if (payForm.id) {
      const success = await processManualPayment(payForm.id);
      if (success) {
        toast.success(`Payment of ${parseInt(payForm.amount, 10).toLocaleString()} ETB recorded for ${payForm.memberName}!`);
      } else {
        toast.error('Failed to record payment on the server.');
      }
    }
    
    setPayForm({ isNew: false, memberId: '', memberName: '', phone: '', planId: '', planName: '', months: '1', amount: '', cashReceived: false });
    setShowPaymentModal(false);
  };

  // Auto-fill amount when plan selected
  const handlePlanSelect = (planId) => {
    const plan = subscriptionPlans.find(p => p.id === planId);
    setPayForm(prev => ({
      ...prev,
      planId,
      amount: plan ? String(plan.price * (parseInt(prev.months, 10) || 1)) : prev.amount,
    }));
  };

  const handleMonthsChange = (months) => {
    const plan = subscriptionPlans.find(p => p.id === payForm.planId);
    setPayForm(prev => ({
      ...prev,
      months,
      amount: plan ? String(plan.price * (parseInt(months, 10) || 1)) : prev.amount,
    }));
  };

  const activePlans = subscriptionPlans.filter(p => p.active);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800 }}>Billing & Payments</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Click on a pending bill below to record a cash payment.</p>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="card" style={{ padding: '0' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700 }}>Payment History</h3>
        </div>
        <table className="data-table" style={{ borderSpacing: 0, width: '100%' }}>
          <thead>
            <tr>
              <th style={{ padding: '16px 20px' }}>ID</th>
              <th>Member</th>
              <th>Type</th>
              <th>Duration</th>
              <th>Amount</th>
              <th>Date</th>
              <th>Method</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((trx) => (
              <tr 
                key={trx.id} 
                style={{ 
                  borderBottom: '1px solid var(--border-color)',
                  cursor: trx.status === 'Pending' ? 'pointer' : 'default',
                  backgroundColor: trx.status === 'Pending' ? 'var(--bg-hover)' : 'transparent'
                }}
                onClick={() => trx.status === 'Pending' && openPaymentModal(trx)}
              >
                <td style={{ padding: '16px 20px', color: 'var(--text-secondary)', fontFamily: 'monospace', fontSize: '12px' }}>{trx.id?.substring(0, 8)}…</td>
                <td>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: '13px' }}>{trx.member}</p>
                    {trx.phone && <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{trx.phone}</p>}
                  </div>
                </td>
                <td style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>{trx.type}</td>
                <td style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{trx.duration || '—'}</td>
                <td style={{ fontWeight: 700, color: trx.status === 'Success' ? 'var(--success)' : 'var(--text-primary)' }}>{typeof trx.amount === 'number' ? trx.amount.toLocaleString() : trx.amount} ETB</td>
                <td style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>{trx.date}</td>
                <td>
                  <span className={`badge ${trx.method === 'Cash' ? 'badge-warning' : trx.method === 'Chapa' ? 'badge-primary' : 'badge-secondary'}`} style={{ fontSize: '10px' }}>{trx.method || '—'}</span>
                </td>
                <td>
                  <span className={`badge ${trx.status === 'Success' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '10px' }}>{trx.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Subscription Plans */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 700 }}>Subscription Plans</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Plans synced to the Haiil user app.</p>
          </div>
          <button className="btn btn-primary" onClick={openNewPlan}><Plus size={16} /> Add Plan</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '20px' }}>
          {subscriptionPlans.map((plan) => (
            <div key={plan.id} className="card glass-panel" style={{ border: plan.active ? '1px solid var(--primary-light)' : '1px solid var(--border-color)', opacity: plan.active ? 1 : 0.6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 800 }}>{plan.name}</h3>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{plan.duration}</p>
                </div>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button className="icon-btn" style={{ width: 28, height: 28, boxShadow: 'none', border: 'none' }} onClick={() => openEditPlan(plan)}><Edit3 size={14} /></button>
                  <button className="icon-btn" style={{ width: 28, height: 28, boxShadow: 'none', border: 'none', color: plan.active ? 'var(--success)' : 'var(--text-muted)' }} onClick={() => updatePlan(plan.id, { active: !plan.active })}>
                    {plan.active ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                  </button>
                </div>
              </div>
              <h2 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--primary-light)', marginBottom: '12px' }}>
                {plan.price.toLocaleString()} <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 400 }}>{plan.currency}</span>
              </h2>
              <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
                {plan.features.map((f, i) => (
                  <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}><span style={{ color: 'var(--success)' }}>✔</span> {f}</li>
                ))}
              </ul>
              <button className="btn btn-secondary" style={{ width: '100%', color: 'var(--danger)', fontSize: '11px' }} onClick={() => { deletePlan(plan.id); toast.success(`"${plan.name}" deleted.`); }}>
                <Trash2 size={12} /> Delete
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Record Cash Payment Modal */}
      {showPaymentModal && (
        <div className="modal-overlay" onClick={() => setShowPaymentModal(false)}>
          <div className="modal-content" style={{ width: '640px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Banknote size={20} color="var(--success)" /> Record Cash Payment
              </h2>
              <button className="icon-btn" onClick={() => setShowPaymentModal(false)} style={{ border: 'none', boxShadow: 'none' }}><X size={16} /></button>
            </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Row 1: Member Name & Phone */}
              <div style={{ display: 'flex', gap: '16px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Member Name</label>
                {payForm.isNew ? (
                  <select 
                    className="input-field" 
                    value={payForm.memberId} 
                    onChange={(e) => {
                      const m = members.find(x => x.id === e.target.value);
                      setPayForm({ ...payForm, memberId: m?.id || '', memberName: m?.name || '', phone: m?.phone || '' });
                    }}
                  >
                    <option value="">Select Member</option>
                    {members.map(m => (
                      <option key={m.id} value={m.id}>{m.name} ({m.phone})</option>
                    ))}
                  </select>
                ) : (
                  <input type="text" className="input-field" value={payForm.memberName} disabled style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }} />
                )}
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Phone Number</label>
                <input type="tel" className="input-field" value={payForm.phone} disabled={!payForm.isNew} onChange={(e) => setPayForm({...payForm, phone: e.target.value})} style={payForm.isNew ? {} : { backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }} />
              </div>
              </div>
              {/* Row 2: Plan & Length */}
              <div style={{ display: 'flex', gap: '16px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Subscription Plan</label>
                {payForm.isNew ? (
                  <select 
                    className="input-field"
                    value={payForm.planId}
                    onChange={(e) => handlePlanSelect(e.target.value)}
                  >
                    <option value="">Select Plan</option>
                    {subscriptionPlans.map(p => (
                      <option key={p.id} value={p.id}>{p.name} - {p.price} ETB</option>
                    ))}
                  </select>
                ) : (
                  <input type="text" className="input-field" value={payForm.planName} disabled style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }} />
                )}
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Subscription Length</label>
                {payForm.isNew ? (
                  <select className="input-field" value={payForm.months} onChange={(e) => handleMonthsChange(e.target.value)}>
                    <option value="1">1 Month</option>
                    <option value="3">3 Months</option>
                    <option value="6">6 Months</option>
                    <option value="12">12 Months</option>
                  </select>
                ) : (
                  <input type="text" className="input-field" value={`${payForm.months} Month${parseInt(payForm.months, 10) > 1 ? 's' : ''}`} disabled style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }} />
                )}
              </div>
              </div>
              {/* Amount */}
              <div className="form-group">
                <label>Amount Paid (ETB)</label>
                <input type="number" className="input-field" value={payForm.amount} disabled={!payForm.isNew} onChange={(e) => setPayForm({...payForm, amount: e.target.value})} style={{ ...(payForm.isNew ? {} : { backgroundColor: 'var(--bg-tertiary)' }), color: payForm.isNew ? 'var(--text-primary)' : 'var(--text-secondary)', fontSize: '18px', fontWeight: 700 }} />
              </div>

              {/* Cash Received Checkbox */}
              <button
                onClick={() => setPayForm({ ...payForm, cashReceived: !payForm.cashReceived })}
                style={{
                  display: 'flex', alignItems: 'center', gap: '12px', padding: '16px',
                  background: payForm.cashReceived ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-hover)',
                  border: payForm.cashReceived ? '2px solid var(--success)' : '2px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)', cursor: 'pointer', width: '100%', textAlign: 'left',
                }}
              >
                {payForm.cashReceived ? <CheckSquare size={20} color="var(--success)" /> : <Square size={20} color="var(--text-muted)" />}
                <div>
                  <p style={{ fontWeight: 700, fontSize: '14px', color: payForm.cashReceived ? 'var(--success)' : 'var(--text-primary)' }}>Cash Received</p>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>I confirm the cash payment has been received in hand</p>
                </div>
              </button>

              <button className="btn btn-primary" style={{ width: '100%', marginTop: '8px', padding: '14px' }} onClick={handleRecordPayment}>
                Record Payment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Plan Modal */}
      {showPlanModal && (
        <div className="modal-overlay" onClick={() => setShowPlanModal(false)}>
          <div className="modal-content" style={{ width: '450px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 800 }}>{editingPlan ? 'Edit Plan' : 'Create Plan'}</h2>
              <button className="icon-btn" onClick={() => setShowPlanModal(false)} style={{ border: 'none', boxShadow: 'none' }}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label>Plan Name</label>
                <input type="text" className="input-field" placeholder="e.g. Premium" value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Price (ETB)</label>
                <input type="number" className="input-field" placeholder="2500" value={planForm.price} onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Default Duration</label>
                <select className="input-field" value={planForm.duration} onChange={(e) => setPlanForm({ ...planForm, duration: e.target.value })}>
                  <option>1 Month</option><option>3 Months</option><option>6 Months</option><option>12 Months</option>
                </select>
              </div>
              <div className="form-group">
                <label>Features (comma-separated)</label>
                <input type="text" className="input-field" placeholder="Gym access, Locker, Sauna" value={planForm.features} onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })} />
              </div>
              <button className="btn btn-primary" style={{ width: '100%', marginTop: '8px' }} onClick={savePlan}>
                {editingPlan ? 'Update Plan' : 'Create Plan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Billing;
