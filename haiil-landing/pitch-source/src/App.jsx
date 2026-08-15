import React, { useState, useRef, useEffect } from 'react';
import { Volume2, VolumeX, ArrowRight, Smartphone, CreditCard, ShoppingBag, ShieldCheck } from 'lucide-react';
import './index.css';

function App() {
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef(null);

  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
    }
  };

  return (
    <div>
      {/* Header */}
      <header className="container header">
        <div className="logo">HAIIL <span>.</span></div>
        <a href="https://haiil-frontend.onrender.com/signup" className="btn-primary">
          Join HAIIL
        </a>
      </header>

      {/* Hero Section */}
      <section className="hero">
        <video 
          ref={videoRef}
          className="hero-video-bg" 
          autoPlay 
          loop 
          muted={isMuted} 
          playsInline
        >
          <source src="/hero-video.mp4" type="video/mp4" />
        </video>
        <div className="hero-overlay"></div>
        
        <div className="hero-content">
          <div className="badge">Gym Management Reinvented</div>
          <h1>Transform Your Gym into a <span>Smart Hub</span></h1>
          <p>
            Automate your operations, boost your revenue with built-in commerce, 
            and keep your members coming back with the ultimate fitness ecosystem in Ethiopia.
          </p>
          <div className="hero-actions">
            <a href="https://haiil-frontend.onrender.com/signup" className="btn-primary" style={{ padding: '16px 32px', fontSize: '1.1rem' }}>
              Upgrade Your Gym <ArrowRight size={20} />
            </a>
          </div>
        </div>
      </section>

      {/* Audio Control Floating Button */}
      <div className="audio-control" onClick={toggleMute} title={isMuted ? "Unmute Video" : "Mute Video"}>
        {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
      </div>

      {/* Benefits Section */}
      <section className="section container">
        <div className="section-header">
          <h2>Everything you need to scale</h2>
          <p>We provide a completely integrated suite of tools so you can focus on building your community while we handle the operations.</p>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">
              <ShieldCheck size={24} />
            </div>
            <h3>Gym OS (Admin Panel)</h3>
            <p>Total control over your gym. Manage memberships, track analytics, and automate payments from one dashboard.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">
              <Smartphone size={24} />
            </div>
            <h3>The Member App</h3>
            <p>Give your clients a premium mobile app for digital entry (QR), booking classes, and AI-driven nutrition tracking.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">
              <ShoppingBag size={24} />
            </div>
            <h3>Integrated Commerce</h3>
            <p>Sell supplements and gear directly to members in-app. We handle inventory and fulfillment, you earn a commission.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">
              <CreditCard size={24} />
            </div>
            <h3>Automated Payments</h3>
            <p>Stop chasing members for cash. Automated reminders and seamless digital payments ensure your revenue flows.</p>
          </div>
        </div>
      </section>

      {/* Detail Section 1 */}
      <section className="section container split-section">
        <div className="split-content">
          <h2>Sell supplements without the hassle</h2>
          <p>Why lose revenue to outside stores? With our integrated e-commerce platform, your members can buy high-quality supplements right from your gym's app.</p>
          <p>We provide the packaging, the delivery, and the stock. You just earn the revenue.</p>
        </div>
        <div className="split-image">
          <img src="/delivery-package.jpg" alt="HAIIL Delivery Package" />
        </div>
      </section>

      {/* Detail Section 2 */}
      <section className="section container split-section reverse">
        <div className="split-content">
          <h2>Smart Entry & Security</h2>
          <p>Say goodbye to lost membership cards and unauthorized access. Members use their secure digital QR pass to scan in.</p>
          <p>Fully compatible with smart locks and turnstiles, automating your front desk 24/7.</p>
        </div>
        <div className="split-image">
          <img src="/door-lock.png" alt="Smart Gym Access" style={{ background: '#fff', padding: '24px' }} />
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta-section">
        <h2>Ready to modernize your gym?</h2>
        <p>Join the growing network of smart fitness centers in Ethiopia today.</p>
        <a href="https://haiil-frontend.onrender.com/signup" className="btn-primary" style={{ padding: '16px 40px', fontSize: '1.25rem' }}>
          Create Your Account Now
        </a>
      </section>
    </div>
  );
}

export default App;
