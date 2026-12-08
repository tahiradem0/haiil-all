import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2, Users, DollarSign, Activity, Dumbbell, CreditCard,
  Unlock, Star, Trash2, Eye, Plus, Check, X, ChevronLeft,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, ResponsiveContainer,
  Tooltip, XAxis, YAxis, CartesianGrid,
} from 'recharts';
import {
  PageHeader, SegmentedTabs, MetricCard, StatusPill, SearchField, ModalDialog, EmptyState, ChartTooltip,
} from '../components/AdminPrimitives';
import { useGlobalState } from '../context/GlobalState';
import { apiRequest, formatNumber } from '../utils/api';

const CATEGORIES = ['Strength', 'Cardio', 'Free Weights', 'Bodyweight', 'Accessories'];

const GymOS = ({ initialTab = 'overview' }) => {
  const { notify } = useGlobalState();
  const [tab, setTab] = useState(initialTab);
  const [stats, setStats] = useState(null);
  const [sysEquip, setSysEquip] = useState([]);
  const [equipReqs, setEquipReqs] = useState([]);
  const [search, setSearch] = useState('');
  const [filterGym, setFilterGym] = useState('All Gyms');

  const [inspectGym, setInspectGym] = useState(null);
  const [rateGym, setRateGym] = useState(null);
  const [ratingVal, setRatingVal] = useState(0);
  const [deleteGym, setDeleteGym] = useState(null);

  const [addEquipOpen, setAddEquipOpen] = useState(false);
  const [newEquip, setNewEquip] = useState({ name: '', category: 'Strength', img: '' });

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadAll = useCallback(async () => {
    try {
      const [s, eq, reqs] = await Promise.all([
        apiRequest('/admin/gym-os-stats'),
        apiRequest('/admin/system-equipment').catch(() => []),
        apiRequest('/admin/equipment-requests').catch(() => []),
      ]);
      setStats(s);
      setSysEquip(Array.isArray(eq) ? eq : []);
      setEquipReqs(Array.isArray(reqs) ? reqs : []);
    } catch (err) {
      notify(err.message || 'Failed to load Gym OS data', 'error');
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const unlockDoor = async (gym) => {
    try {
      await apiRequest('/hardware/trigger-unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gymId: gym.originalId || gym.id }),
      });
      notify(`Door unlock signal sent to ${gym.name}`);
    } catch (err) {
      notify(err.message || 'Unlock signal failed', 'error');
    }
  };

  const saveRating = async (e) => {
    e.preventDefault();
    if (!rateGym) return;
    try {
      await apiRequest(`/admin/gym/${rateGym.originalId || rateGym.id}/rate`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: Number(ratingVal) }),
      });
      notify(`Updated rating for ${rateGym.name}`);
      setRateGym(null);
      loadAll();
    } catch (err) {
      notify(err.message || 'Failed to save rating', 'error');
    }
  };

  const confirmDeleteGym = async () => {
    if (!deleteGym) return;
    try {
      await apiRequest(`/admin/gym/${deleteGym.originalId || deleteGym.id}`, { method: 'DELETE' });
      notify(`${deleteGym.name} removed`);
      setDeleteGym(null);
      if (inspectGym?.id === deleteGym.id) setInspectGym(null);
      loadAll();
    } catch (err) {
      notify(err.message || 'Failed to remove gym', 'error');
    }
  };

  const addEquipment = async (e) => {
    e.preventDefault();
    if (!newEquip.name.trim()) return;
    try {
      await apiRequest('/admin/system-equipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newEquip),
      });
      setAddEquipOpen(false);
      setNewEquip({ name: '', category: 'Strength', img: '' });
      notify('Machine added to library');
      loadAll();
    } catch (err) {
      notify(err.message || 'Failed to add equipment', 'error');
    }
  };

  const deleteEquipment = async (id, name) => {
    if (!window.confirm(`Delete "${name}" from global library?`)) return;
    try {
      await apiRequest(`/admin/system-equipment/${id}`, { method: 'DELETE' });
      notify('Machine deleted');
      loadAll();
    } catch (err) {
      notify(err.message || 'Failed to delete equipment', 'error');
    }
  };

  const updateRequestStatus = async (id, status) => {
    try {
      await apiRequest(`/admin/equipment-requests/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      notify(`Equipment request ${status.toLowerCase()}`);
      loadAll();
    } catch (err) {
      notify(err.message || 'Failed to update request', 'error');
    }
  };

  if (!stats) {
    return (
      <div className="center-loading">
        <div className="spinner" />
        <span>Loading Gyms & OS...</span>
      </div>
    );
  }

  const tenants = stats.lists?.gymTenants || [];
  const gymAdmins = stats.lists?.gymAdmins || [];
  const paymentsData = stats.lists?.payments || [];
  const gymEquipData = stats.lists?.equipment || [];
  const attendanceLogs = stats.lists?.attendance || [];
  const monthlyGrowth = stats.charts?.monthlyGrowth || [];
  const revenueByGym = stats.charts?.revenueByGym || [];

  if (inspectGym) {
    const g = tenants.find((x) => x.id === inspectGym) || inspectGym;
    return (
      <div className="page-wrap">
        <PageHeader
          title={g.name}
          subtitle={`${g.location || 'Location unset'} · ${g.plan} Plan`}
          actions={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setInspectGym(null)}>
                <ChevronLeft size={15} />
                <span>Back to Fleet</span>
              </button>
              <button type="button" className="btn btn-ok" onClick={() => unlockDoor(g)}>
                <Unlock size={15} />
                <span>Unlock Smart Door</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setRatingVal(g.haiilRating || 0);
                  setRateGym(g);
                }}
              >
                <Star size={15} />
                <span>Rate Gym</span>
              </button>
              <button type="button" className="btn btn-danger" onClick={() => setDeleteGym(g)}>
                <Trash2 size={15} />
                <span>Delete</span>
              </button>
            </>
          }
        />

        <div className="metrics-grid">
          <MetricCard label="Members" value={formatNumber(g.members)} icon={Users} />
          <MetricCard label="Revenue" value={`${formatNumber(g.revenue)} ETB`} icon={DollarSign} />
          <MetricCard label="Uptime" value={`${g.uptime ?? 100}%`} icon={Activity} />
          <MetricCard label="Haiil Rating" value={g.haiilRating > 0 ? `${Number(g.haiilRating).toFixed(1)} / 10` : 'Unrated'} icon={Star} />
        </div>

        <div className="grid-2">
          <div className="surface card-pad">
            <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Active Modules</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {(g.modules || []).map((m) => (
                <StatusPill key={m} status={m} tone="neutral" />
              ))}
            </div>
          </div>
          <div className="surface card-pad">
            <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Admins</h3>
            {(g.admins || []).map((a) => (
              <div key={a} style={{ fontSize: 13, fontWeight: 500, marginBottom: 4 }}>{a}</div>
            ))}
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
              Last login: {g.lastLogin || '—'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const filteredTenants = tenants.filter((g) => {
    const q = search.toLowerCase();
    return !q || String(g.name || '').toLowerCase().includes(q) || String(g.location || '').toLowerCase().includes(q);
  });

  const filteredPayments = filterGym === 'All Gyms' ? paymentsData : paymentsData.filter((p) => p.gym === filterGym);
  const filteredGymEquip = filterGym === 'All Gyms' ? gymEquipData : gymEquipData.filter((e) => e.gym === filterGym);
  const filteredSysEquip = sysEquip.filter((e) => {
    const q = search.toLowerCase();
    return !q || String(e.name || '').toLowerCase().includes(q) || String(e.category || '').toLowerCase().includes(q);
  });

  return (
    <div className="page-wrap">
      <PageHeader
        title="Gyms & Operating System"
        subtitle="Partner gyms, smart door triggers, member payments, and global equipment management."
        actions={
          tab === 'equipment' && (
            <button type="button" className="btn btn-primary" onClick={() => setAddEquipOpen(true)}>
              <Plus size={15} />
              <span>Add System Machine</span>
            </button>
          )
        }
      />

      <div className="metrics-grid">
        <MetricCard label="Active Tenants" value={formatNumber(stats.tenants?.active)} sub={`of ${formatNumber(stats.tenants?.total)} total gyms`} icon={Building2} />
        <MetricCard label="Total Gym Members" value={formatNumber(stats.members?.total)} sub={`+${formatNumber(stats.members?.growth)} this month`} icon={Users} />
        <MetricCard label="Platform MRR" value={`${formatNumber(stats.revenue?.mrr)} ETB`} sub={`+${stats.revenue?.growthPercent ?? 0}% growth`} icon={DollarSign} />
        <MetricCard label="Pending Equipment Reqs" value={formatNumber(equipReqs.filter((r) => r.status === 'Pending').length)} icon={Dumbbell} />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <SegmentedTabs
          active={tab}
          onChange={setTab}
          tabs={[
            { key: 'overview', label: 'Fleet Overview', icon: Activity },
            { key: 'tenants', label: `Gyms (${tenants.length})`, icon: Building2 },
            { key: 'payments', label: 'Payments & Logs', icon: CreditCard },
            { key: 'equipment', label: 'Equipment & Requests', icon: Dumbbell },
          ]}
        />

        {(tab === 'tenants' || tab === 'equipment') && (
          <SearchField value={search} onChange={setSearch} placeholder={tab === 'tenants' ? 'Search gym or location...' : 'Search equipment...'} />
        )}

        {(tab === 'payments') && (
          <select className="input" style={{ width: 200 }} value={filterGym} onChange={(e) => setFilterGym(e.target.value)}>
            <option>All Gyms</option>
            {tenants.map((g) => <option key={g.id} value={g.name}>{g.name}</option>)}
          </select>
        )}
      </div>

      {tab === 'overview' && (
        <div className="grid-2">
          <div className="surface card-pad">
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Platform Growth</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>Monthly member growth across tenants</div>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={monthlyGrowth} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="members" name="Members" stroke="var(--text-primary)" fill="var(--bg-hover)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="surface card-pad">
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Revenue by Gym</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>Collected volume (ETB)</div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={revenueByGym} barSize={22} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="gym" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip suffix=" ETB" />} />
                <Bar dataKey="revenue" name="Revenue" fill="var(--text-primary)" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'tenants' && (
        <div className="surface card-pad">
          {filteredTenants.length === 0 ? (
            <EmptyState icon={Building2} title="No gyms found" />
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Gym</th>
                    <th>Location</th>
                    <th>Plan</th>
                    <th>Members</th>
                    <th>Rating</th>
                    <th>Revenue</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTenants.map((g) => (
                    <tr key={g.id}>
                      <td style={{ fontWeight: 600 }}>{g.name}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{g.location}</td>
                      <td><StatusPill status={g.plan} tone="neutral" /></td>
                      <td className="tabular">{formatNumber(g.members)}</td>
                      <td className="tabular">{g.haiilRating > 0 ? `${Number(g.haiilRating).toFixed(1)} / 10` : 'Unrated'}</td>
                      <td className="tabular" style={{ fontWeight: 600 }}>{formatNumber(g.revenue)} ETB</td>
                      <td><StatusPill status={g.status} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="icon-btn" onClick={() => setInspectGym(g.id)} title="Inspect Gym">
                            <Eye size={14} />
                          </button>
                          <button type="button" className="icon-btn" onClick={() => unlockDoor(g)} title="Unlock Smart Door">
                            <Unlock size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => { setRatingVal(g.haiilRating || 0); setRateGym(g); }}
                            title="Rate Gym"
                          >
                            <Star size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ color: 'var(--danger)' }}
                            onClick={() => setDeleteGym(g)}
                            title="Delete Gym"
                          >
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
      )}

      {tab === 'payments' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="surface card-pad">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Cross-Gym Payment Ledger</h3>
            {filteredPayments.length === 0 ? (
              <EmptyState icon={CreditCard} title="No payment transactions" />
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr><th>ID</th><th>Gym</th><th>Type</th><th>Member</th><th>Amount</th><th>Status</th><th>Date</th></tr>
                  </thead>
                  <tbody>
                    {filteredPayments.map((p) => (
                      <tr key={p.id}>
                        <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-secondary)' }}>{p.id}</td>
                        <td style={{ fontWeight: 600 }}>{p.gym}</td>
                        <td>{p.type}</td>
                        <td>{p.member}</td>
                        <td className="tabular" style={{ fontWeight: 600 }}>{p.amount} ETB</td>
                        <td><StatusPill status={p.status} /></td>
                        <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{p.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid-2">
            <div className="surface card-pad">
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Gym Admins</h3>
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Name</th><th>Gym</th><th>Role</th><th>Status</th></tr></thead>
                  <tbody>
                    {gymAdmins.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{a.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{a.email}</div>
                        </td>
                        <td>{a.gym}</td>
                        <td><StatusPill status={a.role} tone="neutral" /></td>
                        <td><StatusPill status={a.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="surface card-pad">
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Recent Door Attendance</h3>
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Member</th><th>Gym</th><th>Status</th><th>Time</th></tr></thead>
                  <tbody>
                    {attendanceLogs.slice(0, 12).map((l, idx) => (
                      <tr key={l.id || idx}>
                        <td style={{ fontWeight: 600 }}>{l.member || l.name || 'Member'}</td>
                        <td>{l.gym || '—'}</td>
                        <td><StatusPill status={l.status || 'Checked In'} /></td>
                        <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{l.time || '—'}</td>
                      </tr>
                    ))}
                    {attendanceLogs.length === 0 && (
                      <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No attendance logs yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'equipment' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="surface card-pad">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Gym Equipment Requests</h3>
            {equipReqs.length === 0 ? (
              <EmptyState icon={Dumbbell} title="No equipment requests" subtitle="Requests submitted by gym admins appear here." />
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr><th>Machine</th><th>Type</th><th>Gym ID</th><th>Note</th><th>Status</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {equipReqs.map((req) => (
                      <tr key={req.id}>
                        <td style={{ fontWeight: 600 }}>{req.machineName}</td>
                        <td>{req.type}</td>
                        <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{req.gymId}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>{req.note || '—'}</td>
                        <td><StatusPill status={req.status} /></td>
                        <td>
                          {req.status === 'Pending' && (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="btn btn-ok btn-sm" onClick={() => updateRequestStatus(req.id, 'Approved')}>
                                <Check size={13} />
                                <span>Approve</span>
                              </button>
                              <button type="button" className="btn btn-danger btn-sm" onClick={() => updateRequestStatus(req.id, 'Rejected')}>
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

          <div className="surface card-pad">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Global Equipment Library ({filteredSysEquip.length})</h3>
            {filteredSysEquip.length === 0 ? (
              <EmptyState icon={Dumbbell} title="No machines in library" />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
                {filteredSysEquip.map((eq) => (
                  <div key={eq.id} className="surface" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {eq.img && (
                      <img src={eq.img} alt={eq.name} style={{ width: '100%', height: 110, objectFit: 'cover', borderRadius: 8 }} />
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13.5 }}>{eq.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{eq.category}</div>
                      </div>
                      <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={() => deleteEquipment(eq.id, eq.name)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {filteredGymEquip.length > 0 && (
            <div className="surface card-pad">
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Gym-Owned Inventory</h3>
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Machine</th><th>Gym</th><th>Condition</th><th>Last Maint</th><th>Status</th></tr></thead>
                  <tbody>
                    {filteredGymEquip.map((e) => (
                      <tr key={e.id}>
                        <td style={{ fontWeight: 600 }}>{e.name}</td>
                        <td>{e.gym}</td>
                        <td>{e.condition}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>{e.lastMaint}</td>
                        <td><StatusPill status={e.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rate Gym Modal */}
      <ModalDialog isOpen={Boolean(rateGym)} onClose={() => setRateGym(null)} title={`Rate ${rateGym?.name || ''}`} maxWidth={380}>
        <form onSubmit={saveRating} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label className="field-label">Official Haiil Rating (0.0 – 10.0)</label>
            <input
              type="number"
              min="0"
              max="10"
              step="0.1"
              className="input"
              style={{ fontSize: 22, fontWeight: 700, textAlign: 'center' }}
              value={ratingVal}
              onChange={(e) => setRatingVal(e.target.value)}
            />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setRateGym(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Rating</button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Gym Modal */}
      <ModalDialog isOpen={Boolean(deleteGym)} onClose={() => setDeleteGym(null)} title="Delete Gym" maxWidth={420}>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Permanently remove <strong>{deleteGym?.name}</strong> and all associated members, equipment, and bills? This cannot be undone.
        </p>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={() => setDeleteGym(null)}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={confirmDeleteGym}>Delete Permanently</button>
        </div>
      </ModalDialog>

      {/* Add System Equipment Modal */}
      <ModalDialog isOpen={addEquipOpen} onClose={() => setAddEquipOpen(false)} title="Add Machine to Library" maxWidth={440}>
        <form onSubmit={addEquipment} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label className="field-label">Machine Name *</label>
            <input className="input" value={newEquip.name} onChange={(e) => setNewEquip({ ...newEquip, name: e.target.value })} required placeholder="e.g. Cable Crossover" />
          </div>
          <div>
            <label className="field-label">Category</label>
            <select className="input" value={newEquip.category} onChange={(e) => setNewEquip({ ...newEquip, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label">Image URL</label>
            <input className="input" value={newEquip.img} onChange={(e) => setNewEquip({ ...newEquip, img: e.target.value })} placeholder="https://..." />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setAddEquipOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Add Machine</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};

export default GymOS;
