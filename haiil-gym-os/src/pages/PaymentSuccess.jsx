import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGym } from '../context/GymContext';
import { CheckCircle, XCircle, Loader } from 'lucide-react';
import toast from 'react-hot-toast';

const PaymentSuccess = () => {
  const navigate = useNavigate();
  const { processPayment, hasPaid, logout } = useGym();
  const [verifying, setVerifying] = useState(true);
  const [failed, setFailed] = useState(false);
  const hasRun = useRef(false);

  // Step 1: Call processPayment exactly once on mount
  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;

    const verify = async () => {
      const params = new URLSearchParams(window.location.search);
      const txRef = params.get('trx_id') || params.get('tx_ref') || localStorage.getItem('haiil_chapa_tx_ref');

      // If no tx_ref but we're here, it might be a PayPal payment which was already processed locally,
      // but for Chapa, we need the tx_ref. The backend endpoint will handle both or we can bypass.
      // Actually, GymContext processPayment will handle it.
      const success = await processPayment(txRef);
      if (success) {
        toast.success('Payment verified successfully!');
      } else {
        toast.error('Payment verification failed. Please log in again.');
        setFailed(true);
      }
      setVerifying(false);
    };
    verify();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Step 2: Navigate after React has committed hasPaid = true
  useEffect(() => {
    if (hasPaid && !verifying) {
      const timer = setTimeout(() => {
        navigate('/', { replace: true });
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [hasPaid, verifying, navigate]);

  // Step 3: On failure, log out and redirect to login after a short delay
  useEffect(() => {
    if (failed && !verifying) {
      const timer = setTimeout(() => {
        logout();
        navigate('/login', { replace: true });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [failed, verifying, logout, navigate]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-body)' }}>
      <div style={{ textAlign: 'center', background: 'var(--bg-card)', padding: '64px', borderRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-xl)', border: '1px solid var(--border-color)' }}>
        {verifying ? (
          <>
            <Loader size={80} color="var(--primary-color)" style={{ margin: '0 auto 24px', animation: 'spin 1s linear infinite' }} />
            <h1 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '16px' }}>Verifying Payment...</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '16px', maxWidth: '400px' }}>
              Please wait while we confirm your transaction.
            </p>
          </>
        ) : failed ? (
          <>
            <XCircle size={80} color="var(--danger, #ef4444)" style={{ margin: '0 auto 24px' }} />
            <h1 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '16px' }}>Verification Failed</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '16px', maxWidth: '400px' }}>
              Your session may have expired. Redirecting to login...
            </p>
          </>
        ) : (
          <>
            <CheckCircle size={80} color="var(--success)" style={{ margin: '0 auto 24px' }} />
            <h1 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '16px' }}>Payment Successful!</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '16px', maxWidth: '400px' }}>
              Welcome to Haiil OS. Your subscription is now active. Redirecting to your dashboard...
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export default PaymentSuccess;

