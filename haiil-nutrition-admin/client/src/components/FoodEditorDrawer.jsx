import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';

const FOOD_TYPES = ['raw', 'cooked', 'snack', 'beverage', 'supplement'];
const FOOD_CULTURES = ['ethiopian', 'global', 'mixed'];

export default function FoodEditorDrawer({ food, onClose, onSaved }) {
    const toast = useToast();
    const isEdit = !!food?.food_id;
    const [saving, setSaving] = useState(false);
    
    // Lookups
    const [categories, setCategories] = useState([]);
    const [allergens, setAllergens] = useState([]);
    const [tags, setTags] = useState([]);
    const [mealTypes, setMealTypes] = useState([]);
    const [allFoods, setAllFoods] = useState([]);
    
    // File uploads
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState(food?.image_url || '');

    // State
    const [d, setD] = useState({
        name: '', description: '', food_culture: 'global', food_type: 'raw',
        category_id: '', is_active: true,
        macronutrients: { calories_kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
        portions: [{ portion_name: '100g', grams_equivalent: 100, is_default: true }],
        allergen_ids: [], tag_ids: [], meal_suitability: [], interactions: [],
        in_season_months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    });

    useEffect(() => {
        Promise.all([api.getCategories(), api.getAllergens(), api.getTags(), api.getMealTypes(), api.getFoods({ limit: 1000 })])
            .then(([c, a, t, m, f]) => { setCategories(c); setAllergens(a); setTags(t); setMealTypes(m); setAllFoods(f.foods || []); });
    }, []);

    useEffect(() => {
        if (isEdit && food) {
            setD({
                name: food.name || '', description: food.description || '',
                food_culture: food.food_culture || 'global', food_type: food.food_type || 'raw',
                category_id: food.category_id || '', is_active: food.is_active !== false,
                macronutrients: {
                  calories_kcal: food.macronutrients?.calories_kcal || 0,
                  protein_g: food.macronutrients?.protein_g || 0,
                  carbs_g: food.macronutrients?.carbs_g || 0,
                  fat_g: food.macronutrients?.fat_g || 0
                },
                portions: (food.portions?.length > 0) ? food.portions : [{ portion_name: '100g', grams_equivalent: 100, is_default: true }],
                allergen_ids: food.allergens?.map(a => a.allergen_id) || [],
                tag_ids: food.tags?.map(t => t.tag_id) || [],
                meal_suitability: food.meal_suitability?.map(ms => ({ meal_type_id: ms.meal_type_id, suitability_score: ms.suitability_score })) || [],
                interactions: food.interactions || [],
                in_season_months: food.in_season_months || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
            });
            setImagePreview(food.image_url || '');
        }
    }, [food, isEdit]);

    const set = (key, val) => setD(p => ({ ...p, [key]: val }));
    const setMacro = (key, val) => setD(p => ({ ...p, macronutrients: { ...p.macronutrients, [key]: parseFloat(val) || 0 } }));

    const handleImage = (e) => {
        const f = e.target.files[0]; if (!f) return;
        setImageFile(f); setImagePreview(URL.createObjectURL(f));
    };

    const toggleMeal = (mtId) => {
        const exists = d.meal_suitability.find(m => m.meal_type_id === mtId);
        if (exists) set('meal_suitability', d.meal_suitability.filter(m => m.meal_type_id !== mtId));
        else set('meal_suitability', [...d.meal_suitability, { meal_type_id: mtId, suitability_score: 1.0 }]);
    };

    const toggleItem = (key, id) => {
        const arr = d[key];
        set(key, arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]);
    };

    const handleSave = async () => {
        if (!d.name.trim()) { toast('Name is required', 'error'); return; }
        setSaving(true);
        try {
            const formData = new FormData();
            formData.append('data', JSON.stringify(d));
            if (imageFile) formData.append('image', imageFile);
            
            if (isEdit) await api.updateFood(food.food_id, formData);
            else await api.createFood(formData);
            
            toast(isEdit ? 'Food updated!' : 'Food created!', 'success');
            onSaved();
        } catch (err) {
            toast(err.message, 'error');
        } finally { setSaving(false); }
    };

    return (
        <div className="drawer-overlay" onClick={onClose}>
            <div className="drawer" onClick={e => e.stopPropagation()}>
                <div className="drawer-header">
                    <span className="modal-title" style={{
                        background: 'var(--gradient-primary)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent'
                    }}>{isEdit ? 'Edit Food' : 'New Food'}</span>
                    <span className="modal-close" onClick={onClose}>✕</span>
                </div>

                <div className="drawer-body">
                    {/* Media Upload */}
                    <div className="form-group">
                        <div className="file-upload" style={{ padding: imagePreview ? 0 : 28, overflow: 'hidden' }}>
                            <input type="file" accept="image/*" onChange={handleImage} />
                            {imagePreview ? (
                                <img src={imagePreview} alt="preview" style={{ width: '100%', height: 160, objectFit: 'cover' }} />
                            ) : (
                                <>
                                    <div className="file-upload-icon">📷</div>
                                    <div className="file-upload-text">Upload Food Image</div>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="form-group">
                        <label className="form-label">Name *</label>
                        <input className="form-input" value={d.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Avocado Toast" />
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label">Type</label>
                            <select className="form-select" value={d.food_type} onChange={e => set('food_type', e.target.value)}>
                                {FOOD_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Culture</label>
                            <select className="form-select" value={d.food_culture} onChange={e => set('food_culture', e.target.value)}>
                                {FOOD_CULTURES.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                    </div>

                    <h4 style={{ marginTop: 12, marginBottom: 12, color: 'var(--text-secondary)' }}>Macros (per 100g)</h4>
                    <div className="form-row-3">
                        <div className="form-group">
                            <label className="form-label">Calories</label>
                            <input className="form-input" type="number" value={d.macronutrients.calories_kcal} onChange={e => setMacro('calories_kcal', e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Protein (g)</label>
                            <input className="form-input" type="number" value={d.macronutrients.protein_g} onChange={e => setMacro('protein_g', e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Carbs (g)</label>
                            <input className="form-input" type="number" value={d.macronutrients.carbs_g} onChange={e => setMacro('carbs_g', e.target.value)} />
                        </div>
                    </div>
                    <div className="form-row-3" style={{ marginTop: -10 }}>
                        <div className="form-group">
                            <label className="form-label">Fat (g)</label>
                            <input className="form-input" type="number" value={d.macronutrients.fat_g} onChange={e => setMacro('fat_g', e.target.value)} />
                        </div>
                    </div>

                    <h4 style={{ marginTop: 12, marginBottom: 12, color: 'var(--text-secondary)' }}>Meal Suitability</h4>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
                        {mealTypes.map(m => {
                            const active = d.meal_suitability.some(ms => ms.meal_type_id === m.meal_type_id);
                            return (
                                <div key={m.meal_type_id} onClick={() => toggleMeal(m.meal_type_id)}
                                    style={{
                                        padding: '8px 16px', borderRadius: 20, cursor: 'pointer', fontSize: 13, fontWeight: 600,
                                        background: active ? 'var(--accent)' : 'var(--gray-100)',
                                        color: active ? '#fff' : 'var(--text-secondary)'
                                    }}>
                                    {m.name}
                                </div>
                            );
                        })}
                    </div>

                    <h4 style={{ marginTop: 12, marginBottom: 12, color: 'var(--text-secondary)' }}>Served With (Pairings)</h4>
                    {d.interactions.map((inter, idx) => (
                        <div key={idx} style={{ display: 'flex', gap: 12, marginBottom: 8, alignItems: 'flex-end' }}>
                            <div className="form-group" style={{ flex: 2, marginBottom: 0 }}>
                                <label className="form-label">Paired Food</label>
                                <select className="form-select" value={inter.related_food_id} onChange={e => {
                                    const newInts = [...d.interactions];
                                    newInts[idx].related_food_id = e.target.value;
                                    set('interactions', newInts);
                                }}>
                                    <option value="">Select a food...</option>
                                    {allFoods.map(f => <option key={f.food_id} value={f.food_id}>{f.name}</option>)}
                                </select>
                            </div>
                            <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                                <label className="form-label">Quantity Ratio</label>
                                <input className="form-input" type="number" step="0.1" value={inter.severity_score} onChange={e => {
                                    const newInts = [...d.interactions];
                                    newInts[idx].severity_score = parseFloat(e.target.value) || 1;
                                    set('interactions', newInts);
                                }} />
                            </div>
                            <div className="form-group" style={{ flex: 'none', marginBottom: 0 }}>
                                <button className="btn btn-ghost" style={{ padding: '8px 12px', color: 'var(--danger)', height: 42 }} onClick={() => {
                                    set('interactions', d.interactions.filter((_, i) => i !== idx));
                                }}>✕</button>
                            </div>
                        </div>
                    ))}
                    <button className="btn btn-ghost" style={{ marginTop: 4, marginBottom: 24 }} onClick={() => {
                        set('interactions', [...d.interactions, { related_food_id: '', rule_type: 'pairs_with', severity_score: 1 }]);
                    }}>+ Add Pairing</button>

                    <div className="form-row">
                        <label className="checkbox-group"><input type="checkbox" checked={d.is_active} onChange={e => set('is_active', e.target.checked)} /> Active Food</label>
                    </div>
                </div>

                <div className="drawer-footer">
                    <button className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                        {saving ? 'Saving...' : 'Save Food'}
                    </button>
                </div>
            </div>
        </div>
    );
}
