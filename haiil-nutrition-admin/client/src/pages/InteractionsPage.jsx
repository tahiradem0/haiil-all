import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import ConfirmDialog from '../components/ConfirmDialog';

const RULE_TYPES = ['pairs_with', 'avoid_with', 'avoid_after', 'avoid_before'];

export default function InteractionsPage() {
    const toastContext = useToast();
    const toast = (msg, type = 'info') => {
        if (typeof toastContext === 'function') toastContext(msg, type);
        else console.log(`[Toast ${type}]:`, msg);
    };
    const [interactions, setInteractions] = useState([]);
    const [foods, setFoods] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [activeTab, setActiveTab] = useState('all'); // 'all' | 'pairings' | 'avoidances'
    const [search, setSearch] = useState('');
    const [form, setForm] = useState({ 
        food_id: '', 
        related_food_id: '', 
        rule_type: 'pairs_with', 
        reason: 'Cultural staple vehicle: Traditional scooped dining.', 
        severity_score: 2.0, 
        time_gap_minutes: 0 
    });
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const load = () => {
        Promise.all([api.getInteractions(), api.getFoods()])
            .then(([i, f]) => { 
                setInteractions(i || []); 
                setFoods(f.foods || []); 
            })
            .finally(() => setLoading(false));
    };
    useEffect(load, []);

    const handleAdd = async () => {
        if (!form.food_id || !form.related_food_id) { toast('Select both foods', 'error'); return; }
        try { 
            await api.createInteraction(form); 
            toast('Interaction rule added successfully!', 'success'); 
            setShowForm(false); 
            load(); 
        } catch (err) { 
            toast(err.message, 'error'); 
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try { 
            await api.deleteInteraction(deleteTarget.id); 
            toast('Rule deleted!', 'success'); 
            setDeleteTarget(null); 
            load(); 
        } catch (err) { 
            toast(err.message, 'error'); 
        } finally { 
            setDeleting(false); 
        }
    };

    // Quick pairing helpers
    const quickAssignInjera = () => {
        const injera = foods.find(f => (f.name || '').toLowerCase() === 'injera' || (f.name || '').toLowerCase().includes('injera'));
        setForm({
            food_id: '',
            related_food_id: injera ? injera.food_id : '',
            rule_type: 'pairs_with',
            reason: 'Mandatory Ethiopian vehicle: Stew scooped with fresh rolled Injera.',
            severity_score: 2.0,
            time_gap_minutes: 0
        });
        setShowForm(true);
    };

    const quickAssignBread = () => {
        const dabo = foods.find(f => (f.name || '').toLowerCase().includes('dabo') || (f.name || '').toLowerCase().includes('bread'));
        setForm({
            food_id: '',
            related_food_id: dabo ? dabo.food_id : '',
            rule_type: 'pairs_with',
            reason: 'Ethiopian breakfast vehicle: Eaten with fresh Bread (Dabo).',
            severity_score: 1.0,
            time_gap_minutes: 0
        });
        setShowForm(true);
    };

    const pairings = interactions.filter(i => i.rule_type === 'pairs_with');
    const avoidances = interactions.filter(i => i.rule_type !== 'pairs_with');

    const filtered = interactions.filter(i => {
        if (activeTab === 'pairings' && i.rule_type !== 'pairs_with') return false;
        if (activeTab === 'avoidances' && i.rule_type === 'pairs_with') return false;
        if (search) {
            const s = search.toLowerCase();
            const fA = (i.food_name || '').toLowerCase();
            const fB = (i.related_food_name || '').toLowerCase();
            const r = (i.reason || '').toLowerCase();
            return fA.includes(s) || fB.includes(s) || r.includes(s);
        }
        return true;
    });

    if (loading) return <div className="page-loading"><div className="spinner"></div></div>;

    return (
        <div>
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 className="page-title">Interactions & Cultural Pairings</h1>
                    <p className="page-subtitle">Manage mandatory vehicle pairings (Injera / Dabo) and digestion avoidances.</p>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                    <button className="btn btn-secondary btn-sm" onClick={quickAssignInjera} style={{ borderColor: 'var(--success)', fontWeight: 600 }}>
                        🫓 + Pair with Injera
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={quickAssignBread} style={{ borderColor: 'var(--primary)', fontWeight: 600 }}>
                        🥖 + Pair with Bread
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>
                        {showForm ? 'Cancel' : '+ Add Custom Rule'}
                    </button>
                </div>
            </div>

            {/* Quick Filter Tabs */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
                <button 
                    className={`btn btn-sm ${activeTab === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setActiveTab('all')}
                >
                    All Rules ({interactions.length})
                </button>
                <button 
                    className={`btn btn-sm ${activeTab === 'pairings' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setActiveTab('pairings')}
                >
                    🫓 Ethiopian Staple Pairings ({pairings.length})
                </button>
                <button 
                    className={`btn btn-sm ${activeTab === 'avoidances' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setActiveTab('avoidances')}
                >
                    ⚠️ Avoidances & Conflicts ({avoidances.length})
                </button>
            </div>

            {showForm && (
                <div className="card" style={{ marginBottom: 20 }}>
                    <div className="card-header"><span className="card-title">New Interaction / Pairing Rule</span></div>
                    <div className="card-body">
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Primary Food (e.g. Stew, Meat, Egg)</label>
                                <select className="form-select" value={form.food_id} onChange={e => setForm({ ...form, food_id: e.target.value })}>
                                    <option value="">Select food...</option>
                                    {foods.map(f => <option key={f.food_id} value={f.food_id}>{f.name}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Paired / Conflicting Food (e.g. Injera, Dabo)</label>
                                <select className="form-select" value={form.related_food_id} onChange={e => setForm({ ...form, related_food_id: e.target.value })}>
                                    <option value="">Select food...</option>
                                    {foods.map(f => <option key={f.food_id} value={f.food_id}>{f.name}</option>)}
                                </select>
                            </div>
                        </div>
                        <div className="form-row-3">
                            <div className="form-group">
                                <label className="form-label">Rule Type</label>
                                <select className="form-select" value={form.rule_type} onChange={e => setForm({ ...form, rule_type: e.target.value })}>
                                    {RULE_TYPES.map(r => (
                                        <option key={r} value={r}>
                                            {r === 'pairs_with' ? '🫓 Served With (Mandatory Vehicle)' : r.replace(/_/g, ' ')}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Serving Ratio / Severity</label>
                                <input 
                                    className="form-input" 
                                    type="number" 
                                    step="0.5" 
                                    value={form.severity_score}
                                    onChange={e => setForm({ ...form, severity_score: parseFloat(e.target.value) || 1.0 })} 
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Time Gap (min)</label>
                                <input className="form-input" type="number" value={form.time_gap_minutes} onChange={e => setForm({ ...form, time_gap_minutes: parseInt(e.target.value) || 0 })} />
                            </div>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Reason / Cultural Context</label>
                            <textarea className="form-textarea" value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} placeholder="Reason for this pairing or avoidance..." />
                        </div>
                        <button className="btn btn-primary" onClick={handleAdd}>Save Rule</button>
                    </div>
                </div>
            )}

            <div className="card">
                <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="card-title">
                        {activeTab === 'pairings' ? '🫓 Active Ethiopian Staple Pairings' : (activeTab === 'avoidances' ? '⚠️ Active Avoidances' : 'All Rules')} ({filtered.length})
                    </span>
                    <input 
                        className="form-input" 
                        style={{ maxWidth: 240, padding: '6px 12px', fontSize: '13px' }} 
                        placeholder="Search rules..." 
                        value={search} 
                        onChange={e => setSearch(e.target.value)} 
                    />
                </div>
                <div className="card-body" style={{ padding: 0 }}>
                    {filtered.length === 0 ? (
                        <div className="empty-state"><div className="empty-state-text">No rules match criteria</div></div>
                    ) : (
                        <div className="data-table-wrap">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Primary Food</th>
                                        <th>Rule Type</th>
                                        <th>Paired / Conflicted Food</th>
                                        <th>Serving / Ratio</th>
                                        <th>Reason & Cultural Context</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.map(i => {
                                        const isPairing = i.rule_type === 'pairs_with';
                                        return (
                                            <tr key={i.interaction_id}>
                                                <td><span className="food-name" style={{ fontWeight: 600 }}>{i.food_name || i.food_id}</span></td>
                                                <td>
                                                    <span className={`badge ${isPairing ? 'badge-success' : 'badge-warning'}`}>
                                                        {isPairing ? '🫓 Served With' : i.rule_type?.replace(/_/g, ' ')}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span className="food-name" style={{ fontWeight: 600, color: isPairing ? 'var(--primary)' : 'inherit' }}>
                                                        {i.related_food_name || i.related_food_id}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span className="badge badge-accent">
                                                        {isPairing ? `${i.severity_score}x serving` : `Severity: ${i.severity_score}`}
                                                    </span>
                                                </td>
                                                <td style={{ maxWidth: 280, fontSize: '0.85rem', color: 'var(--gray-600)' }}>
                                                    {i.reason || '—'}
                                                </td>
                                                <td>
                                                    <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget({ id: i.interaction_id, name: `${i.food_name} ➔ ${i.related_food_name}` })}>
                                                        🗑️
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {deleteTarget && (
                <ConfirmDialog
                    title="Delete Rule"
                    message={`Are you sure you want to delete the rule between ${deleteTarget.name}?`}
                    onConfirm={confirmDelete}
                    onCancel={() => setDeleteTarget(null)}
                    loading={deleting}
                />
            )}
        </div>
    );
}
