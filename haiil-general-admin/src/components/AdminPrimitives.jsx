import React, { useEffect } from 'react';
import { Search, X, Eye } from 'lucide-react';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="section-header">
      <div>
        <h1 className="section-title">{title}</h1>
        {subtitle && <p className="section-sub">{subtitle}</p>}
      </div>
      {actions && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          {actions}
        </div>
      )}
    </div>
  );
}

export function SegmentedTabs({ tabs, active, onChange }) {
  return (
    <div className="seg-tabs">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = active === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            className={`seg-tab ${isActive ? 'active' : ''}`}
            onClick={() => onChange(tab.key)}
          >
            {Icon && <Icon size={14} />}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MetricCard({ label, value, sub, icon: Icon }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span className="metric-label">{label}</span>
        {Icon && (
          <div className="metric-icon">
            <Icon size={15} />
          </div>
        )}
      </div>
      <div className="metric-value tabular">{value}</div>
      {sub && <div className="metric-sub">{sub}</div>}
    </div>
  );
}

export function StatusPill({ status, tone }) {
  const s = String(status || '').toLowerCase();
  const label = String(status || '—').replace(/_/g, ' ');
  const resolvedTone =
    tone ||
    (s === 'active' || s === 'live' || s === 'paid' || s === 'delivered' || s === 'approved' || s === 'completed' || s === 'online'
      ? 'ok'
      : s === 'pending' || s === 'test' || s === 'preparing' || s === 'processing' || s === 'delivering' || s === 'on_the_way' || s === 'shipped' || s === 'waitlist'
        ? 'warn'
        : s === 'rejected' || s === 'cancelled' || s === 'failed' || s === 'offline' || s === 'suspended' || s === 'expired'
          ? 'danger'
          : 'neutral');
  return (
    <span className={`pill pill-${resolvedTone}`}>
      <span className="pill-dot" />
      {label}
    </span>
  );
}

export function SearchField({ value, onChange, placeholder = 'Search...' }) {
  return (
    <div className="search-wrap">
      <Search size={15} />
      <input
        className="input"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

export function OrderItemsPreview({ items = [], getName, onOpen }) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return <span style={{ color: 'var(--text-tertiary)' }}>—</span>;
  const first = list[0];
  const firstQty = first.quantity || 1;
  const firstName = (getName ? getName(first) : first.foodName || first.name) || 'Item';
  const totalCount = list.reduce((sum, it) => sum + Number(it.quantity || 1), 0);
  const extraLines = list.length - 1;

  return (
    <button
      type="button"
      className="item-preview-btn"
      onClick={(e) => {
        e.stopPropagation();
        onOpen?.();
      }}
      title="Click to inspect full order receipt"
    >
      <span className="item-preview-name">
        {firstQty}× {firstName}
      </span>
      <span className="item-preview-badge">
        {extraLines > 0 ? `+${extraLines}` : `${totalCount}`}
      </span>
      <Eye size={13} style={{ flexShrink: 0, opacity: 0.7 }} />
    </button>
  );
}

export function ModalDialog({ isOpen, onClose, title, subtitle, children, maxWidth = 540 }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-top">
          <div>
            <h3 className="modal-title">{title}</h3>
            {subtitle && <div className="modal-subtitle">{subtitle}</div>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close popup">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-strong)',
        borderRadius: 10,
        padding: '9px 12px',
        boxShadow: 'var(--shadow-sm)',
        fontSize: 12,
      }}
    >
      {label && (
        <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
          {label}
        </div>
      )}
      {payload.map((entry, idx) => (
        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: entry.color || 'var(--text-primary)',
            }}
          />
          <span style={{ color: 'var(--text-secondary)' }}>{entry.name}:</span>
          <span className="tabular" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
            {suffix}
          </span>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, subtitle }) {
  return (
    <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
      {Icon && <Icon size={28} style={{ opacity: 0.45, marginBottom: 10 }} />}
      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>{title}</div>
      {subtitle && <div style={{ fontSize: 13, marginTop: 4 }}>{subtitle}</div>}
    </div>
  );
}
