export default function PricingPage({ Icons }) {
  const plans = [
    {
      id: 'basic',
      name: 'Basic',
      price: 4500,
      period: '/mo',
      desc: 'Core software management',
      features: ['Member Management', 'Attendance Tracking', 'Basic Reporting'],
      highlight: false
    },
    {
      id: 'advanced',
      name: 'Advanced',
      price: 9540,
      period: '/mo',
      desc: 'Hardware + Software combo',
      features: ['Everything in Basic', 'Smart Door Access Control', 'Automated Billing', 'Live Occupancy'],
      highlight: true
    },
    {
      id: 'premium',
      name: 'Premium',
      price: 11540,
      period: '/mo',
      desc: 'Full Ecosystem integration',
      features: ['Everything in Advanced', 'Rank #1 on Marketplace', 'Nutrition App Integration', 'White-glove Support'],
      highlight: false
    }
  ];

  return (
    <>
      <div className="page-hero" style={{ paddingBottom: '20px' }}>
        <h1 className="page-hero-title">Select Your Subscription</h1>
        <p className="page-hero-sub">Choose the plan that best fits your gym. You can upgrade or downgrade at any time.</p>
      </div>

      <div className="pricing-grid" style={{ marginBottom: 60, maxWidth: 1100, margin: '0 auto 60px' }}>
        {plans.map((plan, i) => (
          <div className={`pricing-card fade-up ${plan.highlight ? 'highlight' : ''}`} key={i} style={{ animationDelay: `${i * 0.1}s`, position: 'relative' }}>
            {plan.highlight && (
              <div className="pricing-card-badge" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Icons.Zap size={14} fill="white" /> Most Popular
              </div>
            )}
            <div className="pricing-name" style={{ fontSize: 24, fontWeight: 800 }}>{plan.name}</div>
            <p className="pricing-desc" style={{ minHeight: 40, marginBottom: 20 }}>{plan.desc}</p>
            <div className="pricing-price" style={{ marginBottom: 24 }}>
              {plan.price.toLocaleString()} <small style={{ fontSize: 16, fontWeight: 500, color: 'var(--text-secondary)' }}>ETB{plan.period}</small>
            </div>
            <ul className="pricing-features" style={{ flexGrow: 1, marginBottom: 32 }}>
              {plan.features.map((f, j) => (
                <li key={j} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <Icons.Check width={18} height={18} color="var(--primary-color)" style={{ flexShrink: 0, marginTop: 2 }} /> 
                  <span style={{ fontWeight: 500 }}>{f}</span>
                </li>
              ))}
            </ul>
            <a 
              href="https://haiil-gym-os.vercel.app/signup" 
              className={`btn ${plan.highlight ? 'btn-purple' : 'btn-outline'} btn-lg`} 
              style={{ width: '100%', justifyContent: 'center', textDecoration: 'none', fontWeight: 700 }}
            >
              Get Started
            </a>
          </div>
        ))}
      </div>

      {/* FAQ */}
      <div className="container" style={{ marginBottom: 80 }}>
        <h2 style={{ fontSize: 28, fontWeight: 800, textAlign: 'center', marginBottom: 32 }}>Frequently Asked Questions</h2>
        <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {[
            { q: 'Can I switch plans later?', a: 'Yes! You can upgrade or downgrade anytime. Changes take effect immediately.' },
            { q: 'Do I need Haiil hardware?', a: 'No. The Basic plan works completely standalone as a software management system. However, upgrading to Advanced unlocks the Smart Door integration for automated entry.' },
            { q: 'How does payment work?', a: 'We process payments securely via Chapa (for local ETB transactions) and PayPal (for USD transactions).' },
          ].map((faq, i) => (
            <div key={i} style={{
              background: 'var(--white)', borderRadius: 'var(--radius-md)', padding: '24px',
              border: '1px solid var(--gray-100)', boxShadow: 'var(--shadow-sm)'
            }}>
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>{faq.q}</div>
              <div style={{ fontSize: 15, color: 'var(--gray-600)', lineHeight: 1.6 }}>{faq.a}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
