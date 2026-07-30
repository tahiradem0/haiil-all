import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';
import RecipeModal from '../components/RecipeModal';

export default function RecipesPage() {
    const [recipes, setRecipes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingRecipe, setEditingRecipe] = useState(null);
    const toast = useToast();

    const fetchRecipes = async () => {
        try {
            setLoading(true);
            const data = await api.getRecipes();
            setRecipes(data);
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRecipes();
    }, []);

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this recipe?')) return;
        try {
            await api.deleteRecipe(id);
            toast('Recipe deleted successfully', 'success');
            fetchRecipes();
        } catch (err) {
            toast(err.message, 'error');
        }
    };

    const handleEdit = (recipe) => {
        setEditingRecipe(recipe);
        setModalOpen(true);
    };

    const handleCreate = () => {
        setEditingRecipe(null);
        setModalOpen(true);
    };

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Recipes Builder</h1>
                    <p className="page-subtitle">Combine raw ingredients to create complete meals and calculate nutrition.</p>
                </div>
                <button className="btn btn-primary" onClick={handleCreate}>
                    <span className="icon">➕</span> Create Recipe
                </button>
            </div>

            {loading ? (
                <div className="page-loading"><div className="spinner"></div></div>
            ) : recipes.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">👨‍🍳</div>
                    <div className="empty-state-text">No recipes found</div>
                    <div className="empty-state-hint">Create your first recipe to get started.</div>
                    <button className="btn btn-primary mt-4" onClick={handleCreate}>Create Recipe</button>
                </div>
            ) : (
                <div className="grid">
                    {recipes.map(r => (
                        <div key={r.recipe_id} className="card">
                            {r.image_url && (
                                <div style={{ height: '140px', overflow: 'hidden' }}>
                                    <img src={r.image_url} alt={r.food_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                </div>
                            )}
                            <div className="card-body">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                                    <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>{r.food_name}</h3>
                                    <span className={`badge ${r.difficulty === 'hard' ? 'badge-danger' : r.difficulty === 'medium' ? 'badge-warning' : 'badge-success'}`}>
                                        {r.difficulty}
                                    </span>
                                </div>
                                <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                    {r.description || 'No description provided.'}
                                </p>
                                
                                <div style={{ display: 'flex', gap: '16px', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
                                    <div><span role="img" aria-label="servings">🍽️</span> {r.servings} Servings</div>
                                    <div><span role="img" aria-label="time">⏱️</span> {r.prep_time_min + r.cook_time_min} mins</div>
                                </div>

                                <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
                                    <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => handleEdit(r)}>Edit</button>
                                    <button className="btn btn-outline" style={{ color: 'var(--danger)', borderColor: 'var(--danger-bg)' }} onClick={() => handleDelete(r.recipe_id)}>Delete</button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {modalOpen && (
                <RecipeModal 
                    recipeId={editingRecipe?.recipe_id} 
                    onClose={() => setModalOpen(false)} 
                    onSave={fetchRecipes} 
                />
            )}
        </div>
    );
}
