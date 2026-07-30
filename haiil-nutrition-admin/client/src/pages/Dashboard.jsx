import { useState, useEffect } from 'react';
import { api } from '../api';

export default function Dashboard() {
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.getAnalytics()
            .then(data => { setAnalytics(data); setLoading(false); })
            .catch(() => setLoading(false));
    }, []);

    if (loading) return <div className="page-loading"><div className="spinner"></div></div>;
    if (!analytics) return <div className="error-boundary">Failed to load analytics</div>;

    const { overview, macroAverages, topProtein, topCalories, dataCompleteness, cultures, categories } = analytics;

    // Macro Chart Calculations
    const totalMacros = parseFloat(macroAverages.avg_protein) + parseFloat(macroAverages.avg_carbs) + parseFloat(macroAverages.avg_fat) || 1;
    const proteinPct = Math.round((parseFloat(macroAverages.avg_protein) / totalMacros) * 100);
    const carbsPct = Math.round((parseFloat(macroAverages.avg_carbs) / totalMacros) * 100);
    const fatPct = Math.round((parseFloat(macroAverages.avg_fat) / totalMacros) * 100);
    
    // Conic gradient string
    const conicGradient = `conic-gradient(
        var(--danger) 0% ${proteinPct}%, 
        var(--warning) ${proteinPct}% ${proteinPct + carbsPct}%, 
        var(--info) ${proteinPct + carbsPct}% 100%
    )`;

    // Calculate max values for bar charts
    const maxProtein = Math.max(...topProtein.map(f => parseFloat(f.protein_g)), 1);
    const maxCals = Math.max(...topCalories.map(f => parseFloat(f.calories_kcal)), 1);
    
    // Calculate completeness
    const completenessPct = overview.totalFoods > 0 ? Math.round((parseInt(dataCompleteness.has_macros) / overview.totalFoods) * 100) : 0;

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Advanced Analytics</h1>
                    <p className="page-subtitle">Deep dive into the nutritional composition of your database.</p>
                </div>
            </div>

            {/* Hero Stats */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon purple">🍗</div>
                    <div className="stat-value">{overview.totalFoods}</div>
                    <div className="stat-label">Total Raw Foods</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon green">👨‍🍳</div>
                    <div className="stat-value">{overview.totalRecipes}</div>
                    <div className="stat-label">Total Recipes</div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon blue">✅</div>
                    <div className="stat-value">{completenessPct}%</div>
                    <div className="stat-label">Data Completeness</div>
                    <div className="progress-bar-container" style={{ marginTop: '12px' }}>
                        <div className="progress-bar-fill" style={{ width: `${completenessPct}%` }}></div>
                    </div>
                </div>
            </div>

            <div className="grid" style={{ gridTemplateColumns: '1fr 2fr', marginTop: '24px' }}>
                {/* Macro Donut Chart */}
                <div className="card">
                    <div className="card-header"><span className="card-title">Average Macro Distribution</span></div>
                    <div className="card-body">
                        <div className="donut-chart-container">
                            <div className="donut-chart" style={{ background: conicGradient }}>
                                <div className="donut-hole">
                                    <div className="donut-label">Total Avg</div>
                                    <div className="donut-value">100g</div>
                                </div>
                            </div>
                        </div>
                        <div className="chart-legend">
                            <div className="legend-item">
                                <div className="legend-color" style={{ background: 'var(--danger)' }}></div>
                                <span>Protein ({proteinPct}%)</span>
                            </div>
                            <div className="legend-item">
                                <div className="legend-color" style={{ background: 'var(--warning)' }}></div>
                                <span>Carbs ({carbsPct}%)</span>
                            </div>
                            <div className="legend-item">
                                <div className="legend-color" style={{ background: 'var(--info)' }}></div>
                                <span>Fat ({fatPct}%)</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Top Protein Bar Chart */}
                <div className="card">
                    <div className="card-header"><span className="card-title">Top 10 Protein Sources (per 100g)</span></div>
                    <div className="card-body">
                        {topProtein.map((item, idx) => {
                            const width = Math.max((parseFloat(item.protein_g) / maxProtein) * 100, 2);
                            return (
                                <div key={idx} className="bar-chart-row">
                                    <div className="bar-chart-label" title={item.name}>{item.name}</div>
                                    <div className="bar-chart-track">
                                        <div className="bar-chart-fill" style={{ width: `${width}%`, background: 'var(--danger)' }}>
                                            {item.protein_g}g
                                        </div>
                                    </div>
                                    <div className="bar-chart-value-right" style={{ width: '60px', textAlign: 'right' }}>
                                        {Math.round(item.calories_kcal)} kcal
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="grid" style={{ gridTemplateColumns: '2fr 1fr', marginTop: '24px' }}>
                {/* Highest Calorie Foods */}
                <div className="card">
                    <div className="card-header"><span className="card-title">Highest Calorie Foods (per 100g)</span></div>
                    <div className="card-body">
                        {topCalories.map((item, idx) => {
                            const width = Math.max((parseFloat(item.calories_kcal) / maxCals) * 100, 2);
                            return (
                                <div key={idx} className="bar-chart-row">
                                    <div className="bar-chart-label" title={item.name}>{item.name}</div>
                                    <div className="bar-chart-track">
                                        <div className="bar-chart-fill" style={{ width: `${width}%`, background: 'var(--warning)' }}>
                                            {Math.round(item.calories_kcal)} kcal
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Database Breakdown */}
                <div className="card">
                    <div className="card-header"><span className="card-title">Culture Breakdown</span></div>
                    <div className="card-body" style={{ padding: 0 }}>
                        <table className="data-table">
                            <tbody>
                                {cultures.map((c, i) => (
                                    <tr key={i}>
                                        <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{c.food_culture}</td>
                                        <td><span className="badge badge-accent">{c.count}</span></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    
                    <div className="card-header" style={{ marginTop: '16px', borderTop: '1px solid var(--border)' }}>
                        <span className="card-title">Top Categories</span>
                    </div>
                    <div className="card-body" style={{ padding: 0 }}>
                        <table className="data-table">
                            <tbody>
                                {categories.slice(0, 5).map((c, i) => (
                                    <tr key={i}>
                                        <td style={{ fontWeight: 600 }}>{c.name || 'Uncategorized'}</td>
                                        <td><span className="badge badge-info">{c.count}</span></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
