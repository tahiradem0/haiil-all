import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2, Users, DollarSign, ShoppingBag, Package,
  Utensils, CreditCard, ArrowRight,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, ResponsiveContainer,
  Tooltip, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell,
} from 'recharts';
import {
  MetricCard, StatusPill, ChartTooltip, EmptyState,
} from './AdminPrimitives';
import { useGlobalState } from '../context/GlobalState';
import { API_BASE, formatNumber } from '../utils/api';

const Dashboard = () => {
  const navigate = useNavigate();
  const { chapaMode } = useGlobalState();
  const [data, setData] = useState(null);
  const [foodEnabled, setFoodEnabled] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/admin/dashboard`)
      .then((res) => (res.ok ? res.json() : null))
      .then((res) => setData(res))
      .catch(console.error);

    fetch(`${API_BASE}/nutrition/orders/availability`)
      .then((res) => (res.ok ? res.json() : null))
      .then((res) => setFoodEnabled(Boolean(res?.enabled)))
      .catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="center-loading">
        <div className="spinner" />
        <span>Loading overview...</span>
      </div>
    );
  }

  const {
    activeGyms = 0,
    totalGyms = 0,
    totalAppUsers = 0,
    mrr = 0,
    gmv = 0,
    orders = 0,
    deliveryCenters = 0,
    foodOrders = 0,
    charts = {},
  } = data;

  const {
    apiUsage = [],
    revenueFlow = [],
    marketPie = [],
    activeNow = [],
    recentTx = [],
  } = charts;

  const weeklyIncome = revenueFlow.reduce((s, r) => s + Number(r.income || 0), 0);
  const weeklyOutcome = revenueFlow.reduce((s, r) => s + Number(r.outcome || 0), 0);

  return (
    <div className="page-wrap">
      {/* Live Gateway & Service Strip */}
      <div
        className="surface"
        style={{
          padding: '14px 20px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CreditCard size={15} color="var(--text-secondary)" />
            <span style={{ fontSize: 13, fontWeight: 600 }}>Chapa Gateway</span>
            <StatusPill
              status={chapaMode === 'live' ? 'Live Mode' : 'Test Mode'}
              tone={chapaMode === 'live' ? 'ok' : 'warn'}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Utensils size={15} color="var(--text-secondary)" />
            <span style={{ fontSize: 13, fontWeight: 600 }}>Food Delivery</span>
            <StatusPill
              status={foodEnabled ? 'Active' : 'Off (Home Kitchen)'}
              tone={foodEnabled ? 'ok' : 'neutral'}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/food-delivery')}>
            Food Controls
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/settings')}>
            <span>Payment Settings</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="metrics-grid">
        <MetricCard
          label="Active Gyms"
          value={formatNumber(activeGyms)}
          sub={`${formatNumber(totalGyms)} total onboarded`}
          icon={Building2}
        />
        <MetricCard
          label="App Members"
          value={formatNumber(totalAppUsers)}
          sub="Registered Haiil mobile users"
          icon={Users}
        />
        <MetricCard
          label="Haiil MRR"
          value={`${formatNumber(mrr)} ETB`}
          sub="Monthly recurring revenue"
          icon={DollarSign}
        />
        <MetricCard
          label="Marketplace GMV"
          value={`${formatNumber(gmv)} ETB`}
          sub={`${formatNumber(orders)} marketplace orders`}
          icon={ShoppingBag}
        />
        <MetricCard
          label="Food Delivery Orders"
          value={formatNumber(foodOrders)}
          sub={`${formatNumber(deliveryCenters)} active center(s)`}
          icon={Package}
        />
      </div>

      {/* Primary Charts */}
      <div className="grid-2">
        <div className="surface card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Ecosystem Traffic</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Requests across Gym OS, Mobile App, and Market</div>
            </div>
            <StatusPill status="Live" tone="ok" />
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={apiUsage} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="h" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="app" name="Mobile App" stroke="#16a34a" fill="rgba(22,163,74,0.08)" strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="gym" name="Gym OS" stroke="var(--text-primary)" fill="rgba(128,128,128,0.08)" strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="market" name="Marketplace" stroke="#d97706" fill="rgba(217,119,6,0.06)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="surface card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Weekly Cash Flow</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Inflow {formatNumber(weeklyIncome)} ETB · Outflow {formatNumber(weeklyOutcome)} ETB
              </div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={revenueFlow} barGap={4} barSize={14} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip suffix=" ETB" />} />
              <Bar dataKey="income" name="Income" fill="#16a34a" radius={[5, 5, 0, 0]} />
              <Bar dataKey="outcome" name="Expense" fill="var(--text-tertiary)" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Occupancy, Marketplace Breakdown & Recent Transactions */}
      <div className="grid-chart-aside">
        <div className="surface card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Recent Ledger</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Latest ecosystem transactions</div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/finance')}>
              Open Finance
            </button>
          </div>
          {recentTx.length === 0 ? (
            <EmptyState icon={DollarSign} title="No transactions yet" subtitle="Completed Chapa payments will appear here." />
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Type</th>
                    <th>Party</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTx.map((tx) => (
                    <tr key={tx.id}>
                      <td className="tabular" style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-secondary)' }}>
                        {tx.id}
                      </td>
                      <td style={{ fontWeight: 500 }}>{tx.type}</td>
                      <td>{tx.user}</td>
                      <td
                        className="tabular"
                        style={{
                          fontWeight: 600,
                          color: String(tx.amount).startsWith('+')
                            ? 'var(--ok)'
                            : String(tx.amount).startsWith('-')
                              ? 'var(--danger)'
                              : 'var(--text-primary)',
                        }}
                      >
                        {tx.amount}
                      </td>
                      <td><StatusPill status={tx.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="surface card-pad">
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Live Gym Occupancy</div>
            {activeNow.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>No checked-in gym activity recorded.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {activeNow.map((g) => {
                  const pct = g.capacity ? Math.min(100, Math.round((g.users / g.capacity) * 100)) : 0;
                  return (
                    <div key={g.gym}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 5 }}>
                        <span style={{ fontWeight: 600 }}>{g.gym}</span>
                        <span className="tabular" style={{ color: 'var(--text-secondary)' }}>
                          {g.users}/{g.capacity} ({pct}%)
                        </span>
                      </div>
                      <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            background: pct > 80 ? 'var(--danger)' : 'var(--accent-bg)',
                            borderRadius: 999,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="surface card-pad">
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Marketplace Category Mix</div>
            <ResponsiveContainer width="100%" height={140}>
              <PieChart>
                <Pie data={marketPie} cx="50%" cy="50%" innerRadius={36} outerRadius={56} dataKey="value" stroke="none" paddingAngle={2}>
                  {marketPie.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip suffix="%" />} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 6 }}>
              {marketPie.map((d) => (
                <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: d.color }} />
                    {d.name}
                  </span>
                  <span className="tabular" style={{ fontWeight: 600 }}>{d.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
