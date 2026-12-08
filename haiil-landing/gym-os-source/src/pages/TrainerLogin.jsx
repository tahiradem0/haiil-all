import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiFetch } from '../utils/api';

export default function TrainerLogin() {
  const [searchParams] = useSearchParams();
  const gymId = searchParams.get('gymId') || '1';
  
  const [trainers, setTrainers] = useState([]);
  const [trainerId, setTrainerId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (gymId) {
      apiFetch(`/group-programs/gym/${gymId}/trainers`)
        .then(res => res.json())
        .then(data => setTrainers(data || []))
        .catch(console.error);
    }
  }, [gymId]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!trainerId || !password) return toast.error("Please select your name and enter password");
    setLoading(true);
    
    try {
      const res = await apiFetch(`/group-programs/trainers/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trainerId, password })
      });
      
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.message || 'Invalid credentials');
      
      localStorage.setItem('trainerAuth', 'true');
      localStorage.setItem('trainerToken', data.access_token || '');
      localStorage.setItem('trainerData', JSON.stringify(data));
      toast.success("Welcome back!");
      navigate('/trainer/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-main)' }}>
      <div className="card" style={{ width: '100%', maxWidth: '400px', padding: '40px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{ width: 48, height: 48, background: 'var(--primary-faint)', color: 'var(--primary-color)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <LogIn size={24} />
          </div>
          <h2 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--text-primary)' }}>Trainer Portal</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Select your profile to sign in</p>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="form-group">
            <label>Select Trainer</label>
            <select className="input-field" value={trainerId} onChange={e => setTrainerId(e.target.value)} required>
              <option value="">-- Choose your name --</option>
              {trainers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" className="input-field" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required />
          </div>
          <button type="submit" className="btn btn-primary" style={{ marginTop: '8px' }} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
