import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useGym } from '../context/GymContext';
import { Store, Mail, Phone, MapPin, Lock, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';

const Signup = () => {
  const navigate = useNavigate();
  const { signup, isAuthenticated, hasPaid } = useGym();
  
  const [formData, setFormData] = useState({
    gymName: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    referralCode: ''
  });
  const [loading, setLoading] = useState(false);

  // Capture referral code from URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      setFormData(prev => ({ ...prev, referralCode: ref }));
    }
  }, []);

  // React to state changes AFTER they've been committed
  useEffect(() => {
    if (isAuthenticated && !hasPaid) {
      navigate('/payment', { replace: true });
    } else if (isAuthenticated && hasPaid) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, hasPaid, navigate]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const success = await signup(formData);
      if (!success) {
        toast.error('Registration failed. Email may already be in use.');
        setLoading(false);
      } else {
        toast.success('Registration successful! Please select a subscription plan.');
      }
      // Don't navigate here — the useEffect above handles it
    } catch (err) {
      toast.error('Connection error. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-body)', padding: '24px' }}>
      <div style={{ width: '100%', maxWidth: '500px', background: 'var(--bg-card)', borderRadius: 'var(--radius-xl)', padding: '40px', boxShadow: 'var(--shadow-xl)', border: '1px solid var(--border-color)' }}>
        
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '8px' }}>Register Your Gym</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>Join the Haiil Ecosystem and modernize your facility.</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>Gym House Name</label>
            <div style={{ position: 'relative' }}>
              <Store size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input 
                type="text" 
                name="gymName"
                className="input-field" 
                style={{ paddingLeft: '44px', width: '100%', height: '48px' }}
                placeholder="e.g. Iron Forge Fitness"
                value={formData.gymName}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>Email</label>
              <div style={{ position: 'relative' }}>
                <Mail size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input 
                  type="email" 
                  name="email"
                  className="input-field" 
                  style={{ paddingLeft: '44px', width: '100%', height: '48px' }}
                  placeholder="hello@gym.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>Phone Number</label>
              <div style={{ position: 'relative' }}>
                <Phone size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input 
                  type="tel" 
                  name="phone"
                  className="input-field" 
                  style={{ paddingLeft: '44px', width: '100%', height: '48px' }}
                  placeholder="+251 911..."
                  value={formData.phone}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>Physical Address</label>
            <div style={{ position: 'relative' }}>
              <MapPin size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input 
                type="text" 
                name="address"
                className="input-field" 
                style={{ paddingLeft: '44px', width: '100%', height: '48px' }}
                placeholder="Bole, Addis Ababa"
                value={formData.address}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>Create Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input 
                type="password" 
                name="password"
                className="input-field" 
                style={{ paddingLeft: '44px', width: '100%', height: '48px' }}
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                required
                minLength={6}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ height: '48px', width: '100%', justifyContent: 'center', fontSize: '16px', marginTop: '16px' }} disabled={loading}>
            {loading ? 'Registering...' : 'Continue to Payment'} <ArrowRight size={18} />
          </button>
        </form>

        <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '14px', color: 'var(--text-secondary)' }}>
          Already registered?{' '}
          <Link to="/login" style={{ color: 'var(--primary-color)', fontWeight: 600, textDecoration: 'none' }}>Sign in here</Link>
        </div>
      </div>
    </div>
  );
};

export default Signup;
