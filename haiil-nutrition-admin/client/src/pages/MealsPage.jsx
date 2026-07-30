import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import ConfirmDialog from '../components/ConfirmDialog';

const MEAL_ENUM = ['breakfast', 'lunch', 'dinner', 'snack', 'pre_workout', 'post_workout'];

export default function MealsPage() {
    const toast = useToast();
    const [types, setTypes] = useState([]);
    const [templates, setTemplates] = useState([]);
    const [newType, setNewType] = useState('');
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [tpl, setTpl] = useState({ meal_type: 'breakfast', protein_category: '', carb_category: '', fat_category: '', vegetable_category: '' });
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const load = () => {
        Promise.all([api.getMealTypes(), api.getMealTemplates()])
            .then(([t, tp]) => { setTypes(t); setTemplates(tp); })
            .finally(() => setLoading(false));
    };
    useEffect(load, []);

    const addType = async () => {
        if (!newType.trim()) return;
        try { await api.createMealType({ name: newType }); toast('Meal type added!', 'success'); setNewType(''); load(); }
        catch (err) { toast(err.message, 'error'); }
    };

    const addTemplate = async () => {
        try { 
            await api.createMealTemplate(tpl); 
            toast('Template created!', 'success'); 
            setShowForm(false); 
            setTpl({ meal_type: 'breakfast', protein_category: '', carb_category: '', fat_category: '', vegetable_category: '' });
            load(); 
        }
        catch (err) { toast(err.message, 'error'); }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            if (deleteTarget.type === 'mealtype') await api.deleteMealType(deleteTarget.id);
            else await api.deleteMealTemplate(deleteTarget.id);
            toast('Deleted!', 'success');
            setDeleteTarget(null);
            load();
        } catch (err) { toast(err.message, 'error'); }
        finally { setDeleting(false); }
    };

    if (loading) return <div className="page-loading"><div className="spinner"></div></div>;

    return (
        <div>
            <div className="page-header"><div><h1 className="page-title">Meals & Templates</h1><p className="page-subtitle">Manage meal types and instant meal templates</p></div></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                <div className="card">
                    <div className="card-header"><span className="card-title">Meal Types ({types.length})</span></div>
                    <div className="card-body">
                        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                            <input className="form-input" value={newType} onChange={e => setNewType(e.target.value)} placeholder="New type"
                                onKeyDown={e => e.key === 'Enter' && addType()} style={{ flex: 1 }} />
                            <button className="btn btn-primary" onClick={addType}>Add</button>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {types.map(t => (
                                <div key={t.meal_type_id} className="chip">
                                    🍽️ {t.name}
                                    <span className="chip-remove" onClick={() => setDeleteTarget({ id: t.meal_type_id, name: t.name, type: 'mealtype' })}>✕</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="card">
                    <div className="card-header">
                        <span className="card-title">Meal Templates ({templates.length})</span>
                        <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>+ Add</button>
                    </div>
                    <div className="card-body">
                        {showForm && <div style={{ marginBottom: 20, padding: 16, background: 'var(--gray-50)', borderRadius: 'var(--r-md)' }}>
                            <div className="form-group"><label className="form-label">Meal Type</label>
                                <select className="form-select" value={tpl.meal_type} onChange={e => setTpl({ ...tpl, meal_type: e.target.value })}>
                                    {MEAL_ENUM.map(m => <option key={m} value={m}>{m}</option>)}</select></div>
                            <div className="form-row">
                                <div className="form-group"><label className="form-label">Protein</label>
                                    <input className="form-input" value={tpl.protein_category} onChange={e => setTpl({ ...tpl, protein_category: e.target.value })} placeholder="e.g. eggs" /></div>
                                <div className="form-group"><label className="form-label">Carb</label>
                                    <input className="form-input" value={tpl.carb_category} onChange={e => setTpl({ ...tpl, carb_category: e.target.value })} placeholder="e.g. bread" /></div>
                            </div>
                            <div className="form-row">
                                <div className="form-group"><label className="form-label">Fat</label>
                                    <input className="form-input" value={tpl.fat_category} onChange={e => setTpl({ ...tpl, fat_category: e.target.value })} placeholder="e.g. avocado" /></div>
                                <div className="form-group"><label className="form-label">Vegetable</label>
                                    <input className="form-input" value={tpl.vegetable_category} onChange={e => setTpl({ ...tpl, vegetable_category: e.target.value })} placeholder="e.g. spinach" /></div>
                            </div>
                            <button className="btn btn-primary" onClick={addTemplate}>Create Template</button>
                        </div>}
                        {templates.length === 0 ? <div className="empty-state"><div className="empty-state-text">No templates yet</div></div> :
                            templates.map(t => (
                                <div key={t.template_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--gray-100)' }}>
                                    <div>
                                        <span className="badge badge-accent" style={{ marginRight: 8 }}>{t.meal_type}</span>
                                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                                            {[t.protein_category, t.carb_category, t.fat_category, t.vegetable_category].filter(Boolean).join(' + ')}
                                        </span>
                                    </div>
                                    <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget({ id: t.template_id, name: 'this template', type: 'template' })}>🗑️</button>
                                </div>
                            ))
                        }
                    </div>
                </div>
            </div>
            {deleteTarget && (
                <ConfirmDialog
                    title="Delete Item"
                    message={`Are you sure you want to delete "${deleteTarget.name}"?`}
                    onConfirm={confirmDelete}
                    onCancel={() => setDeleteTarget(null)}
                    loading={deleting}
                />
            )}
        </div>
    );
}
