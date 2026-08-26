import React, { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, Plus, Calendar, Download, CreditCard, Building2, ShoppingBag, Utensils, Cpu } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import { useGlobalState } from '../context/GlobalState';

const formatK = (val) => {
  if (val === 0) return '0';
  if (val < 1000 && val > -1000) return val.toString();
  return (val/1000).toFixed(1).replace(/\.0$/, '') + 'K';
};

const outcomeCategories = [
  { key:'servers', label:'Cloud & Servers', icon: Cpu, color:'#0EA5E9' },
  { key:'salaries', label:'Salaries & Payroll', icon: Building2, color:'#6D28D9' },
  { key:'marketing', label:'Marketing & Ads', icon: TrendingUp, color:'#F59E0B' },
  { key:'logistics', label:'Logistics & Delivery', icon: ShoppingBag, color:'#10B981' },
  { key:'other', label:'Other / Misc', icon: DollarSign, color:'#9CA3AF' },
];

const PremiumTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="premium-tooltip">
      <p className="premium-tooltip-label">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="premium-tooltip-row">
          <span className="premium-tooltip-dot" style={{ background: p.color }} />
          <span className="premium-tooltip-name">{p.name}</span>
          <span className="premium-tooltip-val" style={{ color: p.color }}>{typeof p.value === 'number' ? formatK(p.value) : p.value}</span>
        </div>
      ))}
    </div>
  );
};

const FinancePage = () => {
  const { executeAction } = useGlobalState();
  const [showAddOutcome, setShowAddOutcome] = useState(false);
  const [newOutcome, setNewOutcome] = useState({ category:'servers', description:'', amount:'', recurring:false });
  
  const [dashboardData, setDashboardData] = useState({
    incomeData: [],
    monthlyPL: [],
    outcomes: [],
    currentMonthLabel: 'Unknown'
  });
  const [loading, setLoading] = useState(true);

  const fetchDashboard = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/finance/dashboard`);
      if (res.ok) {
        const data = await res.json();
        setDashboardData(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const addOutcome = async () => {
    if (!newOutcome.description || !newOutcome.amount) return;
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/finance/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newOutcome, amount: Number(newOutcome.amount) })
      });
      setNewOutcome({ category:'servers', description:'', amount:'', recurring:false });
      setShowAddOutcome(false);
      fetchDashboard();
    } catch (e) {
      console.error(e);
    }
  };

  const removeOutcome = async (id) => {
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/finance/expenses/${id}`, { method: 'DELETE' });
      fetchDashboard();
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) return <div style={{ padding: 40, color: 'var(--text-secondary)' }}>Loading financial data...</div>;

  const { incomeData, monthlyPL, outcomes, currentMonthLabel } = dashboardData;

  const currentMonthPL = monthlyPL.find(m => m.m === currentMonthLabel) || { income: 0, outcome: 0 };
  const totalIncome = currentMonthPL.income;
  const totalOutcome = currentMonthPL.outcome;
  const netProfit = totalIncome - totalOutcome;

  const incomeYTD = monthlyPL.reduce((s, m) => s + m.income, 0);
  const outcomeYTD = monthlyPL.reduce((s, m) => s + m.outcome, 0);

  const outcomeByCat = outcomeCategories.map(cat => ({
    ...cat,
    total: outcomes.filter(o => o.category === cat.key).reduce((s, o) => s + o.amount, 0)
  }));

  const allTimeOutcomes = outcomes.reduce((s, o) => s + o.amount, 0);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20, flex:1, overflowY:'auto' }}>
      <div className="page-header" style={{ marginBottom:0 }}>
        <h2 className="page-title">Finance & P&L</h2>
        <div className="page-actions">
          <button className="btn-primary" style={{ background:'var(--bg-hover)', color:'var(--text-primary)' }} onClick={() => executeAction('Export Report', 'Generating finance export...')}><Download size={14} style={{ marginRight:6 }} />Export Report</button>
          <button className="btn-primary" onClick={() => setShowAddOutcome(true)}><Plus size={14} style={{ marginRight:6 }} />Record Outcome</button>
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:14 }}>
        <div className="grad-kpi-card" style={{ background:'linear-gradient(135deg,#10B981,#6EE7B7)' }}>
          <div className="grad-kpi-glow g1" /><div className="grad-kpi-glow g2" />
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', position:'relative', zIndex:1 }}>
            <div className="grad-kpi-icon"><TrendingUp size={18} color="white" /></div>
            <span className="grad-kpi-trend"><ArrowUpRight size={11} />Live</span>
          </div>
          <div style={{ position:'relative', zIndex:1 }}>
            <p className="grad-kpi-label">Total Income ({currentMonthLabel})</p>
            <p className="grad-kpi-value">{formatK(totalIncome)} ETB</p>
            <p className="grad-kpi-sub">Auto-calculated from ecosystem</p>
          </div>
        </div>
        <div className="grad-kpi-card" style={{ background:'linear-gradient(135deg,#EF4444,#FCA5A5)' }}>
          <div className="grad-kpi-glow g1" /><div className="grad-kpi-glow g2" />
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', position:'relative', zIndex:1 }}>
            <div className="grad-kpi-icon"><TrendingDown size={18} color="white" /></div>
          </div>
          <div style={{ position:'relative', zIndex:1 }}>
            <p className="grad-kpi-label">Total Outcomes ({currentMonthLabel})</p>
            <p className="grad-kpi-value">{formatK(totalOutcome)} ETB</p>
            <p className="grad-kpi-sub">{outcomes.length} total recorded expenses</p>
          </div>
        </div>
        <div className="grad-kpi-card" style={{ background: netProfit >= 0 ? 'linear-gradient(135deg,#7C3AED,#A78BFA)' : 'linear-gradient(135deg,#DC2626,#F87171)' }}>
          <div className="grad-kpi-glow g1" /><div className="grad-kpi-glow g2" />
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', position:'relative', zIndex:1 }}>
            <div className="grad-kpi-icon"><DollarSign size={18} color="white" /></div>
            <span className="grad-kpi-trend">{netProfit >= 0 ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}{totalIncome > 0 ? ((netProfit/totalIncome)*100).toFixed(0) : 0}%</span>
          </div>
          <div style={{ position:'relative', zIndex:1 }}>
            <p className="grad-kpi-label">Net Profit ({currentMonthLabel})</p>
            <p className="grad-kpi-value">{netProfit > 0 ? '+' : ''}{formatK(netProfit)} ETB</p>
            <p className="grad-kpi-sub">Margin: {totalIncome > 0 ? ((netProfit/totalIncome)*100).toFixed(1) : 0}%</p>
          </div>
        </div>
        <div className="grad-kpi-card" style={{ background:'linear-gradient(135deg,#0EA5E9,#67E8F9)' }}>
          <div className="grad-kpi-glow g1" /><div className="grad-kpi-glow g2" />
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', position:'relative', zIndex:1 }}>
            <div className="grad-kpi-icon"><CreditCard size={18} color="white" /></div>
          </div>
          <div style={{ position:'relative', zIndex:1 }}>
            <p className="grad-kpi-label">Recurring Expenses</p>
            <p className="grad-kpi-value">{formatK(outcomes.filter(o=>o.recurring).reduce((s,o)=>s+o.amount,0))} ETB</p>
            <p className="grad-kpi-sub">{outcomes.filter(o=>o.recurring).length} recurring items</p>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <div className="card chart-card chart-card-premium accent-multi" style={{ padding:'20px 22px' }}>
          <div className="chart-header-premium">
            <div className="chart-header-left">
              <div className="chart-header-icon" style={{ background:'#7C3AED12', color:'#7C3AED' }}><TrendingUp size={16} /></div>
              <div className="chart-header-text"><h4>Profit & Loss</h4><p>Monthly income vs outcomes</p></div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={monthlyPL} barGap={4} barSize={18} margin={{ top:10, right:10, left:-15, bottom:0 }}>
              <defs>
                <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10B981" stopOpacity={1} /><stop offset="100%" stopColor="#059669" stopOpacity={0.7} /></linearGradient>
                <linearGradient id="outGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#EF4444" stopOpacity={1} /><stop offset="100%" stopColor="#DC2626" stopOpacity={0.7} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.3} />
              <XAxis dataKey="m" tick={{ fontSize:10, fill:'var(--text-secondary)', fontWeight:600 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize:10, fill:'var(--text-secondary)', fontWeight:500 }} axisLine={false} tickLine={false} tickFormatter={v=>formatK(v)} />
              <Tooltip content={<PremiumTooltip />} />
              <Bar dataKey="income" name="Income" fill="url(#incGrad)" radius={[8,8,2,2]} />
              <Bar dataKey="outcome" name="Outcome" fill="url(#outGrad)" radius={[8,8,2,2]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="chart-metrics-strip">
            <div className="chart-metric"><div className="chart-metric-dot" style={{ background:'#10B981' }} /><div><p className="chart-metric-label">Income (5m)</p><p className="chart-metric-value">{formatK(incomeYTD)}</p></div></div>
            <div className="chart-metric"><div className="chart-metric-dot" style={{ background:'#EF4444' }} /><div><p className="chart-metric-label">Outcome (5m)</p><p className="chart-metric-value">{formatK(outcomeYTD)}</p></div></div>
          </div>
        </div>

        <div className="card chart-card chart-card-premium accent-green" style={{ padding:'20px 22px' }}>
          <div className="chart-header-premium">
            <div className="chart-header-left">
              <div className="chart-header-icon" style={{ background:'#10B98112', color:'#10B981' }}><DollarSign size={16} /></div>
              <div className="chart-header-text"><h4>Income Breakdown</h4><p>Revenue sources · last 5 months</p></div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={incomeData} margin={{ top:10, right:10, left:-15, bottom:0 }}>
              <defs>
                {[['gymSubs','#7C3AED'],['marketplace','#10B981'],['foodDelivery','#F59E0B'],['hardware','#0EA5E9']].map(([k,c]) => (
                  <linearGradient key={k} id={`fin${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity={0.3} /><stop offset="100%" stopColor={c} stopOpacity={0.02} /></linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} strokeOpacity={0.3} />
              <XAxis dataKey="m" tick={{ fontSize:10, fill:'var(--text-secondary)', fontWeight:600 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize:10, fill:'var(--text-secondary)', fontWeight:500 }} axisLine={false} tickLine={false} tickFormatter={v=>formatK(v)} />
              <Tooltip content={<PremiumTooltip />} />
              <Area type="monotone" dataKey="gymSubs" name="Gym Subs" stroke="#7C3AED" fill="url(#fingymSubs)" strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="marketplace" name="Marketplace" stroke="#10B981" fill="url(#finmarketplace)" strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="foodDelivery" name="Food Delivery" stroke="#F59E0B" fill="url(#finfoodDelivery)" strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="hardware" name="Hardware" stroke="#0EA5E9" fill="url(#finhardware)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
          <div className="chart-legend-premium">
            {[['#7C3AED','Gym Subs'],['#10B981','Marketplace'],['#F59E0B','Food'],['#0EA5E9','Hardware']].map(([c,l]) => (
              <span key={l} className="legend-item-premium"><span className="legend-dot-premium" style={{ background:c }} />{l}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Outcome by Category */}
      <div className="card" style={{ padding:'18px 20px' }}>
        <h4 style={{ fontSize:13, fontWeight:700, marginBottom:14 }}>All-Time Outcome by Category</h4>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:12 }}>
          {outcomeByCat.map(cat => {
            const Icon = cat.icon;
            return (
              <div key={cat.key} style={{ padding:'14px 16px', borderRadius:14, border:'1px solid var(--border-color)', background:'var(--bg-card)' }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
                  <div style={{ width:28, height:28, borderRadius:8, background:`${cat.color}14`, display:'flex', alignItems:'center', justifyContent:'center' }}><Icon size={14} color={cat.color} /></div>
                  <span style={{ fontSize:11, fontWeight:600, color:'var(--text-secondary)' }}>{cat.label}</span>
                </div>
                <p style={{ fontSize:18, fontWeight:800, fontFamily:"'Outfit','Inter',sans-serif", color:'var(--text-primary)' }}>{formatK(cat.total)}</p>
                <div style={{ height:4, borderRadius:2, background:'var(--border-color)', marginTop:8, overflow:'hidden' }}>
                  <div style={{ height:'100%', borderRadius:2, background:cat.color, width: allTimeOutcomes > 0 ? `${Math.min((cat.total/allTimeOutcomes)*100,100)}%` : '0%', transition:'width 0.8s ease' }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Outcomes Ledger */}
      <div className="card" style={{ padding:'18px 20px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
          <h4 style={{ fontSize:13, fontWeight:700 }}>Recorded Outcomes</h4>
          <button className="btn-primary" style={{ fontSize:12, padding:'8px 16px' }} onClick={() => setShowAddOutcome(true)}><Plus size={12} style={{ marginRight:4 }} />Add</button>
        </div>

        {/* Add Outcome Inline Form */}
        {showAddOutcome && (
          <div style={{ padding:16, background:'var(--bg-hover)', borderRadius:14, marginBottom:14, border:'1px solid var(--border-color)' }}>
            <div style={{ display:'grid', gridTemplateColumns:'180px 1fr 140px auto', gap:10, alignItems:'end' }}>
              <div className="form-group" style={{ marginBottom:0 }}>
                <label style={{ fontSize:11 }}>Category</label>
                <select value={newOutcome.category} onChange={e => setNewOutcome({...newOutcome, category:e.target.value})} style={{ padding:8, borderRadius:8, border:'1px solid var(--border-color)', background:'var(--bg-card)', color:'var(--text-primary)', fontSize:12 }}>
                  {outcomeCategories.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              </div>
              <div className="form-group" style={{ marginBottom:0 }}>
                <label style={{ fontSize:11 }}>Description</label>
                <input placeholder="e.g. AWS Monthly billing" value={newOutcome.description} onChange={e => setNewOutcome({...newOutcome, description:e.target.value})} style={{ padding:8, fontSize:12 }} />
              </div>
              <div className="form-group" style={{ marginBottom:0 }}>
                <label style={{ fontSize:11 }}>Amount (ETB)</label>
                <input type="number" placeholder="0" value={newOutcome.amount} onChange={e => setNewOutcome({...newOutcome, amount:e.target.value})} style={{ padding:8, fontSize:12 }} />
              </div>
              <div style={{ display:'flex', gap:6 }}>
                <button className="btn-primary" style={{ fontSize:11, padding:'8px 14px' }} onClick={addOutcome}>Save</button>
                <button className="btn-secondary" style={{ fontSize:11, padding:'8px 12px' }} onClick={() => setShowAddOutcome(false)}>Cancel</button>
              </div>
            </div>
            <label style={{ display:'flex', alignItems:'center', gap:6, fontSize:12, color:'var(--text-secondary)', marginTop:8, cursor:'pointer' }}>
              <input type="checkbox" checked={newOutcome.recurring} onChange={e => setNewOutcome({...newOutcome, recurring:e.target.checked})} /> Recurring expense
            </label>
          </div>
        )}

        <table className="admin-table" style={{ marginTop:0 }}>
          <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount (ETB)</th><th>Type</th><th></th></tr></thead>
          <tbody>
            {outcomes.length === 0 && (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '30px', color: 'var(--text-secondary)' }}>
                  No recorded outcomes found. Click "Add" to create one.
                </td>
              </tr>
            )}
            {outcomes.map(o => {
              const cat = outcomeCategories.find(c => c.key === o.category);
              const Icon = cat?.icon || DollarSign;
              return (
                <tr key={o.id}>
                  <td style={{ fontSize:12, color:'var(--text-secondary)' }}>{new Date(o.createdAt).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' })}</td>
                  <td><div style={{ display:'flex', alignItems:'center', gap:8 }}><div style={{ width:24, height:24, borderRadius:6, background:`${cat?.color || '#9CA3AF'}14`, display:'flex', alignItems:'center', justifyContent:'center' }}><Icon size={12} color={cat?.color} /></div><span style={{ fontSize:12, fontWeight:600 }}>{cat?.label}</span></div></td>
                  <td style={{ fontSize:12 }}>{o.description}</td>
                  <td style={{ fontWeight:700, color:'#EF4444', fontSize:13 }}>-{o.amount.toLocaleString()}</td>
                  <td>{o.recurring ? <span style={{ fontSize:10, fontWeight:700, padding:'2px 8px', borderRadius:8, background:'#0EA5E918', color:'#0EA5E9' }}>Recurring</span> : <span style={{ fontSize:10, fontWeight:700, padding:'2px 8px', borderRadius:8, background:'var(--bg-hover)', color:'var(--text-secondary)' }}>One-time</span>}</td>
                  <td><button className="action-btn" onClick={() => removeOutcome(o.id)} title="Remove" style={{ color:'#EF4444' }}>×</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default FinancePage;
