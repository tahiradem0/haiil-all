import React, { useCallback, useEffect, useState } from 'react';
import {
  DollarSign, TrendingUp, TrendingDown, Receipt, Plus, Trash2, Download,
} from 'lucide-react';
import {
  BarChart, Bar, AreaChart, Area, ResponsiveContainer,
  Tooltip, XAxis, YAxis, CartesianGrid,
} from 'recharts';
import {
  PageHeader, SegmentedTabs, MetricCard, StatusPill, SearchField, EmptyState, ChartTooltip,
} from '../components/AdminPrimitives';
import { useGlobalState } from '../context/GlobalState';
import { apiRequest, formatNumber } from '../utils/api';

const EXPENSE_CATEGORIES = [
  { key: 'servers', label: 'Cloud & API' },
  { key: 'salaries', label: 'Team & Payroll' },
  { key: 'marketing', label: 'Marketing' },
  { key: 'operations', label: 'Operations' },
  { key: 'equipment', label: 'Equipment' },
];

const FinancePage = ({ initialTab = 'overview' }) => {
  const { notify } = useGlobalState();
  const [tab, setTab] = useState(initialTab);
  const [dash, setDash] = useState(null);
  const [invData, setInvData] = useState({ invoices: [], metrics: {} });
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newExp, setNewExp] = useState({ category: 'servers', description: '', amount: '', recurring: false });

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadFinance = useCallback(async () => {
    try {
      const [d, inv] = await Promise.all([
        apiRequest('/finance/dashboard'),
        apiRequest('/finance/invoices').catch(() => ({ invoices: [], metrics: {} })),
      ]);
      setDash(d);
      setInvData(inv || { invoices: [], metrics: {} });
    } catch (err) {
      notify(err.message || 'Failed to load finance data', 'error');
    }
  }, [notify]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const addExpense = async (e) => {
    e.preventDefault();
    if (!newExp.description.trim() || !newExp.amount) return;
    try {
      await apiRequest('/finance/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newExp, amount: Number(newExp.amount) }),
      });
      setNewExp({ category: 'servers', description: '', amount: '', recurring: false });
      setShowAdd(false);
      notify('Expense recorded');
      loadFinance();
    } catch (err) {
      notify(err.message || 'Failed to add expense', 'error');
    }
  };

  const removeExpense = async (id) => {
    try {
      await apiRequest(`/finance/expenses/${id}`, { method: 'DELETE' });
      notify('Expense deleted');
      loadFinance();
    } catch (err) {
      notify(err.message || 'Failed to delete expense', 'error');
    }
  };

  const exportCsv = () => {
    const invoices = invData.invoices || [];
    const header = 'ID,Date,User,Recipient,Type,Amount,Status\n';
    const rows = invoices
      .map((i) => `"${i.id}","${i.date || ''}","${i.user || ''}","${i.recipient || ''}","${i.type || ''}","${i.amount || 0}","${i.status || ''}"`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `haiil-invoices-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Invoices exported to CSV');
  };

  if (!dash) {
    return (
      <div className="center-loading">
        <div className="spinner" />
        <span>Loading Finance...</span>
      </div>
    );
  }

  const { incomeData = [], monthlyPL = [], outcomes = [], currentMonthLabel = 'Current' } = dash;
  const curPL = monthlyPL.find((m) => m.m === currentMonthLabel) || { income: 0, outcome: 0 };
  const netProfit = (curPL.income || 0) - (curPL.outcome || 0);
  const invoices = invData.invoices || [];
  const filteredInvoices = invoices.filter((i) => {
    const q = search.toLowerCase();
    return (
      !q ||
      String(i.id || '').toLowerCase().includes(q) ||
      String(i.user || '').toLowerCase().includes(q) ||
      String(i.recipient || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="page-wrap">
      <PageHeader
        title="Finance & Invoices"
        subtitle="Revenue streams, operating expenses, profit & loss, and Chapa invoice tracking."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv}>
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={() => { setTab('overview'); setShowAdd((s) => !s); }}>
              <Plus size={14} />
              <span>Record Expense</span>
            </button>
          </>
        }
      />

      <div className="metrics-grid">
        <MetricCard label={`Income (${currentMonthLabel})`} value={`${formatNumber(curPL.income)} ETB`} icon={TrendingUp} />
        <MetricCard label={`Expenses (${currentMonthLabel})`} value={`${formatNumber(curPL.outcome)} ETB`} sub={`${outcomes.length} logged items`} icon={TrendingDown} />
        <MetricCard
          label={`Net Profit (${currentMonthLabel})`}
          value={`${netProfit >= 0 ? '+' : ''}${formatNumber(netProfit)} ETB`}
          sub={`Margin ${curPL.income > 0 ? Math.round((netProfit / curPL.income) * 100) : 0}%`}
          icon={DollarSign}
        />
        <MetricCard label="Invoices Generated" value={formatNumber(invData.metrics?.generated || invoices.length)} sub={`${formatNumber(invData.metrics?.processedToday || 0)} ETB today`} icon={Receipt} />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <SegmentedTabs
          active={tab}
          onChange={setTab}
          tabs={[
            { key: 'overview', label: 'P&L & Expenses', icon: DollarSign },
            { key: 'invoices', label: `Invoices (${invoices.length})`, icon: Receipt },
          ]}
        />
        {tab === 'invoices' && (
          <SearchField value={search} onChange={setSearch} placeholder="Search invoice ID, user, recipient..." />
        )}
      </div>

      {tab === 'overview' && (
        <>
          <div className="grid-2">
            <div className="surface card-pad">
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Monthly Profit & Loss</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>Income vs Operating Expenses (ETB)</div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={monthlyPL} barGap={4} barSize={16} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="m" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip suffix=" ETB" />} />
                  <Bar dataKey="income" name="Income" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outcome" name="Expense" fill="var(--text-tertiary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="surface card-pad">
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Revenue Breakdown</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>Subscriptions, Marketplace, and Food Delivery</div>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={incomeData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="m" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip suffix=" ETB" />} />
                  <Area type="monotone" dataKey="gymSubs" name="Gym Subs" stroke="var(--text-primary)" fill="var(--bg-hover)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="marketplace" name="Marketplace" stroke="#16a34a" fill="rgba(22,163,74,0.08)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="foodDelivery" name="Food" stroke="#d97706" fill="rgba(217,119,6,0.06)" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {showAdd && (
            <form onSubmit={addExpense} className="surface card-pad">
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 14 }}>New Operating Expense</div>
              <div className="metrics-grid" style={{ gridTemplateColumns: '1fr 2fr 1fr' }}>
                <div>
                  <label className="field-label">Category</label>
                  <select className="input" value={newExp.category} onChange={(e) => setNewExp({ ...newExp, category: e.target.value })}>
                    {EXPENSE_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label">Description *</label>
                  <input className="input" value={newExp.description} onChange={(e) => setNewExp({ ...newExp, description: e.target.value })} placeholder="e.g. Render Cloud Hosting" required />
                </div>
                <div>
                  <label className="field-label">Amount (ETB) *</label>
                  <input type="number" min="0" className="input" value={newExp.amount} onChange={(e) => setNewExp({ ...newExp, amount: e.target.value })} required />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                  <input type="checkbox" checked={newExp.recurring} onChange={(e) => setNewExp({ ...newExp, recurring: e.target.checked })} />
                  <span>Recurring monthly expense</span>
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAdd(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary btn-sm">Save Expense</button>
                </div>
              </div>
            </form>
          )}

          <div className="surface card-pad">
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Expense Ledger</div>
            {outcomes.length === 0 ? (
              <EmptyState icon={DollarSign} title="No expenses recorded" />
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr><th>Date</th><th>Category</th><th>Description</th><th>Type</th><th>Amount</th><th></th></tr>
                  </thead>
                  <tbody>
                    {outcomes.map((o) => {
                      const cat = EXPENSE_CATEGORIES.find((c) => c.key === o.category)?.label || o.category;
                      return (
                        <tr key={o.id}>
                          <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{new Date(o.createdAt).toLocaleDateString()}</td>
                          <td><StatusPill status={cat} tone="neutral" /></td>
                          <td style={{ fontWeight: 500 }}>{o.description}</td>
                          <td><StatusPill status={o.recurring ? 'Recurring' : 'One-time'} tone={o.recurring ? 'info' : 'neutral'} /></td>
                          <td className="tabular" style={{ fontWeight: 600, color: 'var(--danger)' }}>-{formatNumber(o.amount)} ETB</td>
                          <td>
                            <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={() => removeExpense(o.id)}>
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'invoices' && (
        <div className="surface card-pad">
          {filteredInvoices.length === 0 ? (
            <EmptyState icon={Receipt} title="No invoices found" />
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr><th>Invoice ID</th><th>Date</th><th>User</th><th>Recipient</th><th>Type</th><th>Amount</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {filteredInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-secondary)' }}>{inv.id}</td>
                      <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{inv.date || '—'}</td>
                      <td style={{ fontWeight: 600 }}>{inv.user}</td>
                      <td>{inv.recipient}</td>
                      <td><StatusPill status={inv.type} tone="neutral" /></td>
                      <td className="tabular" style={{ fontWeight: 600 }}>{formatNumber(inv.amount)} ETB</td>
                      <td><StatusPill status={inv.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FinancePage;
