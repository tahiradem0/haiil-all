import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import ExerciseModal from '../components/ExerciseModal';
import ConfirmDialog from '../components/ConfirmDialog';

export default function ExercisesPage() {
    const [exercises, setExercises] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [catFilter, setCatFilter] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editId, setEditId] = useState(null);
    const [deleteId, setDeleteId] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const toast = useToast();

    const load = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search) params.set('search', search);
            if (catFilter) params.set('category', catFilter);
            const [exData, cats] = await Promise.all([
                api.getExercises(params.toString()),
                api.getCategories()
            ]);
            setExercises(exData.exercises || []);
            setCategories(cats || []);
        } catch (err) {
            toast(err.message, 'error');
        }
        setLoading(false);
    };

    useEffect(() => { load(); }, [search, catFilter]);

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await api.deleteExercise(deleteId);
            toast('Exercise deleted!', 'success');
            setDeleteId(null);
            load();
        } catch (err) {
            toast(err.message, 'error');
        }
        setDeleting(false);
    };

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Exercises</h1>
                    <p className="page-subtitle">Manage your exercise database</p>
                </div>
                <button className="btn btn-primary" onClick={() => { setEditId(null); setModalOpen(true); }}>
                    ➕ Add Exercise
                </button>
            </div>

            <div className="exercises-toolbar">
                <input
                    className="form-input"
                    placeholder="🔍  Search exercises..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    style={{ maxWidth: 320 }}
                />
                <select className="form-select" value={catFilter} onChange={e => setCatFilter(e.target.value)} style={{ maxWidth: 200 }}>
                    <option value="">All Categories</option>
                    {categories.map(c => (
                        <option key={c.category_id} value={c.category_id}>{c.icon} {c.name}</option>
                    ))}
                </select>
            </div>

            {loading ? (
                <div className="page-loading"><div className="spinner"></div></div>
            ) : exercises.length === 0 ? (
                <div className="card">
                    <div className="card-body">
                        <div className="empty-state">
                            <div className="empty-state-icon">🏋️</div>
                            <div className="empty-state-text">No exercises found</div>
                            <div className="empty-state-hint">Add your first exercise to get started</div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="card">
                    <div className="card-body" style={{ padding: 0 }}>
                        <div className="data-table-wrap">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Exercise</th>
                                        <th>Category</th>
                                        <th>Tracking</th>
                                        <th>Difficulty</th>
                                        <th>Effectiveness</th>
                                        <th>CNS Tax</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {exercises.map(ex => (
                                        <tr key={ex.exercise_id}>
                                            <td>
                                                <div className="food-name-cell">
                                                    {ex.thumbnail_url ?
                                                        <img className="food-thumb" src={ex.thumbnail_url} alt="" /> :
                                                        <div className="food-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px' }}>🏋️</div>
                                                    }
                                                    <div>
                                                        <span className="food-name">{ex.name}</span>
                                                        {ex.has_equipment === false && <span className="badge badge-success" style={{ marginLeft: 6, fontSize: 10 }}>Bodyweight</span>}
                                                    </div>
                                                </div>
                                            </td>
                                            <td><span className="badge badge-accent">{ex.category_icon} {ex.category_name || '—'}</span></td>
                                            <td><span className="badge badge-info">{ex.tracking_type}</span></td>
                                            <td>
                                                <div className="difficulty-bar">
                                                    <div className="difficulty-fill" style={{ width: `${(ex.difficulty_level || 5) * 10}%` }}></div>
                                                    <span>{ex.difficulty_level}/10</span>
                                                </div>
                                            </td>
                                            <td><span className="badge badge-success">{ex.effectiveness_score}%</span></td>
                                            <td><span className={`badge ${ex.cns_tax_score >= 7 ? 'badge-danger' : ex.cns_tax_score >= 4 ? 'badge-warning' : 'badge-success'}`}>{ex.cns_tax_score}/10</span></td>
                                            <td>
                                                <div className="actions-cell">
                                                    <button className="btn btn-ghost btn-sm" onClick={() => { setEditId(ex.exercise_id); setModalOpen(true); }}>✏️</button>
                                                    <button className="btn btn-ghost btn-sm" onClick={() => setDeleteId(ex.exercise_id)}>🗑️</button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {modalOpen && (
                <ExerciseModal
                    exerciseId={editId}
                    categories={categories}
                    onClose={() => { setModalOpen(false); setEditId(null); }}
                    onSaved={() => { setModalOpen(false); setEditId(null); load(); }}
                />
            )}

            {deleteId && (
                <ConfirmDialog
                    title="Delete Exercise"
                    message="Are you sure you want to delete this exercise? This action cannot be undone."
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteId(null)}
                    loading={deleting}
                />
            )}
        </div>
    );
}
