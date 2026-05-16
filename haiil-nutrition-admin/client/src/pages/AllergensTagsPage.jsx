import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import ConfirmDialog from '../components/ConfirmDialog';

export default function AllergensTagsPage() {
    const toast = useToast();
    const [allergens, setAllergens] = useState([]);
    const [tags, setTags] = useState([]);
    const [newAllergen, setNewAllergen] = useState('');
    const [newTag, setNewTag] = useState('');
    const [loading, setLoading] = useState(true);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const load = () => {
        Promise.all([api.getAllergens(), api.getTags()])
            .then(([a, t]) => { setAllergens(a); setTags(t); })
            .finally(() => setLoading(false));
    };
    useEffect(load, []);

    const addAllergen = async () => {
        if (!newAllergen.trim()) return;
        try { await api.createAllergen({ name: newAllergen }); toast('Allergen added!', 'success'); setNewAllergen(''); load(); }
        catch (err) { toast(err.message, 'error'); }
    };

    const addTag = async () => {
        if (!newTag.trim()) return;
        try { await api.createTag({ name: newTag }); toast('Tag added!', 'success'); setNewTag(''); load(); }
        catch (err) { toast(err.message, 'error'); }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            if (deleteTarget.type === 'allergen') await api.deleteAllergen(deleteTarget.id);
            else await api.deleteTag(deleteTarget.id);
            toast('Deleted!', 'success');
            setDeleteTarget(null);
            load();
        } catch (err) { toast(err.message, 'error'); }
        finally { setDeleting(false); }
    };

    if (loading) return <div className="page-loading"><div className="spinner"></div></div>;

    return (
        <div>
            <div className="page-header"><div><h1 className="page-title">Allergens & Tags</h1><p className="page-subtitle">Manage food safety labels and dietary tags</p></div></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                <div className="card">
                    <div className="card-header"><span className="card-title">Allergens ({allergens.length})</span></div>
                    <div className="card-body">
                        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                            <input className="form-input" value={newAllergen} onChange={e => setNewAllergen(e.target.value)} placeholder="New allergen name"
                                onKeyDown={e => e.key === 'Enter' && addAllergen()} style={{ flex: 1 }} />
                            <button className="btn btn-primary" onClick={addAllergen}>Add</button>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {allergens.map(a => (
                                <div key={a.allergen_id} className="chip">
                                    ⚠️ {a.name} <span className="badge badge-neutral" style={{ marginLeft: 4, fontSize: 10 }}>{a.food_count}</span>
                                    <span className="chip-remove" onClick={() => setDeleteTarget({ id: a.allergen_id, name: a.name, type: 'allergen' })}>✕</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="card">
                    <div className="card-header"><span className="card-title">Tags ({tags.length})</span></div>
                    <div className="card-body">
                        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                            <input className="form-input" value={newTag} onChange={e => setNewTag(e.target.value)} placeholder="New tag name"
                                onKeyDown={e => e.key === 'Enter' && addTag()} style={{ flex: 1 }} />
                            <button className="btn btn-primary" onClick={addTag}>Add</button>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {tags.map(t => (
                                <div key={t.tag_id} className="chip">
                                    🏷️ {t.name} <span className="badge badge-neutral" style={{ marginLeft: 4, fontSize: 10 }}>{t.food_count}</span>
                                    <span className="chip-remove" onClick={() => setDeleteTarget({ id: t.tag_id, name: t.name, type: 'tag' })}>✕</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
            {deleteTarget && (
                <ConfirmDialog
                    title={`Delete ${deleteTarget.type === 'allergen' ? 'Allergen' : 'Tag'}`}
                    message={`Are you sure you want to delete "${deleteTarget.name}"?`}
                    onConfirm={confirmDelete}
                    onCancel={() => setDeleteTarget(null)}
                    loading={deleting}
                />
            )}
        </div>
    );
}
