import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';

export default function RecipeModal({ recipeId, onClose, onSave }) {
    const [tab, setTab] = useState('info');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const toast = useToast();

    // Data
    const [formData, setFormData] = useState({
        name: '', description: '', category_id: '',
        servings: 1, prep_time_min: 0, cook_time_min: 0, difficulty: 'easy', image_url: ''
    });
    const [ingredients, setIngredients] = useState([]);
    const [steps, setSteps] = useState([]);
    const [nutrition, setNutrition] = useState(null);

    // Lookups
    const [categories, setCategories] = useState([]);
    const [allFoods, setAllFoods] = useState([]); // For ingredient selection

    useEffect(() => {
        Promise.all([
            api.getCategories(),
            api.getFoods('limit=1000') // Get all foods for the dropdown
        ]).then(([cats, fds]) => {
            setCategories(cats);
            setAllFoods(fds.foods || []);
        });

        if (recipeId) {
            setLoading(true);
            api.getRecipe(recipeId).then(data => {
                setFormData({
                    name: data.food_name || '',
                    description: data.description || '',
                    category_id: data.category_id || '',
                    servings: data.servings || 1,
                    prep_time_min: data.prep_time_min || 0,
                    cook_time_min: data.cook_time_min || 0,
                    difficulty: data.difficulty || 'easy',
                    image_url: data.image_url || ''
                });
                setIngredients(data.ingredients || []);
                setSteps(data.steps || []);
                setNutrition(data.nutrition_summary || null);
                setLoading(false);
            }).catch(err => {
                toast(err.message, 'error');
                setLoading(false);
            });
        }
    }, [recipeId]);

    const handleSaveInfo = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (recipeId) {
                await api.updateRecipe(recipeId, formData);
                toast('Recipe info updated', 'success');
            } else {
                const res = await api.createRecipe(formData);
                toast('Recipe created', 'success');
                onSave();
                onClose(); // Close on create for now
            }
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveIngredients = async () => {
        if (!recipeId) return;
        setSaving(true);
        try {
            await api.updateRecipeIngredients(recipeId, ingredients);
            toast('Ingredients saved', 'success');
            // Auto-calculate nutrition
            const nutRes = await api.calculateRecipeNutrition(recipeId);
            setNutrition(nutRes.per_serving);
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveSteps = async () => {
        if (!recipeId) return;
        setSaving(true);
        try {
            await api.updateRecipeSteps(recipeId, steps);
            toast('Steps saved', 'success');
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setSaving(false);
        }
    };

    const addIngredient = () => {
        setIngredients([...ingredients, { food_id: '', quantity: 1, unit: 'g', grams_equivalent: 100, role: 'base' }]);
    };
    const updateIngredient = (index, field, value) => {
        const newIng = [...ingredients];
        newIng[index][field] = value;
        setIngredients(newIng);
    };
    const removeIngredient = (index) => {
        setIngredients(ingredients.filter((_, i) => i !== index));
    };

    const addStep = () => {
        setSteps([...steps, { instruction: '', duration_minutes: 0 }]);
    };
    const updateStep = (index, field, value) => {
        const newSteps = [...steps];
        newSteps[index][field] = value;
        setSteps(newSteps);
    };
    const removeStep = (index) => {
        setSteps(steps.filter((_, i) => i !== index));
    };

    return (
        <div className="modal-overlay">
            <div className="modal" style={{ maxWidth: '800px' }}>
                <div className="modal-header">
                    <h2>{recipeId ? 'Edit Recipe' : 'Create Recipe'}</h2>
                    <button className="btn-close" onClick={onClose}>&times;</button>
                </div>
                
                {loading ? (
                    <div className="modal-body" style={{ minHeight: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <div className="spinner"></div>
                    </div>
                ) : (
                    <>
                        <div className="modal-tabs">
                            <button className={`tab ${tab === 'info' ? 'active' : ''}`} onClick={() => setTab('info')}>Information</button>
                            {recipeId && <button className={`tab ${tab === 'ingredients' ? 'active' : ''}`} onClick={() => setTab('ingredients')}>Ingredients</button>}
                            {recipeId && <button className={`tab ${tab === 'steps' ? 'active' : ''}`} onClick={() => setTab('steps')}>Steps</button>}
                            {recipeId && <button className={`tab ${tab === 'nutrition' ? 'active' : ''}`} onClick={() => setTab('nutrition')}>Nutrition</button>}
                        </div>

                        <div className="modal-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
                            {/* INFO TAB */}
                            {tab === 'info' && (
                                <form id="recipe-info-form" onSubmit={handleSaveInfo}>
                                    <div className="form-group">
                                        <label>Recipe Name</label>
                                        <input type="text" className="input" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} required />
                                    </div>
                                    <div className="form-group">
                                        <label>Description</label>
                                        <textarea className="input" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} rows={3}></textarea>
                                    </div>
                                    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                                        <div className="form-group">
                                            <label>Category</label>
                                            <select className="input" value={formData.category_id} onChange={e => setFormData({ ...formData, category_id: e.target.value })}>
                                                <option value="">None</option>
                                                {categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                                            </select>
                                        </div>
                                        <div className="form-group">
                                            <label>Difficulty</label>
                                            <select className="input" value={formData.difficulty} onChange={e => setFormData({ ...formData, difficulty: e.target.value })}>
                                                <option value="easy">Easy</option>
                                                <option value="medium">Medium</option>
                                                <option value="hard">Hard</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                                        <div className="form-group">
                                            <label>Servings</label>
                                            <input type="number" className="input" min="1" value={formData.servings} onChange={e => setFormData({ ...formData, servings: parseInt(e.target.value) })} />
                                        </div>
                                        <div className="form-group">
                                            <label>Prep Time (min)</label>
                                            <input type="number" className="input" min="0" value={formData.prep_time_min} onChange={e => setFormData({ ...formData, prep_time_min: parseInt(e.target.value) })} />
                                        </div>
                                        <div className="form-group">
                                            <label>Cook Time (min)</label>
                                            <input type="number" className="input" min="0" value={formData.cook_time_min} onChange={e => setFormData({ ...formData, cook_time_min: parseInt(e.target.value) })} />
                                        </div>
                                    </div>
                                </form>
                            )}

                            {/* INGREDIENTS TAB */}
                            {tab === 'ingredients' && (
                                <div>
                                    <p style={{ marginBottom: '16px', color: 'var(--text-secondary)' }}>Add raw foods. The system will use the "Grams Eq." to auto-calculate nutrition.</p>
                                    {ingredients.map((ing, i) => (
                                        <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr auto', gap: '8px', marginBottom: '8px', alignItems: 'end' }}>
                                            <div className="form-group" style={{ marginBottom: 0 }}>
                                                <label>Ingredient</label>
                                                <select className="input" value={ing.food_id} onChange={e => updateIngredient(i, 'food_id', e.target.value)}>
                                                    <option value="">Select...</option>
                                                    {allFoods.map(f => <option key={f.food_id} value={f.food_id}>{f.name}</option>)}
                                                </select>
                                            </div>
                                            <div className="form-group" style={{ marginBottom: 0 }}>
                                                <label>Qty</label>
                                                <input type="number" className="input" value={ing.quantity} onChange={e => updateIngredient(i, 'quantity', parseFloat(e.target.value))} />
                                            </div>
                                            <div className="form-group" style={{ marginBottom: 0 }}>
                                                <label>Unit</label>
                                                <input type="text" className="input" value={ing.unit} onChange={e => updateIngredient(i, 'unit', e.target.value)} placeholder="cup, tbsp" />
                                            </div>
                                            <div className="form-group" style={{ marginBottom: 0 }}>
                                                <label>Grams Eq.</label>
                                                <input type="number" className="input" value={ing.grams_equivalent} onChange={e => updateIngredient(i, 'grams_equivalent', parseFloat(e.target.value))} />
                                            </div>
                                            <div className="form-group" style={{ marginBottom: 0 }}>
                                                <label>Role</label>
                                                <select className="input" value={ing.role} onChange={e => updateIngredient(i, 'role', e.target.value)}>
                                                    <option value="base">Base</option>
                                                    <option value="protein">Protein</option>
                                                    <option value="vegetable">Vegetable</option>
                                                    <option value="sauce">Sauce/Oil</option>
                                                </select>
                                            </div>
                                            <button className="btn btn-outline" style={{ padding: '8px', color: 'var(--danger)', borderColor: 'var(--danger-bg)' }} onClick={() => removeIngredient(i)}>🗑️</button>
                                        </div>
                                    ))}
                                    <button className="btn btn-outline mt-2" onClick={addIngredient}>+ Add Ingredient</button>

                                    {/* LIVE RECIPE COST AGGREGATOR */}
                                    {(() => {
                                        const totalRecipeCostETB = ingredients.reduce((sum, ing) => {
                                            const foodObj = allFoods.find(f => f.food_id === ing.food_id);
                                            const priceKg = foodObj?.price_per_kg_etb || (foodObj?.price_per_portion_etb ? foodObj.price_per_portion_etb * 10 : 0);
                                            return sum + (((ing.grams_equivalent || 0) / 1000) * priceKg);
                                        }, 0);
                                        const servingsCount = formData.servings || 1;
                                        const costPerServingETB = Math.round((totalRecipeCostETB / servingsCount) * 100) / 100;

                                        return ingredients.length > 0 ? (
                                            <div style={{ marginTop: '20px', padding: '16px', borderRadius: '8px', background: 'var(--gray-50)', border: '1px solid var(--gray-200)' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                    <div>
                                                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-secondary)' }}>TOTAL DISH COST (ETB)</div>
                                                        <div style={{ fontSize: '20px', fontWeight: 'bold', marginTop: '2px' }}>
                                                            {totalRecipeCostETB.toFixed(1)} ETB
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-secondary)' }}>COST PER SERVING ({servingsCount} serv.)</div>
                                                        <div style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--primary)', marginTop: '2px' }}>
                                                            {costPerServingETB.toFixed(1)} ETB
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <span className={`badge ${costPerServingETB <= 50 ? 'badge-success' : (costPerServingETB <= 150 ? 'badge-warning' : 'badge-danger')}`} style={{ fontSize: '12px', padding: '6px 12px' }}>
                                                            {costPerServingETB <= 50 ? '🟢 Budget-Friendly' : (costPerServingETB <= 150 ? '🟡 Moderate' : '🔴 Premium')}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : null;
                                    })()}
                                </div>
                            )}

                            {/* STEPS TAB */}
                            {tab === 'steps' && (
                                <div>
                                    {steps.map((step, i) => (
                                        <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px', alignItems: 'flex-start' }}>
                                            <div style={{ padding: '8px', fontWeight: 'bold' }}>{i + 1}.</div>
                                            <textarea className="input" value={step.instruction} onChange={e => updateStep(i, 'instruction', e.target.value)} placeholder="Instruction" style={{ flex: 1, minHeight: '60px' }}></textarea>
                                            <input type="number" className="input" value={step.duration_minutes} onChange={e => updateStep(i, 'duration_minutes', parseInt(e.target.value))} placeholder="Mins" style={{ width: '80px' }} />
                                            <button className="btn btn-outline" style={{ padding: '8px', color: 'var(--danger)', borderColor: 'var(--danger-bg)' }} onClick={() => removeStep(i)}>🗑️</button>
                                        </div>
                                    ))}
                                    <button className="btn btn-outline mt-2" onClick={addStep}>+ Add Step</button>
                                </div>
                            )}

                            {/* NUTRITION TAB */}
                            {tab === 'nutrition' && (
                                <div>
                                    {nutrition ? (
                                        <div>
                                            <h3 style={{ marginBottom: '16px' }}>Calculated Nutrition (Per Serving)</h3>
                                            <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                                                <div className="stat-card" style={{ padding: '16px' }}>
                                                    <div className="stat-value">{nutrition.calories_kcal}</div>
                                                    <div className="stat-label">Calories (kcal)</div>
                                                </div>
                                                <div className="stat-card" style={{ padding: '16px' }}>
                                                    <div className="stat-value">{nutrition.protein_g}g</div>
                                                    <div className="stat-label">Protein</div>
                                                </div>
                                                <div className="stat-card" style={{ padding: '16px' }}>
                                                    <div className="stat-value">{nutrition.carbs_g}g</div>
                                                    <div className="stat-label">Carbs</div>
                                                </div>
                                                <div className="stat-card" style={{ padding: '16px' }}>
                                                    <div className="stat-value">{nutrition.fat_g}g</div>
                                                    <div className="stat-label">Fat</div>
                                                </div>
                                                <div className="stat-card" style={{ padding: '16px' }}>
                                                    <div className="stat-value">{nutrition.fiber_g}g</div>
                                                    <div className="stat-label">Fiber</div>
                                                </div>
                                                <div className="stat-card" style={{ padding: '16px' }}>
                                                    <div className="stat-value">{nutrition.sugar_g}g</div>
                                                    <div className="stat-label">Sugar</div>
                                                </div>
                                            </div>
                                            <p style={{ marginTop: '16px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                                                Nutrition is calculated automatically based on the raw ingredients and their gram equivalents.
                                            </p>

                                            {/* DISH ECONOMIC PROFILE */}
                                            {(() => {
                                                const totalRecipeCostETB = ingredients.reduce((sum, ing) => {
                                                    const foodObj = allFoods.find(f => f.food_id === ing.food_id);
                                                    const priceKg = foodObj?.price_per_kg_etb || (foodObj?.price_per_portion_etb ? foodObj.price_per_portion_etb * 10 : 0);
                                                    return sum + (((ing.grams_equivalent || 0) / 1000) * priceKg);
                                                }, 0);
                                                const servingsCount = formData.servings || 1;
                                                const costPerServingETB = Math.round((totalRecipeCostETB / servingsCount) * 100) / 100;
                                                const costPer10gPro = nutrition.protein_g > 0 ? ((costPerServingETB / nutrition.protein_g) * 10).toFixed(1) : 0;

                                                return (
                                                    <div style={{ marginTop: '20px', padding: '16px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.06)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
                                                        <h4 style={{ margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                            <span>🇪🇹</span> Dish Economics & Affordability
                                                        </h4>
                                                        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                                                            <div className="stat-card" style={{ padding: '12px' }}>
                                                                <div className="stat-value" style={{ color: 'var(--primary)' }}>{costPerServingETB.toFixed(1)} ETB</div>
                                                                <div className="stat-label">Cost per Serving</div>
                                                            </div>
                                                            <div className="stat-card" style={{ padding: '12px' }}>
                                                                <div className="stat-value">{totalRecipeCostETB.toFixed(1)} ETB</div>
                                                                <div className="stat-label">Total Dish Cost</div>
                                                            </div>
                                                            <div className="stat-card" style={{ padding: '12px' }}>
                                                                <div className="stat-value">{costPer10gPro} ETB</div>
                                                                <div className="stat-label">Cost per 10g Protein</div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    ) : (
                                        <div className="empty-state">
                                            <div className="empty-state-icon">🧮</div>
                                            <div className="empty-state-text">No Nutrition Data</div>
                                            <div className="empty-state-hint">Save your ingredients to automatically calculate nutrition.</div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="modal-footer">
                            <button className="btn btn-outline" onClick={onClose}>Cancel</button>
                            {tab === 'info' && (
                                <button className="btn btn-primary" onClick={handleSaveInfo} disabled={saving}>
                                    {saving ? 'Saving...' : (recipeId ? 'Save Info' : 'Create Recipe')}
                                </button>
                            )}
                            {tab === 'ingredients' && (
                                <button className="btn btn-primary" onClick={handleSaveIngredients} disabled={saving}>
                                    {saving ? 'Saving...' : 'Save & Calculate Nutrition'}
                                </button>
                            )}
                            {tab === 'steps' && (
                                <button className="btn btn-primary" onClick={handleSaveSteps} disabled={saving}>
                                    {saving ? 'Saving...' : 'Save Steps'}
                                </button>
                            )}
                            {tab === 'nutrition' && (
                                <button className="btn btn-primary" onClick={onClose}>Done</button>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
