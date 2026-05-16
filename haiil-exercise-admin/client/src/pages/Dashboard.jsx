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
        { label: 'Total Exercises', value: stats?.totalExercises || 0, icon: '🏋️', cls: 'purple' },
        { label: 'Categories', value: stats?.totalCategories || 0, icon: '💪', cls: 'blue' },
        { label: 'Bodyweight', value: stats?.totalBodyweight || 0, icon: '🤸', cls: 'green' },
        { label: 'Equipment', value: stats?.totalEquipment || 0, icon: '⚙️', cls: 'orange' },
    ];

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Dashboard</h1>
                    <p className="page-subtitle">Overview of your exercise database</p>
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
                <div className="card-header"><span className="card-title">Recent Exercises</span></div>
                <div className="card-body">
                    {stats?.recentExercises?.length > 0 ? (
                        <div className="data-table-wrap">
                            <table className="data-table">
                                <thead><tr><th>Name</th><th>Category</th><th>Type</th><th>Added</th></tr></thead>
                                <tbody>
                                    {stats.recentExercises.map(e => (
                                        <tr key={e.exercise_id}>
                                            <td>
                                                <div className="food-name-cell">
                                                    {e.thumbnail_url ? <img className="food-thumb" src={e.thumbnail_url} alt="" /> :
                                                        <div className="food-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px' }}>🏋️</div>}
                                                    <span className="food-name">{e.name}</span>
                                                </div>
                                            </td>
                                            <td><span className="badge badge-accent">{e.category_icon} {e.category_name || 'Uncategorized'}</span></td>
                                            <td><span className="badge badge-info">{e.tracking_type}</span></td>
                                            <td>{new Date(e.created_at).toLocaleDateString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="empty-state">
                            <div className="empty-state-icon">🏋️</div>
                            <div className="empty-state-text">No exercises yet</div>
                            <div className="empty-state-hint">Start by adding your first exercise</div>
                        </div>
                    )}
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginTop: '24px' }}>
                <div className="card">
                    <div className="card-header"><span className="card-title">Top Effectiveness</span></div>
                    <div className="card-body" style={{ padding: '0' }}>
                        {stats?.topEffectiveness?.length > 0 ? (
                            <table className="data-table">
                                <thead><tr><th>Exercise</th><th>Score</th></tr></thead>
                                <tbody>
                                    {stats.topEffectiveness.map((e, i) => (
                                        <tr key={i}>
                                            <td style={{ fontWeight: 600 }}>{e.name}</td>
                                            <td><span className="badge badge-success">{e.effectiveness_score}/100</span></td>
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
                    <div className="card-header"><span className="card-title">Exercises by Category</span></div>
                    <div className="card-body" style={{ padding: '0' }}>
                        {stats?.exercisesByCategory?.length > 0 ? (
                            <table className="data-table">
                                <thead><tr><th>Category</th><th>Count</th></tr></thead>
                                <tbody>
                                    {stats.exercisesByCategory.map((c, i) => (
                                        <tr key={i}>
                                            <td>{c.icon} {c.category_name}</td>
                                            <td><span className="badge badge-info">{c.count} exercises</span></td>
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
