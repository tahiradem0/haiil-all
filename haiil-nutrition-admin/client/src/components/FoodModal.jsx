import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';

const FOOD_TYPES = ['raw', 'cooked', 'snack', 'beverage', 'supplement'];
const FOOD_CULTURES = ['ethiopian', 'global', 'mixed'];
const TABS = ['Basic Info', 'Macros', 'Micros', 'Portions', 'Pricing & Budget', 'AI Scores', 'Quality', 'Tags, Allergens & Seasons', 'Suitability & Pairings', 'Recipe'];
const INGREDIENT_ROLES = ['base', 'protein', 'vegetable', 'sauce', 'topping', 'drink', 'side'];

export default function FoodModal({ food, onClose, onSaved }) {
    const toast = useToast();
    const isEdit = !!food?.food_id;
    const [tab, setTab] = useState(0);
    const [saving, setSaving] = useState(false);
    const [categories, setCategories] = useState([]);
    const [allergens, setAllergens] = useState([]);
    const [tags, setTags] = useState([]);
    const [mealTypes, setMealTypes] = useState([]);
    const [imageFile, setImageFile] = useState(null);
    const [videoFile, setVideoFile] = useState(null);
    const [imagePreview, setImagePreview] = useState(food?.image_url || '');
    const [allFoods, setAllFoods] = useState([]);
    const [ingSearch, setIngSearch] = useState('');
    const [recipe, setRecipe] = useState({
        servings: 1, prep_time_min: 0, cook_time_min: 0, difficulty: 'easy',
        ingredients: [], steps: []
    });
    const [d, setD] = useState({
        name: '', scientific_name: '', description: '', food_culture: 'global', food_type: 'raw',
        category_id: '', is_recipe: false, is_active: true,
        price_per_kg_etb: 0, price_per_portion_etb: 0, budget_tier: 'budget_friendly',
        macronutrients: { calories_kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0, saturated_fat_g: 0, trans_fat_g: 0, cholesterol_mg: 0 },
        micronutrients: { sodium_mg: 0, potassium_mg: 0, calcium_mg: 0, iron_mg: 0, magnesium_mg: 0, zinc_mg: 0, phosphorus_mg: 0, vitamin_a_mcg: 0, vitamin_c_mg: 0, vitamin_d_iu: 0, vitamin_b12_mcg: 0, folate_mcg: 0 },
        portions: [],
        goal_scores: { fat_loss_score: 0, muscle_gain_score: 0, endurance_score: 0, heart_health_score: 0, diabetes_score: 0 },
        quality_metrics: { glycemic_index: 0, glycemic_load: 0, satiety_score: 0, inflammation_score: 0, nutrient_density_score: 0, protein_quality_score: 0 },
        allergen_ids: [], tag_ids: [], meal_suitability: [], interactions: [],
        in_season_months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    });

    useEffect(() => {
        Promise.all([api.getCategories(), api.getAllergens(), api.getTags(), api.getMealTypes(), api.getFoods()])
            .then(([c, a, t, m, f]) => { setCategories(c); setAllergens(a); setTags(t); setMealTypes(m); setAllFoods(f.foods || []); });
    }, []);

    useEffect(() => {
        if (isEdit && food) {
            setD({
                name: food.name || '', scientific_name: food.scientific_name || '', description: food.description || '',
                food_culture: food.food_culture || 'global', food_type: food.food_type || 'raw',
                category_id: food.category_id || '', is_recipe: food.is_recipe || false, is_active: food.is_active !== false,
                price_per_kg_etb: food.price_per_kg_etb || 0, price_per_portion_etb: food.price_per_portion_etb || 0, budget_tier: food.budget_tier || 'budget_friendly',
                macronutrients: food.macronutrients || d.macronutrients,
                micronutrients: food.micronutrients || d.micronutrients,
                portions: food.portions || [],
                goal_scores: food.goal_scores || d.goal_scores,
                quality_metrics: food.quality_metrics || d.quality_metrics,
                allergen_ids: food.allergens?.map(a => a.allergen_id) || [],
                tag_ids: food.tags?.map(t => t.tag_id) || [],
                meal_suitability: food.meal_suitability?.map(ms => ({ meal_type_id: ms.meal_type_id, suitability_score: ms.suitability_score })) || [],
                interactions: food.interactions || [],
                in_season_months: food.in_season_months || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
            });
            setImagePreview(food.image_url || '');
            if (food.recipe) {
                setRecipe({
                    servings: food.recipe.servings || 1,
                    prep_time_min: food.recipe.prep_time_min || 0,
                    cook_time_min: food.recipe.cook_time_min || 0,
                    difficulty: food.recipe.difficulty || 'easy',
                    ingredients: food.recipe.ingredients || [],
                    steps: food.recipe.steps || []
                });
            }
        }
    }, [food]);

    const set = (key, val) => setD(p => ({ ...p, [key]: val }));
    const setNested = (group, key, val) => setD(p => ({ ...p, [group]: { ...p[group], [key]: val } }));

    const handleImage = (e) => {
        const f = e.target.files[0]; if (!f) return;
        setImageFile(f); setImagePreview(URL.createObjectURL(f));
    };

    const handleSave = async () => {
        if (!d.name.trim()) { toast('Name is required', 'error'); return; }
        setSaving(true);
        try {
            const saveData = JSON.parse(JSON.stringify(d)); // deep copy
            if (saveData.is_recipe) saveData.recipe = recipe;
            
            // Clean up numeric inputs
            for (let g of ['macronutrients', 'micronutrients', 'goal_scores', 'quality_metrics']) {
                if (saveData[g]) {
                    for (let k in saveData[g]) saveData[g][k] = parseFloat(saveData[g][k]) || 0;
                }
            }

            const formData = new FormData();
            formData.append('data', JSON.stringify(saveData));
            if (imageFile) formData.append('image', imageFile);
            if (videoFile) formData.append('video', videoFile);
            
            if (isEdit) await api.updateFood(food.food_id, formData);
            else await api.createFood(formData);
            toast(isEdit ? 'Food updated!' : 'Food created!', 'success');
            onSaved();
        } catch (err) {
            toast(err.message, 'error');
        } finally { setSaving(false); }
    };

    const handleAutoScore = async () => {
        setSaving(true);
        try {
            const res = await api.autoScoreFood(d);
            if (res.goal_scores) set('goal_scores', res.goal_scores);
            if (res.quality_metrics) set('quality_metrics', res.quality_metrics);
            toast('AI scores generated!', 'success');
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setSaving(false);
        }
    };

    const addPortion = () => set('portions', [...d.portions, { portion_name: '', grams_equivalent: 0, is_default: false }]);
    const updatePortion = (i, k, v) => { const p = [...d.portions]; p[i] = { ...p[i], [k]: v }; set('portions', p); };
    const removePortion = (i) => set('portions', d.portions.filter((_, idx) => idx !== i));

    const toggleItem = (key, id) => {
        const arr = d[key];
        set(key, arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]);
    };

    const toggleMeal = (mtId) => {
        const exists = d.meal_suitability.find(m => m.meal_type_id === mtId);
        if (exists) set('meal_suitability', d.meal_suitability.filter(m => m.meal_type_id !== mtId));
        else set('meal_suitability', [...d.meal_suitability, { meal_type_id: mtId, suitability_score: 0.5 }]);
    };

    const updateMealScore = (mtId, score) => {
        set('meal_suitability', d.meal_suitability.map(m => m.meal_type_id === mtId ? { ...m, suitability_score: parseFloat(score) } : m));
    };

    const numField = (group, key, label) => (
        <div className="form-group" key={key}>
            <label className="form-label">{label}</label>
            <input className="form-input" type="number" step="0.01" value={d[group]?.[key] !== undefined ? d[group][key] : ''}
                onChange={e => setNested(group, key, e.target.value)} />
        </div>
    );

    return (
        <div className="modal-overlay">
            <div className="modal modal-lg">
                <div className="modal-header">
                    <span className="modal-title" style={{
                        background: 'var(--gradient-primary)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent'
                    }}>{isEdit ? 'Edit Food' : 'Add New Food'}</span>
                    <span className="modal-close" onClick={onClose}>✕</span>
                </div>
                <div className="tabs" style={{ padding: '0 28px', fontSize: '11px', flexWrap: 'wrap', overflowX: 'auto' }}>
                    {TABS.map((t, i) => (
                        <div key={t} 
                            className={`tab ${tab === i ? 'active' : ''}`} 
                            style={{ fontSize: '11px', cursor: 'pointer', padding: '10px 14px', whiteSpace: 'nowrap' }}
                            onClick={() => setTab(i)}>
                            {i + 1}. {t}
                        </div>
                    ))}
                </div>
                <div className="modal-body">
                    {/* Tab 0: Basic Info */}
                    {tab === 0 && <>
                        <div className="form-row">
                            <div className="form-group"><label className="form-label">Name *</label>
                                <input className="form-input" value={d.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Chicken Breast" /></div>
                            <div className="form-group"><label className="form-label">Scientific Name</label>
                                <input className="form-input" value={d.scientific_name} onChange={e => set('scientific_name', e.target.value)} /></div>
                        </div>
                        <div className="form-group"><label className="form-label">Description</label>
                            <textarea className="form-textarea" value={d.description} onChange={e => set('description', e.target.value)} /></div>
                        <div className="form-row-3">
                            <div className="form-group"><label className="form-label">Type</label>
                                <select className="form-select" value={d.food_type} onChange={e => set('food_type', e.target.value)}>
                                    {FOOD_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
                            <div className="form-group"><label className="form-label">Culture</label>
                                <select className="form-select" value={d.food_culture} onChange={e => set('food_culture', e.target.value)}>
                                    {FOOD_CULTURES.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
                            <div className="form-group"><label className="form-label">Category</label>
                                <select className="form-select" value={d.category_id} onChange={e => set('category_id', e.target.value)}>
                                    <option value="">None</option>
                                    {categories.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}</select></div>
                        </div>
                        <div className="form-row">
                            <label className="checkbox-group"><input type="checkbox" checked={d.is_recipe} onChange={e => set('is_recipe', e.target.checked)} /> Is Recipe</label>
                            <label className="checkbox-group"><input type="checkbox" checked={d.is_active} onChange={e => set('is_active', e.target.checked)} /> Active</label>
                        </div>
                        <div className="form-row" style={{ marginTop: 16 }}>
                            <div className="form-group"><label className="form-label">Food Image (optional)</label>
                                <div className="file-upload"><input type="file" accept="image/*" onChange={handleImage} />
                                    <div className="file-upload-icon">📷</div>
                                    <div className="file-upload-text">Drop image or <strong>browse</strong></div>
                                </div>
                                {imagePreview && <div className="file-preview" style={{ marginTop: 8 }}><img src={imagePreview} alt="preview" /></div>}
                            </div>
                            <div className="form-group"><label className="form-label">Video (optional)</label>
                                <div className="file-upload"><input type="file" accept="video/*" onChange={e => setVideoFile(e.target.files[0])} />
                                    <div className="file-upload-icon">🎬</div>
                                    <div className="file-upload-text">Drop video or <strong>browse</strong></div>
                                </div>
                                {videoFile && <p className="form-hint">{videoFile.name}</p>}
                            </div>
                        </div>
                    </>}

                    {/* Tab 1: Macros */}
                    {tab === 1 && <div className="form-row-3">
                        {numField('macronutrients', 'calories_kcal', 'Calories (kcal)')}
                        {numField('macronutrients', 'protein_g', 'Protein (g)')}
                        {numField('macronutrients', 'carbs_g', 'Carbs (g)')}
                        {numField('macronutrients', 'fat_g', 'Fat (g)')}
                        {numField('macronutrients', 'fiber_g', 'Fiber (g)')}
                        {numField('macronutrients', 'sugar_g', 'Sugar (g)')}
                        {numField('macronutrients', 'saturated_fat_g', 'Saturated Fat (g)')}
                        {numField('macronutrients', 'trans_fat_g', 'Trans Fat (g)')}
                        {numField('macronutrients', 'cholesterol_mg', 'Cholesterol (mg)')}
                    </div>}

                    {/* Tab 2: Micros */}
                    {tab === 2 && <div className="form-row-3">
                        {numField('micronutrients', 'sodium_mg', 'Sodium (mg)')}
                        {numField('micronutrients', 'potassium_mg', 'Potassium (mg)')}
                        {numField('micronutrients', 'calcium_mg', 'Calcium (mg)')}
                        {numField('micronutrients', 'iron_mg', 'Iron (mg)')}
                        {numField('micronutrients', 'magnesium_mg', 'Magnesium (mg)')}
                        {numField('micronutrients', 'zinc_mg', 'Zinc (mg)')}
                        {numField('micronutrients', 'phosphorus_mg', 'Phosphorus (mg)')}
                        {numField('micronutrients', 'vitamin_a_mcg', 'Vitamin A (mcg)')}
                        {numField('micronutrients', 'vitamin_c_mg', 'Vitamin C (mg)')}
                        {numField('micronutrients', 'vitamin_d_iu', 'Vitamin D (IU)')}
                        {numField('micronutrients', 'vitamin_b12_mcg', 'Vitamin B12 (mcg)')}
                        {numField('micronutrients', 'folate_mcg', 'Folate (mcg)')}
                    </div>}

                    {/* Tab 3: Portions */}
                    {tab === 3 && <>
                        <button className="btn btn-secondary btn-sm" onClick={addPortion} style={{ marginBottom: 16 }}>+ Add Portion</button>
                        {d.portions.map((p, i) => (
                            <div key={i} className="form-row-3" style={{ marginBottom: 8, alignItems: 'end' }}>
                                <div className="form-group"><label className="form-label">Name</label>
                                    <input className="form-input" value={p.portion_name} onChange={e => updatePortion(i, 'portion_name', e.target.value)} placeholder="e.g. 1 cup" /></div>
                                <div className="form-group"><label className="form-label">Grams</label>
                                    <input className="form-input" type="number" value={p.grams_equivalent} onChange={e => updatePortion(i, 'grams_equivalent', parseFloat(e.target.value) || 0)} /></div>
                                <div style={{ display: 'flex', gap: 8, paddingBottom: 18 }}>
                                    <label className="checkbox-group"><input type="checkbox" checked={p.is_default} onChange={e => updatePortion(i, 'is_default', e.target.checked)} /> Default</label>
                                    <button className="btn btn-danger btn-sm" onClick={() => removePortion(i)}>✕</button>
                                </div>
                            </div>
                        ))}
                        {d.portions.length === 0 && <div className="empty-state"><div className="empty-state-text">No portions added</div></div>}
                    </>}

                    {/* Tab 4: Pricing & Budget */}
                    {tab === 4 && <>
                        <div style={{ background: 'var(--gray-50)', padding: '16px', borderRadius: '8px', marginBottom: '20px', border: '1px solid var(--gray-200)' }}>
                            <h4 style={{ margin: '0 0 8px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span>🇪🇹</span> Ethiopian Market Economics (ETB)
                            </h4>
                            <p className="form-hint" style={{ margin: 0 }}>
                                Set retail prices in Ethiopian Birr. The AI Nutrition Engine uses these values to calculate meal costs and protect the user's daily budget.
                            </p>
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">Price per Kilogram (ETB)</label>
                                <input
                                    className="form-input"
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    value={d.price_per_kg_etb || ''}
                                    onChange={e => setD({ ...d, price_per_kg_etb: parseFloat(e.target.value) || 0 })}
                                    placeholder="e.g. 250 for Lentils, 1300 for Beef"
                                />
                                <span className="form-hint">Used for recipe ingredient costing</span>
                            </div>

                            <div className="form-group">
                                <label className="form-label">Price per Default Portion (ETB)</label>
                                <input
                                    className="form-input"
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    value={d.price_per_portion_etb || ''}
                                    onChange={e => setD({ ...d, price_per_portion_etb: parseFloat(e.target.value) || 0 })}
                                    placeholder="e.g. 25 for 1 Injera, 22 for 1 Egg"
                                />
                                <span className="form-hint">Direct portion price (if served as a unit)</span>
                            </div>
                        </div>

                        <div className="form-group" style={{ marginTop: '12px' }}>
                            <label className="form-label">Budget Classification</label>
                            <select
                                className="form-select"
                                value={d.budget_tier || 'budget_friendly'}
                                onChange={e => setD({ ...d, budget_tier: e.target.value })}
                            >
                                <option value="budget_friendly">🟢 Budget-Friendly (≤ 50 ETB per portion - Students & Low Budget)</option>
                                <option value="mid_range">🟡 Moderate / Mid-Range (50 - 150 ETB per portion)</option>
                                <option value="premium">🔴 Premium / High-End (> 150 ETB per portion - Beef, Doro Wat, Imported)</option>
                            </select>
                        </div>

                        {/* LIVE PROTEIN EFFICIENCY CARD */}
                        {(() => {
                            const proteinG = d.macronutrients?.protein_g || 0;
                            const pricePer100g = d.price_per_kg_etb ? (d.price_per_kg_etb / 10) : (d.price_per_portion_etb || 0);
                            const proteinPer100ETB = pricePer100g > 0 ? ((proteinG / pricePer100g) * 100).toFixed(1) : 0;
                            const isHighValue = proteinPer100ETB >= 50;
                            const isMidValue = proteinPer100ETB >= 25 && proteinPer100ETB < 50;

                            return (
                                <div style={{
                                    marginTop: '24px',
                                    padding: '16px',
                                    borderRadius: '8px',
                                    background: isHighValue ? 'rgba(16, 185, 129, 0.08)' : (isMidValue ? 'rgba(245, 158, 11, 0.08)' : 'rgba(239, 68, 68, 0.08)'),
                                    border: `1px solid ${isHighValue ? 'rgba(16, 185, 129, 0.3)' : (isMidValue ? 'rgba(245, 158, 11, 0.3)' : 'rgba(239, 68, 68, 0.3)')}`
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <div style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-secondary)' }}>
                                                PROTEIN AFFORDABILITY METRIC
                                            </div>
                                            <div style={{ fontSize: '24px', fontWeight: 'bold', marginTop: '4px' }}>
                                                {proteinPer100ETB}g <span style={{ fontSize: '14px', fontWeight: 'normal', color: 'var(--text-secondary)' }}>protein per 100 ETB</span>
                                            </div>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <span className={`badge ${isHighValue ? 'badge-success' : (isMidValue ? 'badge-warning' : 'badge-danger')}`} style={{ fontSize: '13px', padding: '6px 12px' }}>
                                                {isHighValue ? '🏆 High Economic Value' : (isMidValue ? '🟡 Fair Value' : '⚠️ Expensive Protein')}
                                            </span>
                                            <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                                                Estimated {pricePer100g > 0 ? `${pricePer100g.toFixed(1)} ETB per 100g` : 'Price not set'}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}
                    </>}

                    {/* Tab 5: AI Scores */}
                    {tab === 5 && <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <p className="form-hint" style={{ margin: 0 }}>Scores range from 0 to 1. Higher = better fit for the goal.</p>
                            <button className="btn btn-secondary btn-sm" onClick={handleAutoScore} disabled={saving}>✨ Auto-Score with AI</button>
                        </div>
                        {['fat_loss_score', 'muscle_gain_score', 'endurance_score', 'heart_health_score', 'diabetes_score'].map(k => (
                            <div key={k} className="form-group">
                                <label className="form-label">{k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</label>
                                <div className="range-slider-wrap">
                                    <input className="range-slider" type="range" min="0" max="1" step="0.01" value={d.goal_scores[k] || 0}
                                        onChange={e => setNested('goal_scores', k, e.target.value)} />
                                    <span className="range-value">{(d.goal_scores[k] || 0).toFixed(2)}</span>
                                </div>
                            </div>
                        ))}
                    </>}

                    {/* Tab 6: Quality */}
                    {tab === 6 && <>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                            <button className="btn btn-secondary btn-sm" onClick={handleAutoScore} disabled={saving}>✨ Auto-Score with AI</button>
                        </div>
                        <div className="form-row">
                        {['glycemic_index', 'glycemic_load', 'satiety_score', 'inflammation_score', 'nutrient_density_score', 'protein_quality_score'].map(k =>
                            numField('quality_metrics', k, k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()))
                        )}
                    </div></>}

                    {/* Tab 7: Tags & Allergens */}
                    {tab === 7 && <>
                        <div className="form-group"><label className="form-label">Allergens</label>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                {allergens.map(a => (
                                    <div key={a.allergen_id} className={`chip ${d.allergen_ids.includes(a.allergen_id) ? '' : 'badge-neutral'}`}
                                        style={{
                                            cursor: 'pointer', background: d.allergen_ids.includes(a.allergen_id) ? undefined : 'var(--gray-100)',
                                            color: d.allergen_ids.includes(a.allergen_id) ? undefined : 'var(--text-tertiary)',
                                            border: d.allergen_ids.includes(a.allergen_id) ? undefined : '1px solid var(--gray-200)'
                                        }}
                                        onClick={() => toggleItem('allergen_ids', a.allergen_id)}>
                                        {d.allergen_ids.includes(a.allergen_id) ? '✓ ' : ''}{a.name}
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="form-group"><label className="form-label">Tags</label>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                {tags.map(t => (
                                    <div key={t.tag_id} className="chip"
                                        style={{
                                            cursor: 'pointer', background: d.tag_ids.includes(t.tag_id) ? undefined : 'var(--gray-100)',
                                            color: d.tag_ids.includes(t.tag_id) ? undefined : 'var(--text-tertiary)',
                                            border: d.tag_ids.includes(t.tag_id) ? undefined : '1px solid var(--gray-200)'
                                        }}
                                        onClick={() => toggleItem('tag_ids', t.tag_id)}>
                                        {d.tag_ids.includes(t.tag_id) ? '✓ ' : ''}{t.name}
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="form-group"><label className="form-label">Seasonal Availability (Months)</label>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m, i) => {
                                    const mId = i + 1;
                                    const active = d.in_season_months.includes(mId);
                                    return (
                                        <div key={m} className="chip"
                                            style={{
                                                cursor: 'pointer', background: active ? undefined : 'var(--gray-100)',
                                                color: active ? undefined : 'var(--text-tertiary)',
                                                border: active ? undefined : '1px solid var(--gray-200)'
                                            }}
                                            onClick={() => toggleItem('in_season_months', mId)}>
                                            {active ? '✓ ' : ''}{m}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </>}

                    {/* Tab 8: Meal Suitability & Pairings */}
                    {tab === 8 && <>
                        <h4 style={{ marginTop: 0, marginBottom: 16, color: 'var(--text-secondary)' }}>Meal Suitability</h4>
                        <p className="form-hint" style={{ marginBottom: 16 }}>Select which meal types this food is suitable for and set a score.</p>
                        {mealTypes.map(mt => {
                            const ms = d.meal_suitability.find(m => m.meal_type_id === mt.meal_type_id);
                            return (
                                <div key={mt.meal_type_id} style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 }}>
                                    <label className="checkbox-group" style={{ minWidth: 140 }}>
                                        <input type="checkbox" checked={!!ms} onChange={() => toggleMeal(mt.meal_type_id)} /> {mt.name}
                                    </label>
                                    {ms && <div className="range-slider-wrap" style={{ flex: 1 }}>
                                        <input className="range-slider" type="range" min="0" max="1" step="0.01" value={ms.suitability_score}
                                            onChange={e => updateMealScore(mt.meal_type_id, e.target.value)} />
                                        <span className="range-value">{ms.suitability_score.toFixed(2)}</span>
                                    </div>}
                                </div>
                            );
                        })}

                        <hr style={{ border: 'none', borderTop: '1px solid var(--gray-200)', margin: '24px 0' }} />

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                            <h4 style={{ margin: 0, color: 'var(--text-secondary)' }}>Served With (Staple Vehicle / Pairings)</h4>
                            {(() => {
                                const pairedNames = d.interactions.map(i => {
                                    const match = allFoods.find(f => f.food_id === i.related_food_id);
                                    return match?.name || '';
                                }).join(' ').toLowerCase();

                                if (pairedNames.includes('injera')) {
                                    return <span className="badge badge-success" style={{ fontSize: '12px', padding: '4px 10px' }}>🫓 Served with Injera</span>;
                                } else if (pairedNames.includes('dabo') || pairedNames.includes('bread')) {
                                    return <span className="badge badge-accent" style={{ fontSize: '12px', padding: '4px 10px' }}>🥖 Served with Bread (Dabo)</span>;
                                }
                                return <span className="badge badge-neutral" style={{ fontSize: '12px', padding: '4px 10px' }}>🍲 Standalone / No Vehicle</span>;
                            })()}
                        </div>
                        <p className="form-hint" style={{ marginBottom: 14 }}>
                            In Ethiopian culinary tradition, stews and eggs are accompanied by Injera or Bread (Dabo). Quick-assign below or customize ratio:
                        </p>

                        <div style={{ display: 'flex', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ display: 'flex', alignItems: 'center', gap: 6, borderColor: 'var(--success)', fontWeight: 600 }}
                                onClick={() => {
                                    const injera = allFoods.find(f => (f.name || '').toLowerCase() === 'injera' || (f.name || '').toLowerCase().includes('injera'));
                                    if (!injera) { toast('Injera not found in database', 'error'); return; }
                                    const existing = d.interactions.filter(i => i.related_food_id !== injera.food_id);
                                    set('interactions', [...existing, { related_food_id: injera.food_id, rule_type: 'pairs_with', severity_score: 2.0 }]);
                                    toast('Assigned: Served with Injera (2.0 rolls)', 'success');
                                }}
                            >
                                🫓 Assign Injera (2.0 Rolls)
                            </button>

                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ display: 'flex', alignItems: 'center', gap: 6, borderColor: 'var(--primary)', fontWeight: 600 }}
                                onClick={() => {
                                    const dabo = allFoods.find(f => (f.name || '').toLowerCase().includes('dabo') || (f.name || '').toLowerCase().includes('bread'));
                                    if (!dabo) { toast('Bread (Dabo) not found in database', 'error'); return; }
                                    const existing = d.interactions.filter(i => i.related_food_id !== dabo.food_id);
                                    set('interactions', [...existing, { related_food_id: dabo.food_id, rule_type: 'pairs_with', severity_score: 1.0 }]);
                                    toast('Assigned: Served with Bread / Dabo (1.0 pc)', 'success');
                                }}
                            >
                                🥖 Assign Bread / Dabo (1.0 pc)
                            </button>

                            {d.interactions.length > 0 && (
                                <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    style={{ color: 'var(--text-tertiary)' }}
                                    onClick={() => {
                                        set('interactions', []);
                                        toast('Cleared serving pairings', 'info');
                                    }}
                                >
                                    Clear Pairings
                                </button>
                            )}
                        </div>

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
                        <button className="btn btn-secondary btn-sm" style={{ marginTop: 4, marginBottom: 24 }} onClick={() => {
                            set('interactions', [...d.interactions, { related_food_id: '', rule_type: 'pairs_with', severity_score: 1 }]);
                        }}>+ Add Pairing</button>
                    </>}

                    {/* Tab 9: Recipe */}
                    {tab === 9 && <>
                        {!d.is_recipe && <div className="empty-state"><div className="empty-state-icon">📖</div><div className="empty-state-text">Enable "Is Recipe" on the Basic Info tab first</div></div>}
                        {d.is_recipe && <>
                            <div className="form-row">
                                <div className="form-group"><label className="form-label">Servings</label>
                                    <input className="form-input" type="number" min="1" value={recipe.servings} onChange={e => setRecipe({ ...recipe, servings: parseInt(e.target.value) || 1 })} /></div>
                                <div className="form-group"><label className="form-label">Difficulty</label>
                                    <select className="form-select" value={recipe.difficulty} onChange={e => setRecipe({ ...recipe, difficulty: e.target.value })}>
                                        <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div>
                            </div>
                            <div className="form-row">
                                <div className="form-group"><label className="form-label">Prep Time (min)</label>
                                    <input className="form-input" type="number" min="0" value={recipe.prep_time_min} onChange={e => setRecipe({ ...recipe, prep_time_min: parseInt(e.target.value) || 0 })} /></div>
                                <div className="form-group"><label className="form-label">Cook Time (min)</label>
                                    <input className="form-input" type="number" min="0" value={recipe.cook_time_min} onChange={e => setRecipe({ ...recipe, cook_time_min: parseInt(e.target.value) || 0 })} /></div>
                            </div>
                            <hr style={{ border: 'none', borderTop: '1px solid var(--gray-200)', margin: '20px 0' }} />
                            <label className="form-label">Ingredients</label>
                            <div style={{ position: 'relative', marginBottom: 12 }}>
                                <input className="form-input" placeholder="Search foods to add as ingredient..." value={ingSearch}
                                    onChange={e => setIngSearch(e.target.value)} />
                                {ingSearch && <div className="search-dropdown-list">
                                    {allFoods.filter(f => f.name.toLowerCase().includes(ingSearch.toLowerCase()) && !recipe.ingredients.find(i => i.food_id === f.food_id)).slice(0, 8).map(f => (
                                        <div key={f.food_id} className="search-dropdown-item" onClick={() => {
                                            setRecipe({ ...recipe, ingredients: [...recipe.ingredients, { food_id: f.food_id, ingredient_name: f.name, quantity: 1, unit: 'g', grams_equivalent: 100, role: 'base' }] });
                                            setIngSearch('');
                                        }}>{f.name}</div>
                                    ))}
                                    {allFoods.filter(f => f.name.toLowerCase().includes(ingSearch.toLowerCase())).length === 0 &&
                                        <div className="search-dropdown-empty">No foods found</div>}
                                </div>}
                            </div>
                            {recipe.ingredients.map((ing, i) => (
                                <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr auto', gap: 8, marginBottom: 8, alignItems: 'end' }}>
                                    <div className="form-group"><label className="form-label">{i === 0 ? 'Food' : ''}</label>
                                        <input className="form-input" value={ing.ingredient_name} readOnly style={{ background: 'var(--gray-50)' }} /></div>
                                    <div className="form-group"><label className="form-label">{i === 0 ? 'Qty' : ''}</label>
                                        <input className="form-input" type="number" step="0.1" value={ing.quantity}
                                            onChange={e => { const ings = [...recipe.ingredients]; ings[i] = { ...ings[i], quantity: parseFloat(e.target.value) || 0 }; setRecipe({ ...recipe, ingredients: ings }); }} /></div>
                                    <div className="form-group"><label className="form-label">{i === 0 ? 'Unit' : ''}</label>
                                        <input className="form-input" value={ing.unit}
                                            onChange={e => { const ings = [...recipe.ingredients]; ings[i] = { ...ings[i], unit: e.target.value }; setRecipe({ ...recipe, ingredients: ings }); }} /></div>
                                    <div className="form-group"><label className="form-label">{i === 0 ? 'Grams' : ''}</label>
                                        <input className="form-input" type="number" value={ing.grams_equivalent}
                                            onChange={e => { const ings = [...recipe.ingredients]; ings[i] = { ...ings[i], grams_equivalent: parseFloat(e.target.value) || 0 }; setRecipe({ ...recipe, ingredients: ings }); }} /></div>
                                    <div className="form-group"><label className="form-label">{i === 0 ? 'Role' : ''}</label>
                                        <select className="form-select" value={ing.role}
                                            onChange={e => { const ings = [...recipe.ingredients]; ings[i] = { ...ings[i], role: e.target.value }; setRecipe({ ...recipe, ingredients: ings }); }}>
                                            {INGREDIENT_ROLES.map(r => <option key={r} value={r}>{r}</option>)}</select></div>
                                    <div style={{ paddingBottom: 18 }}>
                                        <button className="btn btn-danger btn-sm" onClick={() => setRecipe({ ...recipe, ingredients: recipe.ingredients.filter((_, idx) => idx !== i) })}>✕</button>
                                    </div>
                                </div>
                            ))}
                            {recipe.ingredients.length === 0 && <p className="form-hint">Search and add ingredients above</p>}
                            <hr style={{ border: 'none', borderTop: '1px solid var(--gray-200)', margin: '20px 0' }} />
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                <label className="form-label" style={{ marginBottom: 0 }}>Cooking Steps</label>
                                <button className="btn btn-secondary btn-sm" onClick={() => setRecipe({ ...recipe, steps: [...recipe.steps, { instruction: '', duration_minutes: 0 }] })}>+ Add Step</button>
                            </div>
                            {recipe.steps.map((step, i) => (
                                <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 10, alignItems: 'start' }}>
                                    <span className="badge badge-accent" style={{ marginTop: 10, minWidth: 28, justifyContent: 'center' }}>{i + 1}</span>
                                    <div style={{ flex: 1 }}>
                                        <textarea className="form-textarea" style={{ minHeight: 50 }} placeholder={`Step ${i + 1} instructions...`}
                                            value={step.instruction} onChange={e => { const s = [...recipe.steps]; s[i] = { ...s[i], instruction: e.target.value }; setRecipe({ ...recipe, steps: s }); }} />
                                    </div>
                                    <div style={{ width: 80 }}>
                                        <input className="form-input" type="number" min="0" placeholder="min" value={step.duration_minutes}
                                            onChange={e => { const s = [...recipe.steps]; s[i] = { ...s[i], duration_minutes: parseInt(e.target.value) || 0 }; setRecipe({ ...recipe, steps: s }); }} />
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                        {i > 0 && <button className="btn btn-ghost btn-sm" style={{ padding: 4 }} onClick={() => {
                                            const s = [...recipe.steps];[s[i - 1], s[i]] = [s[i], s[i - 1]]; setRecipe({ ...recipe, steps: s });
                                        }}>▲</button>}
                                        {i < recipe.steps.length - 1 && <button className="btn btn-ghost btn-sm" style={{ padding: 4 }} onClick={() => {
                                            const s = [...recipe.steps];[s[i], s[i + 1]] = [s[i + 1], s[i]]; setRecipe({ ...recipe, steps: s });
                                        }}>▼</button>}
                                        <button className="btn btn-danger btn-sm" style={{ padding: 4 }} onClick={() => setRecipe({ ...recipe, steps: recipe.steps.filter((_, idx) => idx !== i) })}>✕</button>
                                    </div>
                                </div>
                            ))}
                        </>}
                    </>}
                </div>
                <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        {tab > 0 && <button className="btn btn-secondary" onClick={() => setTab(tab - 1)}>← Previous</button>}
                        {tab < TABS.length - 1 && <button className="btn btn-secondary" onClick={() => setTab(tab + 1)}>Next →</button>}
                        <button className="btn btn-primary" onClick={handleSave} disabled={saving} style={{ paddingLeft: 24, paddingRight: 24, fontWeight: 600 }}>
                            {saving ? 'Saving...' : isEdit ? 'Update Food' : 'Create Food'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
