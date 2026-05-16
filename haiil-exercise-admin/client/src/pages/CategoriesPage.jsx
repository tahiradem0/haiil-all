import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import ConfirmDialog from '../components/ConfirmDialog';

export default function CategoriesPage() {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [form, setForm] = useState({ name: '', icon: '💪', description: '', sort_order: 0 });
    const [editId, setEditId] = useState(null);
    const [deleteId, setDeleteId] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [saving, setSaving] = useState(false);
    const toast = useToast();

    const load = async () => {
        setLoading(true);
        try { setCategories(await api.getCategories()); }
        catch (err) { toast(err.message, 'error'); }
        setLoading(false);
    };

    useEffect(() => { load(); }, []);

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.name) return toast('Name is required', 'error');
        setSaving(true);
        try {
            if (editId) {
                await api.updateCategory(editId, form);
                toast('Category updated!', 'success');
            } else {
                await api.createCategory(form);
                toast('Category created!', 'success');
            }
            setForm({ name: '', icon: '💪', description: '', sort_order: 0 });
            setEditId(null);
            load();
        } catch (err) {
            toast(err.message, 'error');
        }
        setSaving(false);
    };

    const handleEdit = (cat) => {
        setEditId(cat.category_id);
        setForm({ name: cat.name, icon: cat.icon, description: cat.description || '', sort_order: cat.sort_order || 0 });
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await api.deleteCategory(deleteId);
            toast('Category deleted!', 'success');
            setDeleteId(null);
            load();
        } catch (err) { toast(err.message, 'error'); }
        setDeleting(false);
    };

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Categories</h1>
                    <p className="page-subtitle">Manage exercise muscle group categories</p>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
                <div className="card">
                    <div className="card-header">
                        <span className="card-title">{editId ? '✏️ Edit Category' : '➕ Add Category'}</span>
                    </div>
                    <div className="card-body">
                        <form onSubmit={handleSave}>
                            <div className="form-group">
                                <label className="form-label">Name</label>
                                <input className="form-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Chest" />
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">Icon</label>
                                    <input className="form-input" value={form.icon} onChange={e => setForm({ ...form, icon: e.target.value })} placeholder="💪" />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Sort Order</label>
                                    <input className="form-input" type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: parseInt(e.target.value) || 0 })} />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Description</label>
                                <textarea className="form-textarea" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Optional description" />
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button className="btn btn-primary" type="submit" disabled={saving}>
                                    {saving ? 'Saving...' : editId ? 'Update' : 'Add Category'}
                                </button>
                                {editId && (
                                    <button className="btn btn-ghost" type="button" onClick={() => { setEditId(null); setForm({ name: '', icon: '💪', description: '', sort_order: 0 }); }}>Cancel</button>
                                )}
                            </div>
                        </form>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header"><span className="card-title">All Categories</span></div>
                    <div className="card-body" style={{ padding: 0 }}>
                        {loading ? (
                            <div className="page-loading"><div className="spinner"></div></div>
                        ) : categories.length === 0 ? (
                            <div className="empty-state">
                                <div className="empty-state-icon">💪</div>
                                <div className="empty-state-text">No categories yet</div>
                            </div>
                        ) : (
                            <table className="data-table">
                                <thead><tr><th>Icon</th><th>Name</th><th>Description</th><th>Order</th><th>Actions</th></tr></thead>
                                <tbody>
                                    {categories.map(c => (
                                        <tr key={c.category_id}>
                                            <td style={{ fontSize: '20px' }}>{c.icon}</td>
                                            <td style={{ fontWeight: 600 }}>{c.name}</td>
                                            <td style={{ color: 'var(--text-tertiary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.description || '—'}</td>
                                            <td><span className="badge badge-neutral">{c.sort_order}</span></td>
                                            <td>
                                                <div className="actions-cell">
                                                    <button className="btn btn-ghost btn-sm" onClick={() => handleEdit(c)}>✏️</button>
                                                    <button className="btn btn-ghost btn-sm" onClick={() => setDeleteId(c.category_id)}>🗑️</button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>

            {deleteId && (
                <ConfirmDialog
                    title="Delete Category"
                    message="Are you sure? Exercises in this category will become uncategorized."
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteId(null)}
                    loading={deleting}
                />
            )}
        </div>
    );
}
