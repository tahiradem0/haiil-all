import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import ConfirmDialog from '../components/ConfirmDialog';

function MacroBar({ label, value, unit, color, max }) {
    const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
    return (
        <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
                <span style={{ fontSize: '13px', fontWeight: 700, color }}>{parseFloat(value).toFixed(1)}{unit}</span>
            </div>
            <div style={{ height: 6, background: 'var(--gray-100)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 3, transition: 'width 0.4s ease' }} />
            </div>
        </div>
    );
}

function ComboCard({ combo, onEdit, onDelete }) {
    const items = combo.items || [];
    return (
        <div className="card" style={{ marginBottom: 20, overflow: 'hidden' }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--gray-100)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                        <h3 style={{ fontSize: '17px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>{combo.name}</h3>
                        {combo.description && <p style={{ fontSize: '13px', color: 'var(--text-tertiary)', margin: '4px 0 0' }}>{combo.description}</p>}
                    </div>
                    <div className="actions-cell" style={{ gap: 4 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => onEdit(combo)}>✏️</button>
                        <button className="btn btn-danger btn-sm" onClick={() => onDelete(combo.combo_id, combo.name)}>🗑️</button>
                    </div>
                </div>
            </div>

            {/* Macro totals bar */}
            <div style={{ padding: '16px 24px', background: 'var(--gray-50)', display: 'flex', gap: 20 }}>
                <MacroBar label="Calories" value={combo.total_calories || 0} unit="kcal" color="#F59E0B" max={800} />
                <MacroBar label="Protein" value={combo.total_protein || 0} unit="g" color="#10B981" max={80} />
                <MacroBar label="Carbs" value={combo.total_carbs || 0} unit="g" color="#6366F1" max={120} />
                <MacroBar label="Fat" value={combo.total_fat || 0} unit="g" color="#EF4444" max={60} />
                <MacroBar label="Fiber" value={combo.total_fiber || 0} unit="g" color="#8B5CF6" max={30} />
            </div>

            {/* Individual food items */}
            <div style={{ padding: '16px 24px' }}>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-light)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>
                    Included Foods ({items.length})
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 10 }}>
                    {items.map(item => (
                        <div key={item.food_id} style={{
                            display: 'flex', alignItems: 'center', gap: 12,
                            padding: '10px 14px', borderRadius: 'var(--r-sm)',
                            border: '1px solid var(--gray-100)', background: 'var(--bg)'
                        }}>
                            {item.image_url
                                ? <img src={item.image_url} alt="" style={{ width: 36, height: 36, borderRadius: 6, objectFit: 'cover' }} />
                                : <div style={{ width: 36, height: 36, borderRadius: 6, background: 'var(--gray-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>🍽️</div>
                            }
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontWeight: 600, fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</div>
                                <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                                    {parseFloat(item.calories_kcal || 0).toFixed(0)} kcal · {parseFloat(item.protein_g || 0).toFixed(1)}g P · {parseFloat(item.carbs_g || 0).toFixed(1)}g C · {parseFloat(item.fat_g || 0).toFixed(1)}g F
                                </div>
                            </div>
                            <span className="badge badge-neutral" style={{ fontSize: '10px', textTransform: 'capitalize' }}>{item.food_type}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default function CombosPage() {
    const toast = useToast();
    const [combos, setCombos] = useState([]);
    const [foods, setFoods] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modal, setModal] = useState(false);
    const [isEdit, setIsEdit] = useState(false);
    const [d, setD] = useState({ combo_id: null, name: '', description: '', food_ids: [] });
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [search, setSearch] = useState('');
    const [aiPrompt, setAiPrompt] = useState('');
    const [generating, setGenerating] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const [cRes, fRes] = await Promise.all([api.getCombos(), api.getFoods()]);
            setCombos(cRes);
            setFoods(fRes.foods || []);
        } catch (err) { toast(err.message, 'error'); }
        finally { setLoading(false); }
    };

    useEffect(() => { load(); }, []);

    const openNew = () => {
        setD({ combo_id: null, name: '', description: '', food_ids: [] });
        setSearch('');
        setIsEdit(false);
        setModal(true);
    };

    const openEdit = (combo) => {
        setD({
            combo_id: combo.combo_id,
            name: combo.name,
            description: combo.description || '',
            food_ids: combo.items ? combo.items.map(i => i.food_id) : []
        });
        setSearch('');
        setIsEdit(true);
        setModal(true);
    };

    const handleSave = async () => {
        if (!d.name.trim()) return toast('Name is required', 'error');
        if (d.food_ids.length < 2) return toast('Select at least 2 foods for a combo', 'error');
        try {
            const payload = { name: d.name, description: d.description, food_ids: d.food_ids };
            if (isEdit) { await api.updateCombo(d.combo_id, payload); toast('Combo updated!', 'success'); }
            else { await api.createCombo(payload); toast('Combo created!', 'success'); }
            setModal(false);
            load();
        } catch (err) { toast(err.message, 'error'); }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try { await api.deleteCombo(deleteTarget.id); toast('Combo deleted', 'success'); setDeleteTarget(null); load(); }
        catch (err) { toast(err.message, 'error'); }
        finally { setDeleting(false); }
    };

    const toggleFood = (id) => {
        setD(prev => ({
            ...prev,
            food_ids: prev.food_ids.includes(id) ? prev.food_ids.filter(fid => fid !== id) : [...prev.food_ids, id]
        }));
    };

    const handleGenerate = async () => {
        if (!aiPrompt.trim()) return toast('Enter a prompt first', 'error');
        setGenerating(true);
        try {
            const res = await api.suggestCombo(aiPrompt);
            // res = { combo_name, description, food_ids }
            setD({
                combo_id: null,
                name: res.combo_name || '',
                description: res.description || '',
                food_ids: res.food_ids || []
            });
            setIsEdit(false);
            setModal(true);
            setAiPrompt('');
            toast('AI generated a combo!', 'success');
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setGenerating(false);
        }
    };

    const filteredFoods = foods.filter(f => f.name.toLowerCase().includes(search.toLowerCase()));

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Meal Combos</h1>
                    <p className="page-subtitle">Scientific food pairings with aggregated nutritional data</p>
                </div>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <div style={{ display: 'flex', background: 'var(--gray-50)', padding: 4, borderRadius: 24, border: '1px solid var(--gray-200)' }}>
                        <input className="form-input" placeholder="Ask AI (e.g. Vegan breakfast)..." value={aiPrompt} onChange={e => setAiPrompt(e.target.value)} 
                            style={{ border: 'none', background: 'transparent', height: 28, fontSize: 13, width: 220 }} onKeyDown={e => e.key === 'Enter' && handleGenerate()} />
                        <button className="btn btn-secondary btn-sm" onClick={handleGenerate} disabled={generating} style={{ borderRadius: 20 }}>
                            {generating ? '...' : '✨ Generate'}
                        </button>
                    </div>
                    <button className="btn btn-primary" onClick={openNew}>+ New Combo</button>
                </div>
            </div>

            {loading ? <div className="page-loading"><div className="spinner"></div></div> :
                combos.length === 0 ? (
                    <div className="card">
                        <div className="card-body">
                            <div className="empty-state">
                                <div className="empty-state-icon">🍱</div>
                                <div className="empty-state-text">No combos defined yet</div>
                                <div className="empty-state-hint">Create your first food pairing to see aggregated nutritional analysis</div>
                            </div>
                        </div>
                    </div>
                ) : combos.map(c => <ComboCard key={c.combo_id} combo={c} onEdit={openEdit} onDelete={(id, name) => setDeleteTarget({ id, name })} />)
            }

            {modal && (
                <div className="modal-overlay">
                    <div className="modal">
                        <div className="modal-header">
                            <span className="modal-title" style={{
                                background: 'var(--gradient-primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
                            }}>{isEdit ? 'Edit Combo' : 'New Meal Combo'}</span>
                            <span className="modal-close" onClick={() => setModal(false)}>✕</span>
                        </div>
                        <div className="modal-body">
                            <div className="form-group">
                                <label className="form-label">Combo Name *</label>
                                <input className="form-input" value={d.name} onChange={e => setD({ ...d, name: e.target.value })} placeholder="e.g. Injera & Shiro Wat" />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Description</label>
                                <textarea className="form-textarea" value={d.description} onChange={e => setD({ ...d, description: e.target.value })} placeholder="Describe the combination purpose..." style={{ minHeight: 60 }} />
                            </div>

                            <hr style={{ border: 0, borderTop: '1px solid var(--gray-200)', margin: '20px 0' }} />

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                <label className="form-label" style={{ margin: 0 }}>Select Foods ({d.food_ids.length} selected, min 2)</label>
                                <input className="form-input" placeholder="Filter..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: 180, padding: '6px 12px' }} />
                            </div>
                            <div style={{
                                maxHeight: 300, overflowY: 'auto', border: '1px solid var(--gray-200)',
                                borderRadius: 'var(--r-sm)', background: 'var(--bg)', padding: 8
                            }}>
                                {filteredFoods.map(f => {
                                    const sel = d.food_ids.includes(f.food_id);
                                    return (
                                        <div key={f.food_id} onClick={() => toggleFood(f.food_id)} style={{
                                            padding: 10, display: 'flex', alignItems: 'center', gap: 12,
                                            cursor: 'pointer', borderRadius: 4,
                                            background: sel ? 'var(--accent-bg)' : 'transparent',
                                            border: sel ? '1px solid var(--accent-light)' : '1px solid transparent',
                                            marginBottom: 4
                                        }}>
                                            <input type="checkbox" checked={sel} readOnly style={{ accentColor: 'var(--accent)', width: 16, height: 16 }} />
                                            <div style={{ flex: 1, fontWeight: sel ? 600 : 400, color: sel ? 'var(--accent)' : 'var(--text-primary)' }}>{f.name}</div>
                                            <span className="badge badge-neutral" style={{ fontSize: 10 }}>{f.food_type}</span>
                                        </div>
                                    );
                                })}
                                {filteredFoods.length === 0 && <div className="form-hint" style={{ textAlign: 'center', padding: 20 }}>No foods found</div>}
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-ghost" onClick={() => setModal(false)}>Cancel</button>
                            <button className="btn btn-primary" onClick={handleSave}>{isEdit ? 'Update Combo' : 'Save Combo'}</button>
                        </div>
                    </div>
                </div>
            )}
            {deleteTarget && (
                <ConfirmDialog
                    title="Delete Combo"
                    message={`Are you sure you want to delete "${deleteTarget.name}"?`}
                    onConfirm={confirmDelete}
                    onCancel={() => setDeleteTarget(null)}
                    loading={deleting}
                />
            )}
        </div>
    );
}
