import { useState } from 'react';

export default function ContactPage({ Icons }) {
  const [sent, setSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(true);
    setTimeout(() => setSent(false), 3000);
  };

  return (
    <>
      <div className="page-hero">
        <h1 className="page-hero-title">Contact Us</h1>
        <p className="page-hero-sub">Have a question or want to partner with Haiil? We'd love to hear from you.</p>
      </div>

      {/* Contact Cards */}
      <div className="container" style={{ marginBottom: 32 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          {[
            { icon: <Icons.Mail width={24} height={24} />, title: 'Email', value: 'hello@haiil.com', link: 'mailto:hello@haiil.com' },
            { icon: <Icons.Phone width={24} height={24} />, title: 'Phone', value: '+251 911 234 567', link: 'tel:+251911234567' },
            { icon: <Icons.MessageCircle width={24} height={24} style={{ color: '#25D366' }} />, title: 'WhatsApp', value: 'Message us', link: 'https://wa.me/251911234567' },
            { icon: <Icons.MapPin width={24} height={24} />, title: 'Office', value: 'Bole, Addis Ababa', link: '#' },
          ].map((c, i) => (
            <a href={c.link} key={i} className="about-card fade-up" style={{ textDecoration: 'none', animationDelay: `${i * 0.06}s`, display: 'flex', alignItems: 'center', gap: 16 }}>
              <div className="about-card-icon" style={{ marginBottom: 0 }}>{c.icon}</div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gray-400)', marginBottom: 2 }}>{c.title}</div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{c.value}</div>
              </div>
            </a>
          ))}
        </div>
      </div>

      {/* Contact Form */}
      <div className="contact-form">
        <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 20, textAlign: 'center' }}>Send a Message</h2>
        {sent ? (
          <div className="fade-up" style={{
            textAlign: 'center', padding: 40, background: 'var(--white)',
            borderRadius: 'var(--radius)', border: '1px solid var(--gray-100)',
          }}>
            <div style={{
              width: 64, height: 64, borderRadius: 16, background: 'rgba(34,197,94,0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px',
            }}>
              <Icons.Check width={28} height={28} style={{ color: 'var(--green)' }} />
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>Message Sent!</div>
            <p style={{ fontSize: 14, color: 'var(--gray-400)' }}>We'll get back to you within 24 hours.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ background: 'var(--white)', borderRadius: 'var(--radius)', padding: 28, border: '1px solid var(--gray-100)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input className="form-input" placeholder="Your name" required />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-input" type="email" placeholder="you@email.com" required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Subject</label>
              <input className="form-input" placeholder="How can we help?" required />
            </div>
            <div className="form-group">
              <label className="form-label">Message</label>
              <textarea className="form-textarea" placeholder="Your message..." required />
            </div>
            <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center' }}>
              Send Message <Icons.ArrowRight width={16} height={16} />
            </button>
          </form>
        )}
      </div>
    </>
  );
}
