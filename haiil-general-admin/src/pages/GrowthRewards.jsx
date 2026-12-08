import React, { useCallback, useEffect, useState } from 'react';
import {
  Users, Award, CreditCard, Plus, Check, X, Trash2, Gift, Percent,
} from 'lucide-react';
import {
  PageHeader, SegmentedTabs, MetricCard, StatusPill, ModalDialog, EmptyState,
} from '../components/AdminPrimitives';
import { useGlobalState } from '../context/GlobalState';
import { apiRequest, API_BASE, formatNumber } from '../utils/api';

const BANK_MAP = {
  '946': 'Commercial Bank of Ethiopia (CBE)',
  '855': 'Telebirr',
  '656': 'Awash Bank',
  '347': 'Bank of Abyssinia',
  '836': 'Cooperative Bank of Oromia',
};

const GrowthRewards = ({ initialSection = 'affiliates' }) => {
  const { notify, chapaMode } = useGlobalState();
  const [section, setSection] = useState(initialSection);
  const [affTab, setAffTab] = useState('directory');
  const [payoutFilter, setPayoutFilter] = useState('Pending');

  // Affiliates state
  const [affiliates, setAffiliates] = useState([]);
  const [commRules, setCommRules] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [ruleForm, setRuleForm] = useState({ name: '', targetType: 'marketplace_general', commissionType: 'percentage', commissionValue: 10, isActive: true });
  const [editingRuleId, setEditingRuleId] = useState(null);
  const [matForm, setMatForm] = useState({ title: '', url: '', type: 'Image', description: '' });
  const [editingMatId, setEditingMatId] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Gamification state
  const [gamRules, setGamRules] = useState([]);
  const [gamLogs, setGamLogs] = useState([]);
  const [gyms, setGyms] = useState([]);
  const [gamModal, setGamModal] = useState(false);
  const [newGamRule, setNewGamRule] = useState({ title: '', targetDays: '', reward: '', gymId: '' });

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const loadAffiliates = useCallback(async () => {
    try {
      const [a, r, w, m] = await Promise.all([
        apiRequest('/admin/affiliates').catch(() => []),
        apiRequest('/admin/affiliates/rules').catch(() => []),
        apiRequest('/admin/affiliates/withdrawals').catch(() => []),
        apiRequest('/admin/affiliates/materials').catch(() => []),
      ]);
      setAffiliates(Array.isArray(a) ? a : []);
      setCommRules(Array.isArray(r) ? r : []);
      setWithdrawals(Array.isArray(w) ? w : []);
      setMaterials(Array.isArray(m) ? m : []);
    } catch { }
  }, []);

  const loadGamification = useCallback(async () => {
    try {
      const [r, l, g] = await Promise.all([
        apiRequest('/admin/gamification/rules').catch(() => []),
        apiRequest('/admin/gamification/logs').catch(() => []),
        apiRequest('/admin/gyms').catch(() => []),
      ]);
      setGamRules(Array.isArray(r) ? r : []);
      setGamLogs(Array.isArray(l) ? l : []);
      setGyms(Array.isArray(g) ? g : []);
    } catch { }
  }, []);

  useEffect(() => {
    loadAffiliates();
    loadGamification();
  }, [loadAffiliates, loadGamification]);

  const setAffiliateStatus = async (id, status) => {
    try {
      await apiRequest(`/admin/affiliates/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      notify(`Affiliate marked ${status}`);
      loadAffiliates();
    } catch (err) {
      notify(err.message || 'Status update failed', 'error');
    }
  };

  const processWithdrawal = async (id, status) => {
    try {
      await apiRequest(`/admin/affiliates/withdrawals/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      notify(status === 'Paid' ? 'Chapa payout executed' : 'Withdrawal rejected');
      loadAffiliates();
    } catch (err) {
      notify(err.message || 'Payout failed', 'error');
    }
  };

  const saveCommRule = async (e) => {
    e.preventDefault();
    try {
      const path = editingRuleId ? `/admin/affiliates/rules/${editingRuleId}` : '/admin/affiliates/rules';
      await apiRequest(path, {
        method: editingRuleId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ruleForm),
      });
      setEditingRuleId(null);
      setRuleForm({ name: '', targetType: 'marketplace_general', commissionType: 'percentage', commissionValue: 10, isActive: true });
      notify('Commission rule saved');
      loadAffiliates();
    } catch (err) {
      notify(err.message || 'Failed to save rule', 'error');
    }
  };

  const uploadMaterialFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await fetch(`${API_BASE}/admin/affiliates/materials/upload`, { method: 'POST', body: fd });
      const d = await res.json();
      if (!res.ok) throw new Error(d.message || 'Upload failed');
      setMatForm((prev) => ({ ...prev, url: d.url }));
      notify('File uploaded');
    } catch (err) {
      notify(err.message || 'Upload failed', 'error');
    }
    setUploading(false);
  };

  const saveMaterial = async (e) => {
    e.preventDefault();
    if (!matForm.title || !matForm.url) return;
    try {
      const path = editingMatId ? `/admin/affiliates/materials/${editingMatId}` : '/admin/affiliates/materials';
      await apiRequest(path, {
        method: editingMatId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(matForm),
      });
      setEditingMatId(null);
      setMatForm({ title: '', url: '', type: 'Image', description: '' });
      notify('Material saved');
      loadAffiliates();
    } catch (err) {
      notify(err.message || 'Failed to save material', 'error');
    }
  };

  const deleteMaterial = async (id) => {
    if (!window.confirm('Delete this material?')) return;
    try {
      await apiRequest(`/admin/affiliates/materials/${id}`, { method: 'DELETE' });
      notify('Material deleted');
      loadAffiliates();
    } catch (err) {
      notify(err.message || 'Failed to delete material', 'error');
    }
  };

  const createGamRule = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/gamification/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newGamRule.title,
          targetDays: parseInt(newGamRule.targetDays, 10),
          reward: newGamRule.reward,
          ...(newGamRule.gymId ? { gymId: newGamRule.gymId } : {}),
        }),
      });
      setGamModal(false);
      setNewGamRule({ title: '', targetDays: '', reward: '', gymId: '' });
      notify('Streak rule created');
      loadGamification();
    } catch (err) {
      notify(err.message || 'Failed to create rule', 'error');
    }
  };

  const deleteGamRule = async (id) => {
    try {
      await apiRequest(`/admin/gamification/rules/${id}`, { method: 'DELETE' });
      notify('Rule deleted');
      loadGamification();
    } catch (err) {
      notify(err.message || 'Failed to delete rule', 'error');
    }
  };

  const toggleRewardDelivered = async (logId, current) => {
    try {
      await apiRequest(`/admin/gamification/logs/${logId}/delivery`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDelivered: !current }),
      });
      notify(`Marked ${!current ? 'Delivered' : 'Pending'}`);
      loadGamification();
    } catch (err) {
      notify(err.message || 'Failed to update status', 'error');
    }
  };

  const pendingWithdrawals = withdrawals.filter((w) => w.status === 'Pending');
  const displayWithdrawals = withdrawals.filter((w) => (payoutFilter === 'Pending' ? w.status === 'Pending' : w.status !== 'Pending'));

  return (
    <div className="page-wrap">
      <PageHeader
        title="Growth, Affiliates & Rewards"
        subtitle={`Affiliate Chapa payouts (${chapaMode === 'live' ? 'Live' : 'Test'} Mode), commissions, and streak milestones.`}
        actions={
          section === 'gamification' && (
            <button type="button" className="btn btn-primary" onClick={() => setGamModal(true)}>
              <Plus size={14} />
              <span>New Streak Rule</span>
            </button>
          )
        }
      />

      <div className="metrics-grid">
        <MetricCard label="Affiliates" value={formatNumber(affiliates.length)} sub={`${affiliates.filter((a) => a.status === 'Active').length} active`} icon={Users} />
        <MetricCard label="Pending Payouts" value={formatNumber(pendingWithdrawals.length)} sub={`${formatNumber(pendingWithdrawals.reduce((s, w) => s + Number(w.amount || 0), 0))} ETB`} icon={CreditCard} />
        <MetricCard label="Active Streak Rules" value={formatNumber(gamRules.length)} icon={Award} />
        <MetricCard label="Issued Rewards" value={formatNumber(gamLogs.length)} icon={Gift} />
      </div>

      <SegmentedTabs
        active={section}
        onChange={setSection}
        tabs={[
          { key: 'affiliates', label: 'Affiliates & Payouts', icon: Users },
          { key: 'gamification', label: 'Streaks & Rewards', icon: Award },
        ]}
      />

      {section === 'affiliates' && (
        <>
          <div className="seg-tabs">
            {[
              ['directory', `Affiliates (${affiliates.length})`],
              ['withdrawals', `Payout Requests (${pendingWithdrawals.length} pending)`],
              ['rules', `Commission Rules (${commRules.length})`],
              ['materials', `Promo Materials (${materials.length})`],
            ].map(([k, lbl]) => (
              <button key={k} type="button" className={`seg-tab ${affTab === k ? 'active' : ''}`} onClick={() => setAffTab(k)}>
                {lbl}
              </button>
            ))}
          </div>

          {affTab === 'directory' && (
            <div className="surface card-pad">
              {affiliates.length === 0 ? (
                <EmptyState icon={Users} title="No registered affiliates" />
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead><tr><th>Affiliate</th><th>Code</th><th>Conversions</th><th>Pending Balance</th><th>Status</th><th>Action</th></tr></thead>
                    <tbody>
                      {affiliates.map((a) => (
                        <tr key={a.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{a.appUser?.name || 'Unknown'}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{a.appUser?.email}</div>
                          </td>
                          <td><StatusPill status={a.referralCode} tone="neutral" /></td>
                          <td className="tabular">{a.totalConversions}</td>
                          <td className="tabular" style={{ fontWeight: 600 }}>{Number(a.pendingBalance || 0).toFixed(2)} ETB</td>
                          <td><StatusPill status={a.status} /></td>
                          <td>
                            {a.status === 'Active' ? (
                              <button type="button" className="btn btn-danger btn-sm" onClick={() => setAffiliateStatus(a.id, 'Suspended')}>Suspend</button>
                            ) : (
                              <button type="button" className="btn btn-ok btn-sm" onClick={() => setAffiliateStatus(a.id, 'Active')}>Activate</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {affTab === 'withdrawals' && (
            <div className="surface card-pad">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>Chapa Withdrawal Requests</div>
                <div className="seg-tabs">
                  {['Pending', 'Completed'].map((p) => (
                    <button key={p} type="button" className={`seg-tab ${payoutFilter === p ? 'active' : ''}`} onClick={() => setPayoutFilter(p)}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              {displayWithdrawals.length === 0 ? (
                <EmptyState icon={CreditCard} title={`No ${payoutFilter.toLowerCase()} payouts`} />
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead><tr><th>Date</th><th>Affiliate</th><th>Bank / Wallet</th><th>Account</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
                    <tbody>
                      {displayWithdrawals.map((w) => (
                        <tr key={w.id}>
                          <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{new Date(w.requestedAt).toLocaleDateString()}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{w.affiliate?.appUser?.name || 'Unknown'}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{w.affiliate?.appUser?.phone}</div>
                          </td>
                          <td>{BANK_MAP[w.method] || w.method}</td>
                          <td>{w.accountInfo}</td>
                          <td className="tabular" style={{ fontWeight: 700 }}>{formatNumber(w.amount)} ETB</td>
                          <td><StatusPill status={w.status} /></td>
                          <td>
                            {w.status === 'Pending' && (
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button type="button" className="btn btn-ok btn-sm" onClick={() => processWithdrawal(w.id, 'Paid')}>
                                  <Check size={13} />
                                  <span>Pay via Chapa</span>
                                </button>
                                <button type="button" className="btn btn-danger btn-sm" onClick={() => processWithdrawal(w.id, 'Rejected')}>
                                  <X size={13} />
                                  <span>Reject</span>
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {affTab === 'rules' && (
            <div className="grid-chart-aside">
              <div className="surface card-pad">
                <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Active Commission Rules</div>
                {commRules.length === 0 ? (
                  <EmptyState icon={Percent} title="No commission rules" />
                ) : (
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead><tr><th>Rule</th><th>Target</th><th>Rate</th><th>Status</th><th></th></tr></thead>
                      <tbody>
                        {commRules.map((r) => (
                          <tr key={r.id}>
                            <td style={{ fontWeight: 600 }}>{r.name}</td>
                            <td>{String(r.targetType || '').replace('_', ' ')}</td>
                            <td className="tabular" style={{ fontWeight: 600 }}>{r.commissionValue}{r.commissionType === 'percentage' ? '%' : ' ETB'}</td>
                            <td><StatusPill status={r.isActive ? 'Active' : 'Inactive'} /></td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                  setEditingRuleId(r.id);
                                  setRuleForm({
                                    name: r.name, targetType: r.targetType,
                                    commissionType: r.commissionType, commissionValue: r.commissionValue, isActive: r.isActive,
                                  });
                                }}
                              >
                                Edit
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <form onSubmit={saveCommRule} className="surface card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{editingRuleId ? 'Edit Rule' : 'Create Rule'}</div>
                <div>
                  <label className="field-label">Name</label>
                  <input className="input" value={ruleForm.name} onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })} required />
                </div>
                <div>
                  <label className="field-label">Target</label>
                  <select className="input" value={ruleForm.targetType} onChange={(e) => setRuleForm({ ...ruleForm, targetType: e.target.value })}>
                    <option value="marketplace_general">Marketplace General</option>
                    <option value="gym_registration">Gym Registration</option>
                  </select>
                </div>
                <div className="grid-2">
                  <div>
                    <label className="field-label">Type</label>
                    <select className="input" value={ruleForm.commissionType} onChange={(e) => setRuleForm({ ...ruleForm, commissionType: e.target.value })}>
                      <option value="percentage">Percent (%)</option>
                      <option value="fixed">Fixed (ETB)</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Value</label>
                    <input type="number" className="input" value={ruleForm.commissionValue} onChange={(e) => setRuleForm({ ...ruleForm, commissionValue: Number(e.target.value) })} />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                    {editingRuleId ? 'Update Rule' : 'Save Rule'}
                  </button>
                  {editingRuleId && (
                    <button type="button" className="btn btn-secondary" onClick={() => setEditingRuleId(null)}>Cancel</button>
                  )}
                </div>
              </form>
            </div>
          )}

          {affTab === 'materials' && (
            <div className="grid-chart-aside">
              <div className="surface card-pad">
                <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Available Promo Materials</div>
                {materials.length === 0 ? (
                  <EmptyState icon={Gift} title="No materials uploaded" />
                ) : (
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead><tr><th>Title</th><th>Type</th><th>Description</th><th></th></tr></thead>
                      <tbody>
                        {materials.map((m) => (
                          <tr key={m.id}>
                            <td style={{ fontWeight: 600 }}>{m.title}</td>
                            <td><StatusPill status={m.type} tone="neutral" /></td>
                            <td style={{ color: 'var(--text-secondary)' }}>{m.description || '—'}</td>
                            <td>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => { setEditingMatId(m.id); setMatForm({ title: m.title, url: m.url, type: m.type, description: m.description || '' }); }}
                                >
                                  Edit
                                </button>
                                <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={() => deleteMaterial(m.id)}>
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <form onSubmit={saveMaterial} className="surface card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{editingMatId ? 'Edit Material' : 'Add Material'}</div>
                <div>
                  <label className="field-label">Title</label>
                  <input className="input" value={matForm.title} onChange={(e) => setMatForm({ ...matForm, title: e.target.value })} required />
                </div>
                <div>
                  <label className="field-label">Type</label>
                  <select className="input" value={matForm.type} onChange={(e) => setMatForm({ ...matForm, type: e.target.value, url: '' })}>
                    <option value="Image">Image</option>
                    <option value="Video">Video</option>
                    <option value="Document">Document</option>
                    <option value="Copy">Copy (Text)</option>
                  </select>
                </div>
                {matForm.type === 'Copy' ? (
                  <div>
                    <label className="field-label">Copy Text</label>
                    <textarea className="input" rows={3} value={matForm.url} onChange={(e) => setMatForm({ ...matForm, url: e.target.value })} />
                  </div>
                ) : (
                  <div>
                    <label className="field-label">File {matForm.url ? '(Uploaded)' : ''}</label>
                    <input type="file" onChange={uploadMaterialFile} />
                    {uploading && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>Uploading...</div>}
                  </div>
                )}
                <div>
                  <label className="field-label">Description</label>
                  <textarea className="input" rows={2} value={matForm.description} onChange={(e) => setMatForm({ ...matForm, description: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary" disabled={!matForm.title || !matForm.url}>
                  {editingMatId ? 'Update Material' : 'Publish Material'}
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {section === 'gamification' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="surface card-pad">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>Active Streak Rules</h3>
            {gamRules.length === 0 ? (
              <EmptyState icon={Award} title="No streak rules configured" />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
                {gamRules.map((rule) => (
                  <div key={rule.id} className="surface" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                          {rule.targetDays} Day Streak · {rule.gym?.gymName || 'Global'}
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>{rule.title}</div>
                      </div>
                      <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={() => deleteGamRule(rule.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-subtle)', fontSize: 13, fontWeight: 600 }}>
                      Reward: {rule.reward}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="surface card-pad">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>Reward Delivery Logs</h3>
            {gamLogs.length === 0 ? (
              <EmptyState icon={Gift} title="No rewards triggered yet" />
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Member</th><th>Gym</th><th>Rule</th><th>Reward</th><th>Issued</th><th>Delivered</th></tr></thead>
                  <tbody>
                    {gamLogs.map((log) => (
                      <tr key={log.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{log.user?.name || 'Member'}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{log.user?.phone || log.user?.email}</div>
                        </td>
                        <td>{log.gym?.gymName || '—'}</td>
                        <td>{log.rule?.title || '—'}</td>
                        <td><StatusPill status={log.rule?.reward || 'Reward'} tone="ok" /></td>
                        <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{new Date(log.issuedAt).toLocaleDateString()}</td>
                        <td>
                          <button
                            type="button"
                            className={`btn btn-sm ${log.isDelivered ? 'btn-ok' : 'btn-secondary'}`}
                            onClick={() => toggleRewardDelivered(log.id, log.isDelivered)}
                          >
                            {log.isDelivered ? 'Delivered' : 'Mark Delivered'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <ModalDialog isOpen={gamModal} onClose={() => setGamModal(false)} title="New Streak Rule" maxWidth={440}>
        <form onSubmit={createGamRule} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label className="field-label">Rule Title *</label>
            <input className="input" value={newGamRule.title} onChange={(e) => setNewGamRule({ ...newGamRule, title: e.target.value })} required placeholder="e.g. 30-Day Consistency" />
          </div>
          <div>
            <label className="field-label">Target Streak Days *</label>
            <input type="number" min="1" className="input" value={newGamRule.targetDays} onChange={(e) => setNewGamRule({ ...newGamRule, targetDays: e.target.value })} required />
          </div>
          <div>
            <label className="field-label">Reward *</label>
            <input className="input" value={newGamRule.reward} onChange={(e) => setNewGamRule({ ...newGamRule, reward: e.target.value })} required placeholder="e.g. Free 1-Month Pass" />
          </div>
          <div>
            <label className="field-label">Gym Scope (optional)</label>
            <select className="input" value={newGamRule.gymId} onChange={(e) => setNewGamRule({ ...newGamRule, gymId: e.target.value })}>
              <option value="">All Gyms (Global)</option>
              {gyms.map((g) => <option key={g.id} value={g.id}>{g.gymName}</option>)}
            </select>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setGamModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Rule</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default GrowthRewards;
