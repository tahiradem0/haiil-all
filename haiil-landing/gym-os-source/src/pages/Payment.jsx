import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGym } from '../context/GymContext';
import { Check, CreditCard, Wallet, ShieldCheck, Zap } from 'lucide-react';
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import toast from 'react-hot-toast';

const plans = [
  {
    id: 'basic',
    name: 'Basic',
    price: parseFloat(import.meta.env.VITE_PLAN_BASIC_USD) || 25,
    priceEtb: parseFloat(import.meta.env.VITE_PLAN_BASIC_ETB) || 4500,
    desc: 'Core software management',
    features: ['Member Management', 'Attendance Tracking', 'Basic Reporting']
  },
  {
    id: 'advanced',
    name: 'Advanced',
    price: parseFloat(import.meta.env.VITE_PLAN_ADVANCED_USD) || 52,
    priceEtb: parseFloat(import.meta.env.VITE_PLAN_ADVANCED_ETB) || 9540,
    desc: 'Hardware + Software combo',
    features: ['Everything in Basic', 'Smart Door Access Control', 'Automated Billing', 'Live Occupancy']
  },
  {
    id: 'premium',
    name: 'Premium',
    price: parseFloat(import.meta.env.VITE_PLAN_PREMIUM_USD) || 64.1,
    priceEtb: parseFloat(import.meta.env.VITE_PLAN_PREMIUM_ETB) || 11540,
    desc: 'Full Ecosystem integration',
    features: ['Everything in Advanced', 'Rank #1 on Marketplace', 'Nutrition App Integration', 'White-glove Support']
  }
];

const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID;
const CHAPA_PUBLIC_KEY = import.meta.env.VITE_CHAPA_PUBLIC_KEY;

const Payment = () => {
  const navigate = useNavigate();
  const { gymProfile, processPayment, hasPaid } = useGym();
  
  const [selectedPlan, setSelectedPlan] = useState(plans[1]);
  const [paymentMethod, setPaymentMethod] = useState('chapa');
  const [chapaTxRef] = useState(() => `haiil-tx-${Date.now()}`);

  // Navigate to dashboard ONLY after React has committed hasPaid = true AND subscription is active
  useEffect(() => {
    let isExpired = false;
    let isPaymentDue = false;
    if (gymProfile?.haiilPlan?.nextPayment) {
      const dueDate = new Date(gymProfile.haiilPlan.nextPayment);
      const now = new Date();
      const diffDays = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));
      
      if (diffDays <= 0) {
        isExpired = true;
      }
      if (diffDays <= 3) {
        isPaymentDue = true;
      }
    }

    // Only redirect away from payment page if they've paid AND their plan is NOT due for renewal
    if (hasPaid && !isExpired && !isPaymentDue) {
      navigate('/', { replace: true });
    }
  }, [hasPaid, gymProfile?.haiilPlan?.nextPayment, navigate]);

  // Store selected plan AND tx_ref in localStorage before Chapa redirect
  const handleChapaSubmit = () => {
    localStorage.setItem('haiil_selected_plan', JSON.stringify({
      tier: selectedPlan.name,
      price: selectedPlan.priceEtb
    }));
    localStorage.setItem('haiil_chapa_tx_ref', chapaTxRef);
  };

  // PayPal Handlers
  const handlePayPalApprove = async (data, actions) => {
    const details = await actions.order.capture();
    toast.success(`Transaction completed by ${details.payer.name.given_name}`);
    localStorage.setItem('haiil_selected_plan', JSON.stringify({
      tier: selectedPlan.name,
      price: selectedPlan.price
    }));
    await processPayment();
  };

  return (
    <div style={{ minHeight: '100vh', padding: '40px 24px', background: 'var(--bg-body)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      
      <div style={{ textAlign: 'center', marginBottom: '40px', maxWidth: '600px' }}>
        <h1 style={{ fontSize: '32px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '16px' }}>Select Your Subscription</h1>
        <p style={{ fontSize: '16px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Choose the plan that best fits your gym. You can upgrade or downgrade at any time.
        </p>
      </div>

      <div style={{ display: 'flex', gap: '24px', marginBottom: '48px', flexWrap: 'wrap', justifyContent: 'center' }}>
        {plans.map(plan => (
          <div 
            key={plan.id}
            onClick={() => setSelectedPlan(plan)}
            style={{ 
              width: '300px', 
              background: 'var(--bg-card)', 
              borderRadius: 'var(--radius-xl)', 
              padding: '32px 24px',
              border: `2px solid ${selectedPlan.id === plan.id ? 'var(--primary-color)' : 'var(--border-color)'}`,
              boxShadow: selectedPlan.id === plan.id ? '0 12px 24px rgba(124, 58, 237, 0.15)' : 'var(--shadow-md)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              position: 'relative'
            }}
          >
            {plan.id === 'advanced' && (
              <div style={{ position: 'absolute', top: '-12px', left: '50%', transform: 'translateX(-50%)', background: 'var(--primary-color)', color: 'white', padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Zap size={12} fill="white" /> Most Popular
              </div>
            )}
            <h3 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>{plan.name}</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '24px', minHeight: '36px' }}>{plan.desc}</p>
            
            <div style={{ marginBottom: '24px' }}>
              <span style={{ fontSize: '36px', fontWeight: 800 }}>${plan.price}</span>
              <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>/mo</span>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>approx {plan.priceEtb.toLocaleString()} ETB</div>
            </div>

            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {plan.features.map((feat, i) => (
                <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '14px', color: 'var(--text-secondary)', fontWeight: 500 }}>
                  <Check size={16} color="var(--primary-color)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  {feat}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div style={{ width: '100%', maxWidth: '500px', background: 'var(--bg-card)', borderRadius: 'var(--radius-xl)', padding: '32px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-xl)' }}>
        <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={20} color="var(--primary-color)" /> Secure Checkout
        </h2>

        <div style={{ display: 'flex', gap: '16px', marginBottom: '32px' }}>
          <button 
            className={`btn ${paymentMethod === 'chapa' ? 'btn-primary' : 'btn-outline'}`}
            style={{ flex: 1, height: '48px', justifyContent: 'center' }}
            onClick={() => setPaymentMethod('chapa')}
          >
            <Wallet size={18} /> Chapa (ETB)
          </button>
          <button 
            className={`btn ${paymentMethod === 'paypal' ? 'btn-primary' : 'btn-outline'}`}
            style={{ flex: 1, height: '48px', justifyContent: 'center' }}
            onClick={() => setPaymentMethod('paypal')}
          >
            <CreditCard size={18} /> PayPal (USD)
          </button>
        </div>

        <div style={{ padding: '24px', background: 'var(--bg-body)', borderRadius: 'var(--radius-lg)', marginBottom: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', color: 'var(--text-secondary)', fontSize: '14px' }}>
            <span>{selectedPlan.name} Plan</span>
            <span>{paymentMethod === 'chapa' ? `${selectedPlan.priceEtb.toLocaleString()} ETB` : `$${selectedPlan.price}`}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', color: 'var(--text-secondary)', fontSize: '14px' }}>
            <span>Tax (15% VAT)</span>
            <span>{paymentMethod === 'chapa' ? `${(selectedPlan.priceEtb * 0.15).toLocaleString()} ETB` : `$${(selectedPlan.price * 0.15).toFixed(2)}`}</span>
          </div>
          <div style={{ height: '1px', background: 'var(--border-color)', margin: '16px 0' }}></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '18px' }}>
            <span>Total</span>
            <span>{paymentMethod === 'chapa' ? `${(selectedPlan.priceEtb * 1.15).toLocaleString()} ETB` : `$${(selectedPlan.price * 1.15).toFixed(2)}`}</span>
          </div>
        </div>

        {paymentMethod === 'chapa' ? (
          <form method="POST" action="https://api.chapa.co/v1/hosted/pay" onSubmit={handleChapaSubmit}>
            <input type="hidden" name="public_key" value={CHAPA_PUBLIC_KEY} />
            <input type="hidden" name="tx_ref" value={chapaTxRef} />
            <input type="hidden" name="amount" value={selectedPlan.priceEtb * 1.15} />
            <input type="hidden" name="currency" value="ETB" />
            <input type="hidden" name="email" value={gymProfile?.email || "manager@gym.com"} />
            <input type="hidden" name="first_name" value={gymProfile?.name || "Gym"} />
            <input type="hidden" name="last_name" value="Manager" />
            <input type="hidden" name="title" value={`Haiil OS ${selectedPlan.name} Plan`} />
            <input type="hidden" name="description" value="Monthly Subscription" />
            <input type="hidden" name="logo" value="https://chapa.link/asset/images/chapa_swirl.svg" />
            <input type="hidden" name="return_url" value={`${window.location.origin}${import.meta.env.BASE_URL}payment-success`} />
            
            <button type="submit" className="btn btn-primary" style={{ width: '100%', height: '54px', fontSize: '16px', fontWeight: 700, justifyContent: 'center', background: '#32D583', color: '#000', border: 'none' }}>
              Pay with Chapa
            </button>
          </form>
        ) : (
          <div style={{ minHeight: '150px' }}>
            <PayPalScriptProvider options={{ "client-id": PAYPAL_CLIENT_ID }}>
                <PayPalButtons 
                  style={{ layout: "vertical", shape: "rect", color: "blue" }} 
                  createOrder={(data, actions) => {
                    return actions.order.create({
                      purchase_units: [
                        {
                          description: `Haiil OS ${selectedPlan.name} Plan`,
                          amount: {
                            value: (selectedPlan.price * 1.15).toFixed(2),
                          },
                        },
                      ],
                    });
                  }}
                  onApprove={handlePayPalApprove}
                />
            </PayPalScriptProvider>
          </div>
        )}
      </div>

    </div>
  );
};

export default Payment;

