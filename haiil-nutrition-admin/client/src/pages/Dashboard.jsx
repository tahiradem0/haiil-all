import { useState, useEffect } from 'react';
import { api } from '../api';

export default function Dashboard() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.getStats().then(s => { setStats(s); setLoading(false); }).catch(() => setLoading(false));
    }, []);

    if (loading) return <div className="page-loading"><div className="spinner"></div></div>;

    const cards = [
        { label: 'Total Foods', value: stats?.totalFoods || 0, icon: '🍗', cls: 'purple' },
        { label: 'Categories', value: stats?.totalCategories || 0, icon: '📁', cls: 'blue' },
        { label: 'Recipes', value: stats?.totalRecipes || 0, icon: '📖', cls: 'green' },
        { label: 'Allergens', value: stats?.totalAllergens || 0, icon: '⚠️', cls: 'orange' },
        { label: 'Tags', value: stats?.totalTags || 0, icon: '🏷️', cls: 'purple' },
        { label: 'Meal Types', value: stats?.totalMealTypes || 0, icon: '🍽️', cls: 'blue' },
    ];

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Dashboard</h1>
                    <p className="page-subtitle">Overview of your nutrition database</p>
                </div>
            </div>
            <div className="stats-grid">
                {cards.map(c => (
                    <div key={c.label} className="stat-card">
                        <div className={`stat-icon ${c.cls}`}>{c.icon}</div>
                        <div className="stat-value">{c.value}</div>
                        <div className="stat-label">{c.label}</div>
                    </div>
                ))}
            </div>
            <div className="card">
                <div className="card-header"><span className="card-title">Recent Foods</span></div>
                <div className="card-body">
                    {stats?.recentFoods?.length > 0 ? (
                        <div className="data-table-wrap">
                            <table className="data-table">
                                <thead><tr><th>Name</th><th>Type</th><th>Added</th></tr></thead>
                                <tbody>
                                    {stats.recentFoods.map(f => (
                                        <tr key={f.food_id}>
                                            <td>
                                                <div className="food-name-cell">
                                                    {f.image_url ? <img className="food-thumb" src={f.image_url} alt="" /> :
                                                        <div className="food-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px' }}>🍽️</div>}
                                                    <span className="food-name">{f.name}</span>
                                                </div>
                                            </td>
                                            <td><span className="badge badge-accent">{f.food_type}</span></td>
                                            <td>{new Date(f.created_at).toLocaleDateString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="empty-state">
                            <div className="empty-state-icon">🍽️</div>
                            <div className="empty-state-text">No foods yet</div>
                            <div className="empty-state-hint">Start by adding your first food item</div>
                        </div>
                    )}
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginTop: '24px' }}>
                <div className="card">
                    <div className="card-header"><span className="card-title">Top Protein Sources</span></div>
                    <div className="card-body" style={{ padding: '0' }}>
                        {stats?.topProtein?.length > 0 ? (
                            <table className="data-table">
                                <thead><tr><th>Food Name</th><th>Protein (g)</th></tr></thead>
                                <tbody>
                                    {stats.topProtein.map((p, i) => (
                                        <tr key={i}>
                                            <td style={{ fontWeight: 600 }}>{p.name}</td>
                                            <td><span className="badge badge-success">{p.protein_g}g</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="empty-state" style={{ padding: '30px 20px' }}>
                                <div className="empty-state-text">No data available</div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="card">
                    <div className="card-header"><span className="card-title">Foods by Type</span></div>
                    <div className="card-body" style={{ padding: '0' }}>
                        {stats?.foodsByType?.length > 0 ? (
                            <table className="data-table">
                                <thead><tr><th>Type</th><th>Count</th></tr></thead>
                                <tbody>
                                    {stats.foodsByType.map((t, i) => (
                                        <tr key={i}>
                                            <td style={{ textTransform: 'capitalize' }}>{t.food_type}</td>
                                            <td><span className="badge badge-info">{t.count} items</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="empty-state" style={{ padding: '30px 20px' }}>
                                <div className="empty-state-text">No data available</div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
