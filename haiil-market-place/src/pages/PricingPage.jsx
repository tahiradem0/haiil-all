export default function PricingPage({ plans, Icons }) {
  return (
    <>
      <div className="page-hero">
        <h1 className="page-hero-title">Price Plans</h1>
        <p className="page-hero-sub">Simple, transparent pricing for gyms of every size. Start free, upgrade anytime.</p>
      </div>

      <div className="pricing-grid" style={{ marginBottom: 40 }}>
        {plans.map((plan, i) => (
          <div className={`pricing-card fade-up ${plan.highlight ? 'highlight' : ''}`} key={i} style={{ animationDelay: `${i * 0.1}s` }}>
            {plan.highlight && <div className="pricing-card-badge">Most Popular</div>}
            <div className="pricing-name">{plan.name}</div>
            <div className="pricing-price">
              {plan.price === 0 ? 'Free' : <>{plan.price.toLocaleString()} <small>ETB{plan.period}</small></>}
            </div>
            <p className="pricing-desc">{plan.description}</p>
            <ul className="pricing-features">
              {plan.features.map((f, j) => (
                <li key={j}><Icons.Check width={16} height={16} /> {f}</li>
              ))}
            </ul>
            <button className={`btn ${plan.highlight ? 'btn-purple' : 'btn-outline'} btn-lg`} style={{ width: '100%', justifyContent: 'center' }}>
              {plan.price === 0 ? 'Get Started Free' : 'Choose Plan'}
            </button>
          </div>
        ))}
      </div>

      {/* FAQ */}
      <div className="container" style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, textAlign: 'center', marginBottom: 24 }}>Frequently Asked Questions</h2>
        <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[
            { q: 'Can I switch plans later?', a: 'Yes! You can upgrade or downgrade anytime. Changes take effect immediately.' },
            { q: 'Is the Starter plan really free?', a: 'Absolutely. No credit card required. Use it forever with up to 50 members.' },
            { q: 'Do I need Haiil hardware?', a: 'No. The software works standalone. But Smart Door integration unlocks the full experience.' },
            { q: 'How does payment work?', a: 'We support Chapa, Telebirr, CBE, and international payments via PayPal.' },
          ].map((faq, i) => (
            <div key={i} style={{
              background: 'var(--white)', borderRadius: 'var(--radius-sm)', padding: '20px 24px',
              border: '1px solid var(--gray-100)',
            }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>{faq.q}</div>
              <div style={{ fontSize: 14, color: 'var(--gray-600)', lineHeight: 1.6 }}>{faq.a}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
