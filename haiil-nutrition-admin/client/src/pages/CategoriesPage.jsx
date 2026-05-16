import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import ConfirmDialog from '../components/ConfirmDialog';

export default function CategoriesPage() {
    const toast = useToast();
    const [cats, setCats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [name, setName] = useState('');
    const [parentId, setParentId] = useState('');
    const [editId, setEditId] = useState(null);
    const [editName, setEditName] = useState('');
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const load = () => { api.getCategories().then(setCats).finally(() => setLoading(false)); };
    useEffect(load, []);

    const handleAdd = async () => {
        if (!name.trim()) return;
        try {
            await api.createCategory({ name, parent_id: parentId || null, level: parentId ? 1 : 0 });
            toast('Category created!', 'success');
            setName(''); setParentId(''); load();
        } catch (err) { toast(err.message, 'error'); }
    };

    const handleUpdate = async (id) => {
        try {
            await api.updateCategory(id, { name: editName });
            toast('Updated!', 'success');
            setEditId(null); load();
        } catch (err) { toast(err.message, 'error'); }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try { await api.deleteCategory(deleteTarget.id); toast('Deleted!', 'success'); setDeleteTarget(null); load(); }
        catch (err) { toast(err.message, 'error'); }
        finally { setDeleting(false); }
    };

    return (
        <div>
            <div className="page-header"><div><h1 className="page-title">Categories</h1><p className="page-subtitle">Organize food groups</p></div></div>
            <div className="card" style={{ marginBottom: 20 }}>
                <div className="card-header"><span className="card-title">Add Category</span></div>
                <div className="card-body">
                    <div className="form-row-3">
                        <div className="form-group"><label className="form-label">Name</label>
                            <input className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Protein" /></div>
                        <div className="form-group"><label className="form-label">Parent (optional)</label>
                            <select className="form-select" value={parentId} onChange={e => setParentId(e.target.value)}>
                                <option value="">None (top level)</option>
                                {cats.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                            </select></div>
                        <div style={{ display: 'flex', alignItems: 'end', paddingBottom: 18 }}><button className="btn btn-primary" onClick={handleAdd}>Add</button></div>
                    </div>
                </div>
            </div>
            <div className="card">
                <div className="card-header"><span className="card-title">All Categories ({cats.length})</span></div>
                <div className="card-body" style={{ padding: 0 }}>
                    {loading ? <div className="page-loading"><div className="spinner"></div></div> :
                        cats.length === 0 ? <div className="empty-state"><div className="empty-state-text">No categories yet</div></div> :
                            <div className="data-table-wrap"><table className="data-table">
                                <thead><tr><th>Name</th><th>Parent</th><th>Foods</th><th>Actions</th></tr></thead>
                                <tbody>{cats.map(c => (
                                    <tr key={c.category_id}>
                                        <td>{editId === c.category_id ?
                                            <input className="form-input" value={editName} onChange={e => setEditName(e.target.value)} style={{ width: 180 }} /> :
                                            <span className="food-name">{c.name}</span>}</td>
                                        <td>{c.parent_name || '—'}</td>
                                        <td><span className="badge badge-accent">{c.food_count}</span></td>
                                        <td><div className="actions-cell">
                                            {editId === c.category_id ? <>
                                                <button className="btn btn-primary btn-sm" onClick={() => handleUpdate(c.category_id)}>Save</button>
                                                <button className="btn btn-secondary btn-sm" onClick={() => setEditId(null)}>Cancel</button>
                                            </> : <>
                                                <button className="btn btn-ghost btn-sm" onClick={() => { setEditId(c.category_id); setEditName(c.name); }}>✏️</button>
                                                <button className="btn btn-danger btn-sm" onClick={() => setDeleteTarget({ id: c.category_id, name: c.name })}>🗑️</button>
                                            </>}
                                        </div></td>
                                    </tr>
                                ))}</tbody>
                            </table></div>
                    }
                </div>
            </div>
            {deleteTarget && (
                <ConfirmDialog
                    title="Delete Category"
                    message={`Are you sure you want to delete "${deleteTarget.name}"?`}
                    onConfirm={confirmDelete}
                    onCancel={() => setDeleteTarget(null)}
                    loading={deleting}
                />
            )}
        </div>
    );
}
