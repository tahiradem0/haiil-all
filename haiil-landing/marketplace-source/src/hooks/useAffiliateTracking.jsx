import { useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

export function useAffiliateTracking() {
  const location = useLocation();

  useEffect(() => {
    // Check for ?ref= in the URL
    const searchParams = new URLSearchParams(location.search);
    const ref = searchParams.get('ref');

    if (ref) {
      // Store in localStorage for 30 days
      const expiry = new Date().getTime() + 30 * 24 * 60 * 60 * 1000;
      localStorage.setItem('affiliate_ref', JSON.stringify({ code: ref, expiry }));
      console.log('Affiliate referral code saved:', ref);
    } else {
      // Check if existing code is expired
      const saved = localStorage.getItem('affiliate_ref');
      if (saved) {
        try {
          const { expiry } = JSON.parse(saved);
          if (new Date().getTime() > expiry) {
            localStorage.removeItem('affiliate_ref');
          }
        } catch (e) {
          localStorage.removeItem('affiliate_ref');
        }
      }
    }
  }, [location.search]);

  // Helper to get the current valid referral code
  const getReferralCode = () => {
    const saved = localStorage.getItem('affiliate_ref');
    if (saved) {
      try {
        const { code, expiry } = JSON.parse(saved);
        if (new Date().getTime() <= expiry) {
          return code;
        }
      } catch (e) {
        // invalid JSON
      }
    }
    return null;
  };

  return { getReferralCode };
}

export function ReferralRedirect() {
  const { code } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (code) {
      const expiry = new Date().getTime() + 30 * 24 * 60 * 60 * 1000;
      localStorage.setItem('affiliate_ref', JSON.stringify({ code, expiry }));
    }
    navigate('/', { replace: true });
  }, [code, navigate]);

  return <div style={{ padding: '2rem', textAlign: 'center' }}>Redirecting...</div>;
}
