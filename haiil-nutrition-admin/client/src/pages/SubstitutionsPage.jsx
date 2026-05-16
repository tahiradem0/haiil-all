import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import ConfirmDialog from '../components/ConfirmDialog';

const SUB_TYPES = ['cheaper', 'higher_protein', 'lower_calorie', 'vegetarian', 'lower_sodium'];

export default function SubstitutionsPage() {
    const toast = useToast();
    const [subs, setSubs] = useState([]);
    const [foods, setFoods] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState({ food_id: '', substitute_food_id: '', substitution_type: 'cheaper', priority_score: 0.5 });
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const load = () => {
        Promise.all([api.getSubstitutions(), api.getFoods()])
            .then(([s, f]) => { setSubs(s); setFoods(f.foods || []); })
            .finally(() => setLoading(false));
    };
    useEffect(load, []);

    const handleAdd = async () => {
        if (!form.food_id || !form.substitute_food_id) { toast('Select both foods', 'error'); return; }
        try { await api.createSubstitution(form); toast('Substitution added!', 'success'); setShowForm(false); load(); }
        catch (err) { toast(err.message, 'error'); }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try { await api.deleteSubstitution(deleteTarget.fid, deleteTarget.sid); toast('Removed!', 'success'); setDeleteTarget(null); load(); }
        catch (err) { toast(err.message, 'error'); }
        finally { setDeleting(false); }
    };

    if (loading) return <div className="page-loading"><div className="spinner"></div></div>;

    return (
        <div>
            <div className="page-header">
                <div><h1 className="page-title">Substitutions</h1><p className="page-subtitle">Alternative food options</p></div>
                <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>+ Add Substitution</button>
            </div>
            {showForm && <div className="card" style={{ marginBottom: 20 }}>
                <div className="card-header"><span className="card-title">New Substitution</span></div>
                <div className="card-body">
                    <div className="form-row">
                        <div className="form-group"><label className="form-label">Original Food</label>
                            <select className="form-select" value={form.food_id} onChange={e => setForm({ ...form, food_id: e.target.value })}>
                                <option value="">Select food</option>
                                {foods.map(f => <option key={f.food_id} value={f.food_id}>{f.name}</option>)}
                            </select></div>
                        <div className="form-group"><label className="form-label">Substitute Food</label>
                            <select className="form-select" value={form.substitute_food_id} onChange={e => setForm({ ...form, substitute_food_id: e.target.value })}>
                                <option value="">Select food</option>
                                {foods.map(f => <option key={f.food_id} value={f.food_id}>{f.name}</option>)}
                            </select></div>
                    </div>
                    <div className="form-row">
                        <div className="form-group"><label className="form-label">Type</label>
                            <select className="form-select" value={form.substitution_type} onChange={e => setForm({ ...form, substitution_type: e.target.value })}>
                                {SUB_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
                            </select></div>
                        <div className="form-group"><label className="form-label">Priority (0-1)</label>
                            <div className="range-slider-wrap">
                                <input className="range-slider" type="range" min="0" max="1" step="0.01" value={form.priority_score}
                                    onChange={e => setForm({ ...form, priority_score: parseFloat(e.target.value) })} />
                                <span className="range-value">{form.priority_score.toFixed(2)}</span>
                            </div></div>
                    </div>
                    <button className="btn btn-primary" onClick={handleAdd}>Save Substitution</button>
                </div>
            </div>}
            <div className="card">
                <div className="card-header"><span className="card-title">All Substitutions ({subs.length})</span></div>
                <div className="card-body" style={{ padding: 0 }}>
                    {subs.length === 0 ? <div className="empty-state"><div className="empty-state-text">No substitutions defined</div></div> :
                        <div className="data-table-wrap"><table className="data-table">
                            <thead><tr><th>Original</th><th>→</th><th>Substitute</th><th>Type</th><th>Priority</th><th></th></tr></thead>
                            <tbody>{subs.map(s => (
                                <tr key={`${s.food_id}-${s.substitute_food_id}`}>
                                    <td><span className="food-name">{s.food_name || s.food_id}</span></td>
                                    <td>→</td>
                                    <td><span className="food-name">{s.substitute_name || s.substitute_food_id}</span></td>
                                    <td><span className="badge badge-info">{s.substitution_type?.replace(/_/g, ' ')}</span></td>
                                    <td><span className="badge badge-accent">{s.priority_score}</span></td>
                                    <td><button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget({ fid: s.food_id, sid: s.substitute_food_id, name: 'this substitution' })}>🗑️</button></td>
                                </tr>
                            ))}</tbody>
                        </table></div>}
                </div>
            </div>
            {deleteTarget && (
                <ConfirmDialog
                    title="Remove Substitution"
                    message="Are you sure you want to remove this substitution?"
                    onConfirm={confirmDelete}
                    onCancel={() => setDeleteTarget(null)}
                    loading={deleting}
                />
            )}
        </div>
    );
}
