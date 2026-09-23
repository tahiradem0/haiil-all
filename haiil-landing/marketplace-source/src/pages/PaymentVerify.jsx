import { useEffect, useState } from 'react';
import * as Icons from 'lucide-react';

export default function PaymentVerify({ navigate, setCart }) {
  const [status, setStatus] = useState('verifying'); // verifying, success, error
  const [orderId, setOrderId] = useState(null);

  useEffect(() => {
    // Read tx_ref from the browser URL query params
    const params = new URLSearchParams(window.location.search);
    const txRef = params.get('tx_ref');
    
    if (!txRef) {
      setStatus('error');
      return;
    }

    const verifyPayment = async () => {
      try {
        const res = await fetchWithFailover(`/market/checkout/verify/${txRef}`);
        const data = await res.json();
        
        if (data.success) {
          setOrderId(data.orderId);
          setStatus('success');
          if (setCart) setCart([]);
        } else {
          setStatus('error');
        }
      } catch (err) {
        console.error(err);
        setStatus('error');
      }
    };

    verifyPayment();
  }, [setCart]);

  return (
    <div style={{ padding: '60px 20px', textAlign: 'center', minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      {status === 'verifying' && (
        <>
          <div style={{ width: 56, height: 56, border: '4px solid var(--gray-100)', borderTopColor: 'var(--purple)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 24px' }} />
          <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>Verifying Payment...</h2>
          <p style={{ color: 'var(--gray-500)' }}>Please wait while we confirm your payment with Chapa.</p>
          <style>{`@keyframes spin { to { transform:rotate(360deg); } }`}</style>
        </>
      )}

      {status === 'success' && (
        <div className="fade-up" style={{ maxWidth: 480, width: '100%' }}>
          <div style={{ background: 'var(--white)', borderRadius: 16, border: '1px solid var(--gray-200)', padding: '40px 24px' }}>
            <div style={{ width: 64, height: 64, borderRadius: 20, background: 'rgba(52, 199, 89, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <Icons.Check width={32} height={32} style={{ color: '#34c759' }} />
            </div>
            <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8, color: '#34c759' }}>Payment Successful!</h2>
            <p style={{ color: 'var(--gray-500)', marginBottom: 24 }}>Your order has been placed and is now being processed.</p>
            {orderId && (
              <div style={{ background: 'var(--gray-50)', padding: '16px', borderRadius: 8, marginBottom: 32 }}>
                <span style={{ fontSize: 13, color: 'var(--gray-500)', display: 'block', marginBottom: 4 }}>Order Reference</span>
                <strong style={{ fontSize: 18 }}>{orderId.slice(0, 8).toUpperCase()}</strong>
              </div>
            )}
            <button className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center' }} onClick={() => navigate('shop')}>
              Continue Shopping
            </button>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="fade-up" style={{ maxWidth: 480, width: '100%' }}>
          <div style={{ background: 'var(--white)', borderRadius: 16, border: '1px solid var(--gray-200)', padding: '40px 24px' }}>
            <div style={{ width: 64, height: 64, borderRadius: 20, background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <Icons.X width={32} height={32} style={{ color: '#ef4444' }} />
            </div>
            <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 8, color: '#ef4444' }}>Payment Failed</h2>
            <p style={{ color: 'var(--gray-500)', marginBottom: 32 }}>We couldn't verify your payment. Please try again or contact support if the issue persists.</p>
            <button className="btn btn-outline btn-lg" style={{ width: '100%', justifyContent: 'center' }} onClick={() => navigate('cart')}>
              Return to Cart
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


async function fetchWithFailover(endpoint, options = {}) {
  const servers = ['https://haiil-backend-2.onrender.com', 'https://haiil-backend-2.onrender.com'];
  let activeIndex = parseInt(localStorage.getItem('activeServerIndex') || '0');
  for (let i = 0; i < servers.length; i++) {
    const idx = (activeIndex + i) % servers.length;
    try {
      const res = await fetch(servers[idx] + endpoint, options);
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 404)) {
        localStorage.setItem('activeServerIndex', idx.toString());
        return res;
      }
    } catch (e) { console.warn('Server ' + servers[idx] + ' failed'); }
  }
  throw new Error('All servers failed');
}
