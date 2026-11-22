import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';

export default function SimulatorPage() {
    const toastContext = useToast();
    const toast = (msg, type = 'info') => {
        if (typeof toastContext === 'function') {
            toastContext(msg, type);
        } else {
            console.log(`[Toast ${type}]:`, msg);
        }
    };
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);

    // Assign to Member App state
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [assignLoading, setAssignLoading] = useState(false);
    const [assignUserId, setAssignUserId] = useState('86aa9553-8c43-4f8b-bb9e-c4217609a1bc'); // Hamza Adem
    const [assignDate, setAssignDate] = useState(new Date().toISOString().split('T')[0]);
    const [usersList, setUsersList] = useState([]);

    const [form, setForm] = useState({
        weight_kg: 60,
        height_cm: 178,
        age: 21,
        gender: 'male',
        goal: 'muscle_gain',
        fitness_level: 4,
        budget_etb: 400,
        meals_per_day: 3,
        restriction: 'none'
    });

    const runSimulation = async () => {
        setLoading(true);
        try {
            const payload = {
                ...form,
                restrictions: form.restriction !== 'none' ? [form.restriction] : []
            };
            const data = await api.simulateNutrition(payload);
            setResult(data);
            toast('Meal plan generated successfully!', 'success');
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleAssignPlan = async () => {
        if (!result || !result.meals) {
            toast('No active plan to assign', 'error');
            return;
        }
        setAssignLoading(true);
        try {
            await api.assignPlanToUser({
                userId: assignUserId,
                date: assignDate,
                meals: result.meals,
                dailyTotals: result.daily_totals
            });
            toast(`✅ Meal plan pushed to member app for ${assignDate}!`, 'success');
            setShowAssignModal(false);
        } catch (err) {
            toast(err.message || 'Failed to assign plan', 'error');
        } finally {
            setAssignLoading(false);
        }
    };

    // Auto-run initially & load users
    useEffect(() => {
        runSimulation();
        api.getAlgorithmUsers().then(u => {
            if (Array.isArray(u) && u.length > 0) {
                setUsersList(u);
            }
        }).catch(() => {});
    }, []);

    return (
        <div className="page-container">
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 className="page-title">Interactive Nutrition Simulator</h1>
                    <p className="page-subtitle">Test and fine-tune meal plans live for any user profile, budget, or dietary goal.</p>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                    <button 
                        className="btn btn-secondary" 
                        onClick={() => setShowAssignModal(true)} 
                        disabled={!result || loading}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, borderColor: 'var(--primary)' }}
                    >
                        📲 Push Plan to Member App
                    </button>
                    <button 
                        className="btn btn-primary" 
                        onClick={runSimulation} 
                        disabled={loading}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}
                    >
                        {loading ? '🔄 Simulating...' : '⚡ Generate Plan'}
                    </button>
                </div>
            </div>

            {/* Input Controls Card */}
            <div className="card" style={{ marginBottom: 24 }}>
                <div className="card-header">
                    <span className="card-title">⚙️ User Physiological Profile & Budget Settings</span>
                </div>
                <div className="card-body">
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginBottom: 16 }}>
                        <div className="form-group">
                            <label className="form-label">Weight (kg)</label>
                            <input 
                                type="number" 
                                className="form-input" 
                                value={form.weight_kg} 
                                onChange={e => setForm({ ...form, weight_kg: parseFloat(e.target.value) || 0 })} 
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Height (cm)</label>
                            <input 
                                type="number" 
                                className="form-input" 
                                value={form.height_cm} 
                                onChange={e => setForm({ ...form, height_cm: parseFloat(e.target.value) || 0 })} 
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Age</label>
                            <input 
                                type="number" 
                                className="form-input" 
                                value={form.age} 
                                onChange={e => setForm({ ...form, age: parseInt(e.target.value) || 0 })} 
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Gender</label>
                            <select 
                                className="form-select" 
                                value={form.gender} 
                                onChange={e => setForm({ ...form, gender: e.target.value })}
                            >
                                <option value="male">Male</option>
                                <option value="female">Female</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Goal</label>
                            <select 
                                className="form-select" 
                                value={form.goal} 
                                onChange={e => setForm({ ...form, goal: e.target.value })}
                            >
                                <option value="muscle_gain">Muscle Gain (+300 kcal)</option>
                                <option value="fat_loss">Fat Loss (-500 kcal)</option>
                                <option value="maintenance">Maintenance</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Activity Level</label>
                            <select 
                                className="form-select" 
                                value={form.fitness_level} 
                                onChange={e => setForm({ ...form, fitness_level: parseInt(e.target.value) })}
                            >
                                <option value={2}>Sedentary (No gym, 1.2x)</option>
                                <option value={4}>Novice / 2-3x gym (1.375x)</option>
                                <option value={6}>Moderate / 4-5x gym (1.55x)</option>
                                <option value={8}>Very Active (1.725x)</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Daily Budget (ETB)</label>
                            <input 
                                type="number" 
                                className="form-input" 
                                value={form.budget_etb} 
                                onChange={e => setForm({ ...form, budget_etb: parseFloat(e.target.value) || 0 })} 
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Meals / Day</label>
                            <select 
                                className="form-select" 
                                value={form.meals_per_day} 
                                onChange={e => setForm({ ...form, meals_per_day: parseInt(e.target.value) })}
                            >
                                <option value={3}>3 Meals (Breakfast, Lunch, Dinner)</option>
                                <option value={4}>4 Meals (With Snack)</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Fasting / Diet</label>
                            <select 
                                className="form-select" 
                                value={form.restriction} 
                                onChange={e => setForm({ ...form, restriction: e.target.value })}
                            >
                                <option value="none">Standard (Omnivore)</option>
                                <option value="fasting">Orthodox Fasting (Tsom)</option>
                                <option value="vegan">Vegan / Plant-Based</option>
                                <option value="halal">Halal</option>
                            </select>
                        </div>
                    </div>

                    <button 
                        className="btn btn-primary" 
                        onClick={runSimulation} 
                        disabled={loading}
                        style={{ width: '100%', padding: '12px 20px', fontSize: '1rem', fontWeight: 600 }}
                    >
                        {loading ? '⚡ Calculating & Optimizing Meals...' : '🚀 Generate Customized Meal Plan'}
                    </button>
                </div>
            </div>

            {/* Results Presentation */}
            {result && (
                <>
                    {/* Summary Cards Grid */}
                    <div className="stats-grid" style={{ marginBottom: 24 }}>
                        <div className="stat-card">
                            <div className="stat-icon purple">🔥</div>
                            <div className="stat-value">{result.daily_totals.calories} <span style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>/ {result.scientific_metrics.target_calories}</span></div>
                            <div className="stat-label">Daily Calories (kcal)</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon green">🥩</div>
                            <div className="stat-value">{result.daily_totals.protein_g}g <span style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>/ {result.scientific_metrics.target_protein_g}g</span></div>
                            <div className="stat-label">Protein ({(result.daily_totals.protein_g / result.profile.weight_kg).toFixed(1)}g/kg)</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon yellow">🌾</div>
                            <div className="stat-value">{result.daily_totals.carbs_g}g</div>
                            <div className="stat-label">Carbohydrates</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon blue">🥑</div>
                            <div className="stat-value">{result.daily_totals.fat_g}g</div>
                            <div className="stat-label">Healthy Fats</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon purple">💵</div>
                            <div className="stat-value">{result.daily_totals.cost_etb} ETB</div>
                            <div className="stat-label">
                                {result.daily_totals.budget_difference_etb >= 0 
                                    ? `✅ Under Budget (+${result.daily_totals.budget_difference_etb} ETB)` 
                                    : `⚠️ Over by ${Math.abs(result.daily_totals.budget_difference_etb)} ETB`}
                            </div>
                        </div>
                    </div>

                    {/* Creatine & Hydration Note */}
                    <div style={{
                        padding: '16px 20px',
                        background: 'linear-gradient(135deg, rgba(109,40,217,0.1), rgba(167,139,250,0.1))',
                        border: '1px solid rgba(109,40,217,0.2)',
                        borderRadius: 'var(--r-md)',
                        marginBottom: 24,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 16
                    }}>
                        <div style={{ fontSize: '2rem' }}>💊</div>
                        <div>
                            <div style={{ fontWeight: 600, color: 'var(--primary)', marginBottom: 4 }}>
                                Creatine & Hydration Protocol
                            </div>
                            <div style={{ fontSize: '0.9rem', color: 'var(--gray-700)' }}>
                                Take <strong>5g Creatine Monohydrate</strong> with Meal 1 (Breakfast) or Meal 2 (Lunch). The high carbohydrate density of Dabo or Injera triggers an insulin response that enhances cellular creatine uptake. Drink <strong>3.0 – 3.5 Liters of water daily</strong> for peak muscle volumization.
                            </div>
                        </div>
                    </div>

                    {/* Meal Cards */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                        {result.meals.map((meal, idx) => (
                            <div key={idx} className="card">
                                <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                        <span style={{ fontSize: '1.25rem' }}>
                                            {meal.meal_name.toLowerCase() === 'breakfast' ? '🌅' : (meal.meal_name.toLowerCase() === 'lunch' ? '☀️' : '🌙')}
                                        </span>
                                        <span className="card-title" style={{ fontSize: '1.1rem' }}>
                                            {meal.meal_name.toUpperCase()}
                                        </span>
                                        <span className="badge badge-purple" style={{ marginLeft: 8 }}>
                                            {meal.summary.calories} kcal
                                        </span>
                                        <span className="badge badge-success">
                                            {meal.summary.protein_g}g Protein
                                        </span>
                                        {meal.summary.leucine_g >= 2.5 && (
                                            <span className="badge badge-info" title="Triggers Muscle Protein Synthesis">
                                                ⚡ MPS Active ({meal.summary.leucine_g}g Leucine)
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ fontWeight: 700, color: 'var(--success)' }}>
                                        {meal.summary.cost_etb} ETB
                                    </div>
                                </div>
                                <div className="card-body">
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
                                        {meal.items.map((item, iIdx) => (
                                            <div 
                                                key={iIdx} 
                                                style={{ 
                                                    display: 'flex', 
                                                    gap: 12, 
                                                    padding: 12, 
                                                    background: 'var(--gray-50)', 
                                                    borderRadius: 'var(--r-md)',
                                                    border: '1px solid var(--gray-200)',
                                                    alignItems: 'center'
                                                }}
                                            >
                                                {item.image_url ? (
                                                    <img 
                                                        src={item.image_url} 
                                                        alt={item.name} 
                                                        style={{ width: 64, height: 64, borderRadius: 8, objectFit: 'cover' }} 
                                                    />
                                                ) : (
                                                    <div style={{ width: 64, height: 64, borderRadius: 8, background: 'var(--gray-200)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem' }}>
                                                        🍲
                                                    </div>
                                                )}
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <div style={{ fontWeight: 600, fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                        {item.name}
                                                    </div>
                                                    <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)', marginTop: 2 }}>
                                                        Portion: <strong>{item.quantity} serving</strong> ({item.serving_size_g}g)
                                                    </div>
                                                    <div style={{ display: 'flex', gap: 8, marginTop: 4, fontSize: '0.75rem' }}>
                                                        <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{item.calories} kcal</span>
                                                        <span style={{ color: 'var(--success)', fontWeight: 600 }}>{item.protein_g}g P</span>
                                                        <span style={{ color: 'var(--warning)', fontWeight: 600 }}>{item.carbs_g}g C</span>
                                                    </div>
                                                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--gray-700)', marginTop: 2 }}>
                                                        {item.cost_etb} ETB
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Meal Bottom Stats */}
                                    <div style={{ 
                                        marginTop: 14, 
                                        paddingTop: 10, 
                                        borderTop: '1px dashed var(--gray-200)', 
                                        display: 'flex', 
                                        justifyContent: 'space-between',
                                        fontSize: '0.85rem',
                                        color: 'var(--gray-600)'
                                    }}>
                                        <span>Total Plate Weight: <strong>{meal.summary.weight_g}g</strong> (Satiety: Optimal)</span>
                                        <span>Carbs: <strong>{meal.summary.carbs_g}g</strong> · Fat: <strong>{meal.summary.fat_g}g</strong> · Fiber: <strong>{meal.summary.fiber_g}g</strong></span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {/* Modal: Push Plan to Member Mobile App */}
            {showAssignModal && (
                <div className="modal-overlay" onClick={() => setShowAssignModal(false)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 480, width: '90%', padding: 24, borderRadius: 'var(--r-lg)', background: 'var(--bg-card, #fff)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                            <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700 }}>📲 Push Plan to Member's App</h3>
                            <button className="btn btn-ghost btn-sm" onClick={() => setShowAssignModal(false)}>✕</button>
                        </div>
                        <p style={{ fontSize: '0.88rem', color: 'var(--gray-600)', marginBottom: 20 }}>
                            Directly save this simulated Ethiopian meal plan into the member's profile in the live database. The user will instantly see it on their mobile app.
                        </p>

                        <div className="form-group" style={{ marginBottom: 16 }}>
                            <label className="form-label" style={{ fontWeight: 600 }}>Select Member / Athlete</label>
                            <select 
                                className="form-select"
                                value={assignUserId}
                                onChange={e => setAssignUserId(e.target.value)}
                            >
                                <option value="86aa9553-8c43-4f8b-bb9e-c4217609a1bc">Hamza Adem (+251978787960) — Active</option>
                                {usersList.filter(u => u.user_id !== '86aa9553-8c43-4f8b-bb9e-c4217609a1bc').map(u => (
                                    <option key={u.user_id} value={u.user_id}>
                                        {u.name} ({u.email || u.user_id.slice(0, 8)}) — {u.goal || 'General'}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group" style={{ marginBottom: 24 }}>
                            <label className="form-label" style={{ fontWeight: 600 }}>Target Plan Date</label>
                            <input 
                                type="date"
                                className="form-input"
                                value={assignDate}
                                onChange={e => setAssignDate(e.target.value)}
                            />
                        </div>

                        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                            <button className="btn btn-secondary" onClick={() => setShowAssignModal(false)} disabled={assignLoading}>
                                Cancel
                            </button>
                            <button className="btn btn-primary" onClick={handleAssignPlan} disabled={assignLoading}>
                                {assignLoading ? '⏳ Pushing to Live DB...' : '🚀 Push Plan to App'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
