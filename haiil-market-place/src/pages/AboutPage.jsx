export default function AboutPage({ Icons }) {
  const values = [
    { icon: <Icons.Zap width={24} height={24} />, title: 'Smart Technology', text: 'We integrate IoT, AI, and real-time analytics to transform how gyms operate and how people train.' },
    { icon: <Icons.Users width={24} height={24} />, title: 'Community First', text: 'We believe fitness is better together. Our platform connects athletes, trainers, and gym owners into one ecosystem.' },
    { icon: <Icons.Shield width={24} height={24} />, title: 'Trust & Security', text: 'Every transaction is encrypted. Every access point is secured. Your data is yours — always.' },
    { icon: <Icons.Globe width={24} height={24} />, title: 'Built for Ethiopia', text: 'Designed from the ground up for the Ethiopian market — supporting Chapa, Telebirr, CBE, and local logistics.' },
  ];

  return (
    <>
      <div className="page-hero">
        <h1 className="page-hero-title">About Haiil</h1>
        <p className="page-hero-sub">We're building the operating system for the future of fitness in Africa.</p>
      </div>

      {/* Mission */}
      <div className="container" style={{ marginBottom: 40 }}>
        <div style={{
          background: 'var(--white)', borderRadius: 20, padding: '40px 32px',
          border: '1px solid var(--gray-100)', textAlign: 'center',
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--purple)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 12 }}>Our Mission</div>
          <h2 style={{ fontSize: 24, fontWeight: 900, marginBottom: 16, letterSpacing: -0.3 }}>
            Make fitness accessible, intelligent, and connected for everyone.
          </h2>
          <p style={{ fontSize: 15, color: 'var(--gray-600)', lineHeight: 1.8, maxWidth: 560, margin: '0 auto' }}>
            Haiil is an omni-channel fitness ecosystem that combines gym management software, smart hardware, AI coaching, and a consumer marketplace — all designed to lower barriers to fitness and create sustainable business models for gym owners across Ethiopia and beyond.
          </p>
        </div>
      </div>

      {/* Values */}
      <div className="container" style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 20, textAlign: 'center' }}>What We Stand For</h2>
        <div className="about-grid">
          {values.map((v, i) => (
            <div className="about-card fade-up" key={i} style={{ animationDelay: `${i * 0.08}s` }}>
              <div className="about-card-icon">{v.icon}</div>
              <h3 className="about-card-title">{v.title}</h3>
              <p className="about-card-text">{v.text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="container" style={{ marginBottom: 40 }}>
        <div style={{
          background: 'var(--pure-black)', borderRadius: 20, padding: '40px 32px',
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 24, textAlign: 'center',
        }}>
          {[
            { value: '50+', label: 'Partner Gyms' },
            { value: '7,500+', label: 'Active Users' },
            { value: '99.9%', label: 'Uptime' },
            { value: '4.9', label: 'App Rating' },
          ].map((s, i) => (
            <div key={i}>
              <div style={{ fontSize: 32, fontWeight: 900, color: 'white', marginBottom: 4 }}>{s.value}</div>
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', fontWeight: 600 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
