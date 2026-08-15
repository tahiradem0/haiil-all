import React, { useState, useRef } from 'react';
import { Volume2, VolumeX, ArrowRight, Smartphone, CreditCard, ShoppingBag, ShieldCheck, Activity, Zap } from 'lucide-react';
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
      {/* Background Blobs */}
      <div className="bg-blob blob-1"></div>
      <div className="bg-blob blob-2"></div>
      <div className="bg-blob blob-3"></div>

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
          <source src="hero-video.mp4" type="video/mp4" />
        </video>
        
        <div className="hero-content">
          <div className="badge">The Future of Fitness Operations</div>
          <h1>Turn your gym into a <span>Smart Ecosystem.</span></h1>
          <p>
            Stop managing spreadsheets and start scaling your business. HAIIL automates your operations, secures your entry, and unlocks entirely new revenue streams through integrated commerce.
          </p>
          <div className="hero-actions">
            <a href="https://haiil-frontend.onrender.com/signup" className="btn-primary" style={{ padding: '16px 36px', fontSize: '1.15rem' }}>
              Upgrade Your Gym <ArrowRight size={20} />
            </a>
          </div>
        </div>
      </section>

      {/* Audio Control Floating Button */}
      <div className="audio-control" onClick={toggleMute} title={isMuted ? "Unmute Video" : "Mute Video"}>
        {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
      </div>

      {/* Bento Grid Section */}
      <section className="bento-section container">
        <h2 className="section-title">Everything you need. Nothing you don't.</h2>

        <div className="bento-grid">
          
          {/* Row 1 */}
          <div className="bento-card col-8">
            <div className="bento-icon">
              <ShoppingBag size={28} />
            </div>
            <h3>Integrated Commerce</h3>
            <p>
              Your gym shouldn't just sell memberships; it should be a complete wellness hub. 
              Through our app, members buy high-quality meals and supplements instantly. 
              We handle the stock, the packaging, and the delivery. You simply collect a new, passive revenue stream without the inventory risk.
            </p>
            <div className="showcase-image-wrapper">
              <img src="delivery-package.jpg" alt="HAIIL Nutrition" className="showcase-image" />
            </div>
          </div>

          <div className="bento-card col-4">
            <div className="bento-icon">
              <ShieldCheck size={28} />
            </div>
            <h3>Gym OS</h3>
            <p>
              Total control from one stunning dashboard. Manage memberships, track powerful analytics, and oversee your entire facility from anywhere in the world.
            </p>
          </div>

          {/* Row 2 */}
          <div className="bento-card col-4">
            <div className="bento-icon">
              <CreditCard size={28} />
            </div>
            <h3>Automated Payments</h3>
            <p>
              Never chase a member for cash again. 
              Automated reminders and seamless digital payments ensure your revenue flows effortlessly, on time, every time.
            </p>
          </div>

          <div className="bento-card col-8">
            <div className="bento-icon">
              <Smartphone size={28} />
            </div>
            <h3>Smart Entry & Security</h3>
            <p>
              Say goodbye to lost cards and unauthorized access. 
              Our digital QR pass syncs directly with smart locks and turnstiles. Members walk in seamlessly, and you get real-time attendance analytics without lifting a finger.
            </p>
            <div className="showcase-image-wrapper">
              <img src="door-lock.png" alt="Smart Door Access" className="showcase-image" style={{ objectFit: 'cover' }} />
            </div>
          </div>

          {/* Row 3 */}
          <div className="bento-card col-6">
            <div className="bento-icon">
              <Activity size={28} />
            </div>
            <h3>The Member App</h3>
            <p>
              Give your clients the premium experience they deserve. A single app for digital entry, booking classes, tracking workouts, and ordering supplements.
            </p>
          </div>

          <div className="bento-card col-6">
            <div className="bento-icon">
              <Zap size={28} />
            </div>
            <h3>AI-Driven Nutrition</h3>
            <p>
              Members receive personalized, AI-generated nutrition plans based on their exact fitness goals, seamlessly linked to the meals available in your gym's commerce store.
            </p>
          </div>

        </div>
      </section>

      {/* CTA Section */}
      <div className="cta-wrapper container">
        <section className="cta-section">
          <h2>Ready to modernize?</h2>
          <p>Join the growing network of smart fitness centers in Ethiopia today.</p>
          <a href="https://haiil-frontend.onrender.com/signup" className="btn-primary" style={{ padding: '18px 48px', fontSize: '1.25rem' }}>
            Create Your Account Now
          </a>
        </section>
      </div>
    </div>
  );
}

export default App;
