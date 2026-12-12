import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGym } from '../context/GymContext';
import { AlertTriangle, CreditCard, Wallet } from 'lucide-react';

const SubscriptionExpired = () => {
  const navigate = useNavigate();
  const { gymProfile, hasPaid, profileLoaded } = useGym();
  const [loading, setLoading] = useState(false);

  // If the real backend profile says the subscription is still active, don't
  // strand the user on the expired page (can happen after stale local state).
  useEffect(() => {
    if (!profileLoaded || !hasPaid) return;
    const nextPayment = gymProfile?.haiilPlan?.nextPayment;
    if (!nextPayment) return;
    if (new Date() <= new Date(nextPayment)) {
      navigate('/', { replace: true });
    }
  }, [profileLoaded, hasPaid, gymProfile?.haiilPlan?.nextPayment, navigate]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-body)', padding: '24px' }}>
      <div style={{ width: '100%', maxWidth: '440px', background: 'var(--bg-card)', borderRadius: 'var(--radius-xl)', padding: '40px', boxShadow: 'var(--shadow-xl)', border: '1px solid var(--border-color)', textAlign: 'center' }}>
        
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px' }}>
          <svg width="48" height="48" viewBox="0 0 40 40" fill="none">
            <rect width="40" height="40" rx="12" fill="url(#loginGrad)" />
            <path d="M12 12v16M12 20h8M28 12v16M20 28h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <defs>
              <linearGradient id="loginGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#6D28D9" />
                <stop offset="100%" stopColor="#A78BFA" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div style={{ 
          width: '56px', 
          height: '56px', 
          borderRadius: '50%', 
          background: 'rgba(239, 68, 68, 0.1)', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          margin: '0 auto 16px',
        }}>
          <AlertTriangle size={28} color="#ef4444" />
        </div>

        <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '12px' }}>
          Subscription Expired
        </h1>
        
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px', lineHeight: 1.6, marginBottom: '24px' }}>
          Hey{gymProfile?.name ? ` ${gymProfile.name}` : ''}, your monthly Haiil subscription has expired. Please renew to continue managing your facility.
        </p>

        <div style={{ 
          padding: '16px', 
          background: 'var(--bg-hover)', 
          borderRadius: 'var(--radius-md)', 
          border: '1px solid var(--border-color)', 
          marginBottom: '24px',
          textAlign: 'left'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: '4px' }}>
                Expired Plan
              </div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                {gymProfile?.haiilPlan?.tier || 'Basic'} Plan
              </div>
            </div>
            <div style={{ 
              padding: '4px 12px', 
              background: 'rgba(239, 68, 68, 0.1)', 
              color: '#ef4444', 
              fontSize: '12px', 
              fontWeight: 700, 
              borderRadius: '20px' 
            }}>
              Overdue
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <button 
            className="btn btn-primary" 
            onClick={() => navigate('/payment')}
            style={{ width: '100%', height: '48px', justifyContent: 'center', fontSize: '15px', background: '#32D583', color: '#000', border: 'none' }}
          >
            <Wallet size={18} /> Pay with Chapa (ETB)
          </button>
          
          <button 
            className="btn btn-outline" 
            onClick={() => navigate('/payment')}
            style={{ width: '100%', height: '48px', justifyContent: 'center', fontSize: '15px' }}
          >
            <CreditCard size={18} /> Pay with PayPal (USD)
          </button>
        </div>

        <div style={{ marginTop: '32px', textAlign: 'center', fontSize: '14px', color: 'var(--text-secondary)' }}>
          Need help? Contact{' '}
          <a href="mailto:support@haiil.com" style={{ color: 'var(--primary-color)', fontWeight: 600, textDecoration: 'none' }}>
            support@haiil.com
          </a>
        </div>

      </div>
    </div>
  );
};

export default SubscriptionExpired;
