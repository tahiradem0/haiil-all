import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import ConfirmDialog from '../components/ConfirmDialog';

const RULE_TYPES = ['avoid_with', 'avoid_after', 'avoid_before'];

export default function InteractionsPage() {
    const toast = useToast();
    const [interactions, setInteractions] = useState([]);
    const [foods, setFoods] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState({ food_id: '', related_food_id: '', rule_type: 'avoid_with', reason: '', severity_score: 0.5, time_gap_minutes: 0 });
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const load = () => {
        Promise.all([api.getInteractions(), api.getFoods()])
            .then(([i, f]) => { setInteractions(i); setFoods(f.foods || []); })
            .finally(() => setLoading(false));
    };
    useEffect(load, []);

    const handleAdd = async () => {
        if (!form.food_id || !form.related_food_id) { toast('Select both foods', 'error'); return; }
        try { await api.createInteraction(form); toast('Interaction added!', 'success'); setShowForm(false); load(); }
        catch (err) { toast(err.message, 'error'); }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try { await api.deleteInteraction(deleteTarget.id); toast('Deleted!', 'success'); setDeleteTarget(null); load(); }
        catch (err) { toast(err.message, 'error'); }
        finally { setDeleting(false); }
    };

    if (loading) return <div className="page-loading"><div className="spinner"></div></div>;

    return (
        <div>
            <div className="page-header">
                <div><h1 className="page-title">Food Interactions</h1><p className="page-subtitle">Foods that should not be eaten together</p></div>
                <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ Add Interaction</button>
            </div>
            {showForm && <div className="card" style={{ marginBottom: 20 }}>
                <div className="card-header"><span className="card-title">New Interaction</span></div>
                <div className="card-body">
                    <div className="form-row">
                        <div className="form-group"><label className="form-label">Food A</label>
                            <select className="form-select" value={form.food_id} onChange={e => setForm({ ...form, food_id: e.target.value })}>
                                <option value="">Select food</option>
                                {foods.map(f => <option key={f.food_id} value={f.food_id}>{f.name}</option>)}
                            </select></div>
                        <div className="form-group"><label className="form-label">Food B (conflicting)</label>
                            <select className="form-select" value={form.related_food_id} onChange={e => setForm({ ...form, related_food_id: e.target.value })}>
                                <option value="">Select food</option>
                                {foods.map(f => <option key={f.food_id} value={f.food_id}>{f.name}</option>)}
                            </select></div>
                    </div>
                    <div className="form-row-3">
                        <div className="form-group"><label className="form-label">Rule Type</label>
                            <select className="form-select" value={form.rule_type} onChange={e => setForm({ ...form, rule_type: e.target.value })}>
                                {RULE_TYPES.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
                            </select></div>
                        <div className="form-group"><label className="form-label">Severity (0-1)</label>
                            <div className="range-slider-wrap">
                                <input className="range-slider" type="range" min="0" max="1" step="0.01" value={form.severity_score}
                                    onChange={e => setForm({ ...form, severity_score: parseFloat(e.target.value) })} />
                                <span className="range-value">{form.severity_score.toFixed(2)}</span>
                            </div></div>
                        <div className="form-group"><label className="form-label">Time Gap (min)</label>
                            <input className="form-input" type="number" value={form.time_gap_minutes} onChange={e => setForm({ ...form, time_gap_minutes: parseInt(e.target.value) || 0 })} /></div>
                    </div>
                    <div className="form-group"><label className="form-label">Reason</label>
                        <textarea className="form-textarea" value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} placeholder="Why these foods should not be combined..." /></div>
                    <button className="btn btn-primary" onClick={handleAdd}>Save Interaction</button>
                </div>
            </div>}
            <div className="card">
                <div className="card-header"><span className="card-title">All Interactions ({interactions.length})</span></div>
                <div className="card-body" style={{ padding: 0 }}>
                    {interactions.length === 0 ? <div className="empty-state"><div className="empty-state-text">No interactions defined</div></div> :
                        <div className="data-table-wrap"><table className="data-table">
                            <thead><tr><th>Food A</th><th>Rule</th><th>Food B</th><th>Severity</th><th>Reason</th><th></th></tr></thead>
                            <tbody>{interactions.map(i => (
                                <tr key={i.interaction_id}>
                                    <td><span className="food-name">{i.food_name || i.food_id}</span></td>
                                    <td><span className="badge badge-warning">{i.rule_type?.replace(/_/g, ' ')}</span></td>
                                    <td><span className="food-name">{i.related_food_name || i.related_food_id}</span></td>
                                    <td><span className="badge badge-danger">{i.severity_score}</span></td>
                                    <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{i.reason || '—'}</td>
                                    <td><button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget({ id: i.interaction_id, name: 'this interaction' })}>🗑️</button></td>
                                </tr>
                            ))}</tbody>
                        </table></div>}
                </div>
            </div>
            {deleteTarget && (
                <ConfirmDialog
                    title="Delete Interaction"
                    message="Are you sure you want to delete this interaction?"
                    onConfirm={confirmDelete}
                    onCancel={() => setDeleteTarget(null)}
                    loading={deleting}
                />
            )}
        </div>
    );
}
