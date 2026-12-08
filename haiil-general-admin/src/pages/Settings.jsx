import React, { useEffect, useState } from 'react';
import {
  CreditCard, ShieldCheck, AlertTriangle, Utensils, Sun, Moon, Check,
} from 'lucide-react';
import { PageHeader, StatusPill } from '../components/AdminPrimitives';
import { useGlobalState } from '../context/GlobalState';
import { apiRequest } from '../utils/api';

const Settings = ({ theme = 'light', setTheme }) => {
  const { setChapaMode, notify } = useGlobalState();
  const [loading, setLoading] = useState(true);
  const [savingMode, setSavingMode] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingFood, setSavingFood] = useState(false);

  const [state, setState] = useState({
    chapaMode: 'test',
    testKeyConfigured: false,
    liveKeyConfigured: false,
    foodDeliveryEnabled: false,
    foodDeliveryRatePerMeter: '0.05',
    platformFeePercent: '2.5',
    marketplaceDeliveryFee: '100',
    autoApproveVendors: true,
  });

  const loadSettings = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/admin/settings');
      if (data) {
        const mode = data.chapaMode === 'live' ? 'live' : 'test';
        setChapaMode(mode);
        setState({
          chapaMode: mode,
          testKeyConfigured: Boolean(data.testKeyConfigured),
          liveKeyConfigured: Boolean(data.liveKeyConfigured),
          foodDeliveryEnabled: Boolean(data.foodDeliveryEnabled),
          foodDeliveryRatePerMeter: String(data.foodDeliveryRatePerMeter ?? 0.05),
          platformFeePercent: String(data.platformFeePercent ?? 2.5),
          marketplaceDeliveryFee: String(data.marketplaceDeliveryFee ?? 100),
          autoApproveVendors: Boolean(data.autoApproveVendors),
        });
      }
    } catch (err) {
      notify(err.message || 'Failed to load settings', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const switchChapaMode = async (targetMode) => {
    if (savingMode || targetMode === state.chapaMode) return;
    setSavingMode(true);
    try {
      await apiRequest('/admin/settings/CHAPA_MODE', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: targetMode }),
      });
      setState((prev) => ({ ...prev, chapaMode: targetMode }));
      setChapaMode(targetMode);
      window.dispatchEvent(new Event('chapaModeUpdated'));
      notify(
        targetMode === 'live'
          ? 'Chapa switched to Live Mode across Mobile App, Gym OS & Marketplace'
          : 'Chapa switched to Test Mode (sandbox)',
      );
    } catch (err) {
      notify(err.message || 'Could not update Chapa mode', 'error');
    } finally {
      setSavingMode(false);
    }
  };

  const toggleFoodDelivery = async (nextVal) => {
    if (savingFood) return;
    setSavingFood(true);
    try {
      await apiRequest('/admin/settings/FOOD_DELIVERY_ENABLED', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: String(nextVal) }),
      });
      setState((prev) => ({ ...prev, foodDeliveryEnabled: nextVal }));
      notify(
        nextVal
          ? 'Food Delivery enabled in User App'
          : 'Food Delivery disabled (Home Kitchen mode active)',
      );
    } catch (err) {
      notify(err.message || 'Failed to toggle Food Delivery', 'error');
    } finally {
      setSavingFood(false);
    }
  };

  const saveCommerceSettings = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await Promise.all([
        apiRequest('/admin/settings/FOOD_DELIVERY_RATE_PER_METER', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: String(state.foodDeliveryRatePerMeter) }),
        }),
        apiRequest('/admin/settings/PLATFORM_FEE_PERCENT', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: String(state.platformFeePercent) }),
        }),
        apiRequest('/admin/settings/MARKETPLACE_DELIVERY_FEE', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: String(state.marketplaceDeliveryFee) }),
        }),
        apiRequest('/admin/settings/AUTO_APPROVE_VENDORS', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: String(state.autoApproveVendors) }),
        }),
      ]);
      notify('Platform preferences saved');
    } catch (err) {
      notify(err.message || 'Failed to save preferences', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  if (loading) {
    return (
      <div className="center-loading">
        <div className="spinner" />
        <span>Loading settings...</span>
      </div>
    );
  }

  const isLive = state.chapaMode === 'live';

  return (
    <div className="page-wrap" style={{ maxWidth: 880 }}>
      <PageHeader
        title="Ecosystem Settings"
        subtitle="System-wide payment mode, service toggles, commerce fees, and display preferences."
      />

      {/* Chapa Payment Mode */}
      <div className="surface card-pad">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CreditCard size={18} />
              <h2 style={{ fontSize: 16, fontWeight: 700 }}>Chapa Payment Mode</h2>
              <StatusPill status={isLive ? 'Live' : 'Test'} tone={isLive ? 'ok' : 'warn'} />
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              Applies immediately across Mobile App bills & food orders, Gym OS subscriptions, Marketplace checkout, and Affiliate payouts.
            </p>
          </div>

          <div className="seg-tabs">
            <button
              type="button"
              disabled={savingMode}
              className={`seg-tab ${!isLive ? 'active' : ''}`}
              onClick={() => switchChapaMode('test')}
            >
              Test Mode
            </button>
            <button
              type="button"
              disabled={savingMode || !state.liveKeyConfigured}
              className={`seg-tab ${isLive ? 'active' : ''}`}
              onClick={() => switchChapaMode('live')}
            >
              Live Mode
            </button>
          </div>
        </div>

        <div
          style={{
            marginTop: 16,
            padding: '12px 14px',
            borderRadius: 10,
            background: isLive ? 'var(--ok-bg)' : 'var(--warn-bg)',
            color: isLive ? 'var(--ok)' : 'var(--warn)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 12.5,
            fontWeight: 600,
          }}
        >
          {isLive ? <ShieldCheck size={16} /> : <AlertTriangle size={16} />}
          <span>
            {isLive
              ? 'Live Mode active — transactions use real ETB charges via Chapa Live API.'
              : 'Test Mode active — sandbox charges only. No real money is moved.'}
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
          <StatusPill
            status={state.testKeyConfigured ? 'Test Secret Configured' : 'Test Secret Missing'}
            tone={state.testKeyConfigured ? 'ok' : 'danger'}
          />
          <StatusPill
            status={state.liveKeyConfigured ? 'Live Secret Configured' : 'Live Secret Missing'}
            tone={state.liveKeyConfigured ? 'ok' : 'danger'}
          />
        </div>
      </div>

      {/* Food Delivery Service Control */}
      <div className="surface card-pad">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Utensils size={18} />
              <h2 style={{ fontSize: 16, fontWeight: 700 }}>Mobile App Food Delivery</h2>
              <StatusPill
                status={state.foodDeliveryEnabled ? 'Active' : 'Off (Home Kitchen)'}
                tone={state.foodDeliveryEnabled ? 'ok' : 'neutral'}
              />
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              When OFF, all ordering buttons in the mobile app are hidden and members see home cooking instructions instead.
            </p>
          </div>

          <div className="seg-tabs">
            <button
              type="button"
              disabled={savingFood}
              className={`seg-tab ${!state.foodDeliveryEnabled ? 'active' : ''}`}
              onClick={() => toggleFoodDelivery(false)}
            >
              Off · Self Cook
            </button>
            <button
              type="button"
              disabled={savingFood}
              className={`seg-tab ${state.foodDeliveryEnabled ? 'active' : ''}`}
              onClick={() => toggleFoodDelivery(true)}
            >
              On · Delivery
            </button>
          </div>
        </div>
      </div>

      {/* Commerce & Platform Fees */}
      <form onSubmit={saveCommerceSettings} className="surface card-pad">
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Commerce & Marketplace Rules</h2>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 18 }}>
          Configure default commission rates, delivery fees, and vendor onboarding behavior.
        </p>

        <div className="grid-2" style={{ marginBottom: 16 }}>
          <div>
            <label className="field-label">Food Delivery Rate (Birr / meter)</label>
            <input
              type="number"
              step="0.001"
              min="0"
              className="input"
              value={state.foodDeliveryRatePerMeter}
              onChange={(e) => setState((prev) => ({ ...prev, foodDeliveryRatePerMeter: e.target.value }))}
            />
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 6 }}>
              Example: 500m = {Math.round(Number(state.foodDeliveryRatePerMeter || 0) * 500 * 100) / 100} ETB · 1,000m = {Math.round(Number(state.foodDeliveryRatePerMeter || 0) * 1000 * 100) / 100} ETB
            </div>
          </div>
          <div>
            <label className="field-label">Default Platform Fee (%)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              className="input"
              value={state.platformFeePercent}
              onChange={(e) => setState((prev) => ({ ...prev, platformFeePercent: e.target.value }))}
            />
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: 16 }}>
          <div>
            <label className="field-label">Marketplace Delivery Fee (ETB)</label>
            <input
              type="number"
              min="0"
              className="input"
              value={state.marketplaceDeliveryFee}
              onChange={(e) => setState((prev) => ({ ...prev, marketplaceDeliveryFee: e.target.value }))}
            />
          </div>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            cursor: 'pointer',
            padding: '10px 12px',
            borderRadius: 10,
            background: 'var(--bg-subtle)',
            marginBottom: 18,
          }}
        >
          <input
            type="checkbox"
            checked={state.autoApproveVendors}
            onChange={(e) => setState((prev) => ({ ...prev, autoApproveVendors: e.target.checked }))}
            style={{ width: 16, height: 16, accentColor: 'var(--text-primary)' }}
          />
          <span style={{ fontSize: 13.5, fontWeight: 500 }}>Auto-approve new marketplace vendors</span>
        </label>

        <button type="submit" disabled={savingPrefs} className="btn btn-primary">
          <Check size={15} />
          <span>{savingPrefs ? 'Saving...' : 'Save Preferences'}</span>
        </button>
      </form>

      {/* Appearance */}
      {setTheme && (
        <div className="surface card-pad" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>Appearance</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
              Switch Command Center between Light and Dark mode.
            </p>
          </div>
          <div className="seg-tabs">
            <button
              type="button"
              className={`seg-tab ${theme === 'light' ? 'active' : ''}`}
              onClick={() => setTheme('light')}
            >
              <Sun size={14} />
              <span>Light</span>
            </button>
            <button
              type="button"
              className={`seg-tab ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => setTheme('dark')}
            >
              <Moon size={14} />
              <span>Dark</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
