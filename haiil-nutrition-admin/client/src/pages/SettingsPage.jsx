import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../App';

export default function SettingsPage() {
  const [runTime, setRunTime] = useState('18:00');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const toast = useToast();

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await api.request('/api/algorithm/settings');
      setRunTime(res.runTime || '18:00');
    } catch (err) {
      toast(err.message || 'Failed to load settings', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!runTime) {
      toast('Please provide a valid time', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.request('/api/algorithm/settings', 'PUT', { runTime });
      toast('Settings saved and scheduler updated!', 'success');
    } catch (err) {
      toast(err.message || 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTriggerNow = async () => {
    if (!window.confirm('Are you sure you want to run the algorithm for all users immediately?')) return;
    setTriggering(true);
    try {
      const res = await api.request('/api/algorithm/trigger-all', 'POST');
      toast(res.message, 'success');
    } catch (err) {
      toast(err.message || 'Failed to trigger algorithm', 'error');
    } finally {
      setTriggering(false);
    }
  };

  if (loading) return <div className="page-loading"><div className="spinner"></div></div>;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Nutrition Engine Settings</h1>
          <p className="page-subtitle">Configure the automated algorithm that generates user meal plans.</p>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Automation Schedule</h2>
        <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '300px' }}>
          <div className="form-group">
            <label>Run Algorithm Every Day At:</label>
            <input 
              type="time" 
              className="input-field" 
              value={runTime} 
              onChange={(e) => setRunTime(e.target.value)} 
            />
            <small style={{ color: 'var(--text-secondary)' }}>
              (24-hour format, e.g. 18:00 for 6:00 PM)
            </small>
          </div>
          <button 
            className="btn btn-primary" 
            onClick={handleSave} 
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Schedule'}
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: '2rem' }}>
        <h2 className="card-title">Manual Actions</h2>
        <div style={{ marginTop: '1rem' }}>
          <p style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }}>
            You can manually trigger the Nutrition Engine to generate meal plans for all users right now. This runs in the background.
          </p>
          <button 
            className="btn" 
            style={{ backgroundColor: '#ef4444', color: 'white' }} 
            onClick={handleTriggerNow} 
            disabled={triggering}
          >
            {triggering ? 'Triggering...' : 'Force Run Algorithm Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
