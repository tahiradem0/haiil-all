import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import FoodModal from '../components/FoodModal';
import ConfirmDialog from '../components/ConfirmDialog';

export default function FoodsPage() {
    const toast = useToast();
    const [foods, setFoods] = useState([]);
    const [totalFoods, setTotalFoods] = useState(0);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [drawer, setDrawer] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const load = useCallback(() => {
        setLoading(true);
        const params = new URLSearchParams();
        if (search) params.append('search', search);
        params.append('limit', '1000');

        api.getFoods(params.toString()).then(r => { 
            setFoods(r.foods); 
            setTotalFoods(r.total); 
            setLoading(false); 
        }).catch(() => setLoading(false));
    }, [search]);

    useEffect(() => { load(); }, [load]);

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await api.deleteFood(deleteTarget.id);
            toast(`Deleted "${deleteTarget.name}"`, 'success');
            setDeleteTarget(null);
            load();
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setDeleting(false);
        }
    };

    const openEdit = async (id) => {
        setDrawer({ loading: true, id }); // Open instantly
        try {
            const food = await api.getFood(id);
            setDrawer(food);
        } catch (err) { 
            toast(err.message, 'error'); 
            setDrawer(null);
        }
    };

    return (
        <div>
            <div className="page-header">
                <div><h1 className="page-title">Foods</h1><p className="page-subtitle">Manage your food database</p></div>
                <button className="btn btn-primary" onClick={() => setDrawer('new')}>+ Quick Add Food</button>
            </div>
            <div className="card">
                <div className="card-header">
                    <span className="card-title">All Foods ({totalFoods})</span>
                    <div className="topbar-search" style={{ width: 260 }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 16, height: 16 }}>
                            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
                        </svg>
                        <input placeholder="Search foods..." value={search} onChange={e => setSearch(e.target.value)}
                            style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '13px', width: '100%', color: 'var(--text-primary)' }} />
                    </div>
                </div>
                <div className="card-body" style={{ padding: 0 }}>
                    {loading ? <div className="page-loading"><div className="spinner"></div></div> :
                        foods.length === 0 ? (
                            <div className="empty-state">
                                <div className="empty-state-icon">🍽️</div>
                                <div className="empty-state-text">{search ? 'No foods match your search' : 'No foods yet'}</div>
                            </div>
                        ) : (
                            <div className="data-table-wrap">
                                <table className="data-table">
                                    <thead><tr><th>Food</th><th>Type</th><th>Culture</th><th>Price / Portion</th><th>Staple Vehicle</th><th>Actions</th></tr></thead>
                                    <tbody>
                                        {foods.map(f => (
                                            <tr key={f.food_id}>
                                                <td><div className="food-name-cell">
                                                    {f.image_url ? <img className="food-thumb" src={f.image_url} alt="" /> :
                                                        <div className="food-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', background: 'var(--gray-100)', borderRadius: 'var(--r-sm)' }}>🍽️</div>}
                                                    <span className="food-name">{f.name}</span>
                                                </div></td>
                                                <td><span className="badge badge-accent">{f.food_type}</span></td>
                                                <td><span className="badge badge-neutral">{f.food_culture}</span></td>
                                                <td>
                                                    <span style={{ fontWeight: 600, color: 'var(--success)' }}>
                                                        {f.price_per_portion_etb ? `${f.price_per_portion_etb} ETB` : (f.price_per_kg_etb ? `~${Math.round(f.price_per_kg_etb * 0.15)} ETB` : '—')}
                                                    </span>
                                                </td>
                                                <td>
                                                    {(() => {
                                                        const n = (f.name || '').toLowerCase();
                                                        if ((n === 'injera' || n.includes('plain injera') || n.includes('teff injera')) && !n.includes('firfir') && !n.includes('fitfit')) {
                                                            return <span className="badge badge-success">🫓 Staple (Injera)</span>;
                                                        }
                                                        if (n.includes('dabo') || (n.includes('bread') && !n.includes('pudding'))) {
                                                            return <span className="badge badge-accent">🥖 Staple (Bread)</span>;
                                                        }
                                                        // Both Injera and Bread pairings (versatile dishes)
                                                        if (['ful', 'enkulal', 'firfir', 'fitfit', 'shiro', 'misir', 'kik', 'bakela', 'tibs'].some(kw => n.includes(kw))) {
                                                            return <span className="badge badge-purple" style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}>🫓 Injera or 🥖 Bread</span>;
                                                        }
                                                        // Pure Injera stews & dishes
                                                        if (['wot', 'wat', 'gomen', 'siga', 'doro', 'asa', 'kitfo', 'dulet'].some(kw => n.includes(kw))) {
                                                            return <span className="badge badge-purple">🫓 with Injera</span>;
                                                        }
                                                        return <span style={{ color: 'var(--gray-400)', fontSize: '12px' }}>Standalone</span>;
                                                    })()}
                                                </td>
                                                <td><div className="actions-cell">
                                                    <button className="btn btn-ghost btn-sm" onClick={() => openEdit(f.food_id)} disabled={editingId === f.food_id}>
                                                        {editingId === f.food_id ? '⏳ Loading...' : '✏️ Edit'}
                                                    </button>
                                                    <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget({ id: f.food_id, name: f.name })}>🗑️</button>
                                                </div></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )
                    }
                </div>
            </div>
            {drawer && !drawer.loading && drawer !== 'loading' && <FoodModal food={drawer === 'new' ? null : drawer} onClose={() => setDrawer(null)} onSaved={() => { setDrawer(null); load(); }} />}
            {(drawer === 'loading' || drawer?.loading) && <div className="modal-overlay" style={{display:'flex', alignItems:'center', justifyContent:'center'}}><div className="spinner"></div></div>}
            {deleteTarget && (
                <ConfirmDialog
                    title="Delete Food"
                    message={`Are you sure you want to delete "${deleteTarget.name}"? This action cannot be undone and will remove all associated nutrition data.`}
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteTarget(null)}
                    loading={deleting}
                />
            )}
        </div>
    );
}
