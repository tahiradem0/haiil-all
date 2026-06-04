import { useState, useEffect } from 'react';

export default function GymDetail({ gym, navigate, Icons }) {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [showPayment, setShowPayment] = useState(false);
  const [selectedGateway, setSelectedGateway] = useState(null);
  const [payStep, setPayStep] = useState('plan'); // plan | gateway | processing | success
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    if (isLightboxOpen) {
      const slider = document.getElementById('lightbox-slider');
      if (slider) {
        slider.scrollLeft = slider.offsetWidth * activeSlide;
      }
    }
  }, [isLightboxOpen]);

  if (!gym) return null;

  const gateways = [
    { id: 'chapa', name: 'Chapa', desc: 'Digital payments' },
    { id: 'telebirr', name: 'Telebirr', desc: 'Mobile money' },
    { id: 'cbe', name: 'CBE', desc: 'Bank transfer' },
    { id: 'cash', name: 'Cash', desc: 'Pay at gym' },
  ];

  const handlePay = () => {
    setPayStep('processing');
    setTimeout(() => setPayStep('success'), 2500);
  };

  const resetPayment = () => {
    setShowPayment(false);
    setSelectedPlan(null);
    setSelectedGateway(null);
    setPayStep('plan');
  };

  return (
    <>
      {/* Back button */}
      <button className="detail-back" onClick={() => navigate('marketplace')}>
        <Icons.ArrowLeft width={16} height={16} /> Back
      </button>

      {/* Image Gallery */}
      <div className="detail-gallery">
        {gym.images.map((img, i) => (
          <img key={i} src={img} alt={`${gym.name} ${i + 1}`}
            style={{ border: galleryIndex === i ? '2px solid var(--purple)' : undefined, cursor: 'pointer' }}
            onClick={() => { setGalleryIndex(i); setActiveSlide(i); setIsLightboxOpen(true); }} />
        ))}
      </div>

      {/* Content */}
      <div className="detail-content">
        <div className="detail-header" style={{ position: 'relative' }}>
          <img 
            src={gym.logo} 
            alt={`${gym.name} Logo`} 
            style={{ 
              position: 'absolute', right: 0, top: 0, width: 64, height: 64, 
              borderRadius: '12px', objectFit: 'cover', border: '1px solid var(--border-color)',
              background: 'white', padding: 2
            }} 
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, paddingRight: 80 }}>
            <Icons.Star width={16} height={16} style={{ color: '#F59E0B' }} />
            <span style={{ fontWeight: 700 }}>{gym.rating}</span>
            <span style={{ color: 'var(--gray-400)', fontSize: 14 }}>({gym.reviews} reviews)</span>
            {gym.haiilIntegrated && (
              <span style={{
                padding: '4px 10px', borderRadius: 'var(--radius-full)',
                background: 'var(--purple-light)', color: 'var(--purple)',
                fontSize: 11, fontWeight: 700, marginLeft: 8,
              }}>⚡ Haiil Integrated</span>
            )}
          </div>
          <h1 className="detail-name">{gym.name}</h1>
          <p className="detail-tagline">{gym.tagline}</p>

          <div className="detail-meta">
            <div className="detail-meta-item"><Icons.MapPin width={14} height={14} /> {gym.distance} away</div>
            <div className="detail-meta-item"><Icons.Clock width={14} height={14} /> {gym.openHours}</div>
            <div className="detail-meta-item">
              <div style={{ width: 8, height: 8, borderRadius: 4, background: gym.capacity > 70 ? 'var(--red)' : 'var(--green)' }} />
              {gym.capacity}% Full
            </div>
          </div>
        </div>

        {/* Description */}
        <p className="detail-desc">{gym.description}</p>

        {/* Amenities */}
        <h3 className="detail-section-title">Amenities & Services</h3>
        <div className="amenities-grid">
          {gym.amenities.map((a, i) => <span className="amenity-tag" key={i}>{a}</span>)}
        </div>

        {/* Location */}
        <h3 className="detail-section-title">Location</h3>
        <div style={{
          background: 'var(--gray-50)', borderRadius: 'var(--radius)', padding: 20,
          marginBottom: 28, border: '1px solid var(--gray-100)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <Icons.MapPin width={18} height={18} style={{ color: 'var(--purple)' }} />
            <span style={{ fontWeight: 700, fontSize: 15 }}>{gym.location}</span>
          </div>
          <div style={{ width: '100%', height: 180, borderRadius: 'var(--radius-sm)', overflow: 'hidden', marginBottom: 12 }}>
            <iframe 
              width="100%" 
              height="100%" 
              frameBorder="0" 
              style={{ border: 0 }} 
              referrerPolicy="no-referrer-when-downgrade" 
              src={`https://maps.google.com/maps?q=${gym.latitude && gym.longitude ? `${gym.latitude},${gym.longitude}` : encodeURIComponent(gym.name + ', ' + gym.location)}&t=&z=16&ie=UTF8&iwloc=&output=embed`} 
              allowFullScreen>
            </iframe>
          </div>
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${gym.latitude && gym.longitude ? `${gym.latitude},${gym.longitude}` : encodeURIComponent(gym.location)}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', display: 'block' }}>
            <button className="btn btn-outline" style={{ width: '100%', justifyContent: 'center' }}>
              <Icons.MapPin width={16} height={16} /> Get Directions
            </button>
          </a>
        </div>

        {/* Subscription Plans */}
        <h3 className="detail-section-title" id="plans">Subscription Plans</h3>
        <div style={{ padding: '16px 20px', background: 'var(--gray-50)', border: '1px solid var(--gray-100)', borderRadius: 'var(--radius-sm)', color: 'var(--gray-500)', marginBottom: 20, fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 18, flexShrink: 0 }}>ℹ️</span>
          Visit the gym in person to register for a membership plan.
        </div>
        <div className="plans-row">
          {(gym.plans || []).map((plan, i) => (
            <div key={i} className="plan-card" style={{ cursor: 'default' }}>
              <div className="plan-name">{plan.name}</div>
              <div className="plan-price">{plan.price.toLocaleString()} <small>ETB</small></div>
              <div className="plan-period">per {plan.period}</div>
            </div>
          ))}
        </div>

        {/* Reviews Section */}
        <div style={{ marginBottom: 40, borderTop: '1px solid var(--gray-100)', paddingTop: 40 }}>
          <h2 className="detail-section-title">Member Reviews</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
            <div style={{ fontSize: 48, fontWeight: 800, letterSpacing: -2 }}>{gym.rating}</div>
            <div>
              <div style={{ display: 'flex', color: '#F59E0B', marginBottom: 4 }}>
                {[1,2,3,4,5].map(i => <Icons.Star key={i} width={18} height={18} />)}
              </div>
              <div style={{ fontSize: 14, color: 'var(--gray-400)', fontWeight: 500 }}>Based on {gym.reviews} reviews</div>
            </div>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Mock Review 1 */}
            <div style={{ background: 'var(--gray-50)', padding: 20, borderRadius: 'var(--radius-sm)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>Abebe K.</div>
                <div style={{ color: 'var(--gray-400)', fontSize: 12 }}>2 days ago</div>
              </div>
              <div style={{ display: 'flex', color: '#F59E0B', marginBottom: 8 }}>
                {[1,2,3,4,5].map(i => <Icons.Star key={i} width={12} height={12} />)}
              </div>
              <p style={{ fontSize: 14, color: 'var(--gray-600)', lineHeight: 1.5 }}>Amazing facility! The smart door integration makes getting in so easy, and the equipment is top notch.</p>
            </div>
            {/* Mock Review 2 */}
            <div style={{ background: 'var(--gray-50)', padding: 20, borderRadius: 'var(--radius-sm)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>Sara T.</div>
                <div style={{ color: 'var(--gray-400)', fontSize: 12 }}>1 week ago</div>
              </div>
              <div style={{ display: 'flex', color: '#F59E0B', marginBottom: 8 }}>
                {[1,2,3,4].map(i => <Icons.Star key={i} width={12} height={12} />)}
              </div>
              <p style={{ fontSize: 14, color: 'var(--gray-600)', lineHeight: 1.5 }}>Great trainers and clean showers. Can get a bit crowded around 6 PM but otherwise perfect.</p>
            </div>
          </div>
          
          <button className="btn btn-outline" style={{ width: '100%', marginTop: 16, justifyContent: 'center', borderStyle: 'dashed' }}>
            Write a Review
          </button>
        </div>

        {/* Contact Section */}
        <h3 className="detail-section-title">Contact the Gym</h3>
        <div className="contact-row" style={{ display: 'flex', gap: 12, flexDirection: 'column' }}>
          {/* Primary Phone */}
          <a href={`tel:${gym.phone}`} className="contact-card" style={{ textDecoration: 'none' }}>
            <div className="contact-icon"><Icons.Phone width={20} height={20} /></div>
            <div>
              <div className="contact-label">Call</div>
              <div className="contact-value">{gym.phone || 'Phone not available'}</div>
            </div>
          </a>
          
          {/* Additional Phones */}
          {gym.additionalPhones?.map((phone, idx) => (
            <a key={`phone-${idx}`} href={`tel:${phone}`} className="contact-card" style={{ textDecoration: 'none' }}>
              <div className="contact-icon"><Icons.Phone width={20} height={20} /></div>
              <div>
                <div className="contact-label">Call (Alt)</div>
                <div className="contact-value">{phone}</div>
              </div>
            </a>
          ))}

          {/* Primary Email */}
          <a href={`mailto:${gym.email}`} className="contact-card" style={{ textDecoration: 'none' }}>
            <div className="contact-icon"><Icons.Mail width={20} height={20} /></div>
            <div>
              <div className="contact-label">Email</div>
              <div className="contact-value" style={{ wordBreak: 'break-all' }}>{gym.email || 'Email not available'}</div>
            </div>
          </a>

          {/* Additional Emails */}
          {gym.additionalEmails?.map((email, idx) => (
            <a key={`email-${idx}`} href={`mailto:${email}`} className="contact-card" style={{ textDecoration: 'none' }}>
              <div className="contact-icon"><Icons.Mail width={20} height={20} /></div>
              <div>
                <div className="contact-label">Email (Alt)</div>
                <div className="contact-value" style={{ wordBreak: 'break-all' }}>{email}</div>
              </div>
            </a>
          ))}
        </div>
      </div>

      {/* ---- STICKY CTA ---- */}
      <div className="sticky-cta">
        <div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Starting from</div>
          <div style={{ fontSize: 20, fontWeight: 900 }}>{gym.plans && gym.plans.length > 0 ? gym.plans[0].price.toLocaleString() : 'N/A'} ETB</div>
        </div>
        <button className="btn btn-primary btn-lg" onClick={() => { 
          document.getElementById('plans').scrollIntoView({ behavior: 'smooth' }); 
        }}>
          Select Plan <Icons.ArrowRight width={16} height={16} />
        </button>
      </div>

      {/* ---- PAYMENT BOTTOM SHEET ---- */}
      <div className={`pay-overlay ${showPayment ? 'open' : ''}`} onClick={resetPayment}>
        <div className="pay-sheet" onClick={e => e.stopPropagation()}>
          <div className="pay-handle" />

          {payStep === 'plan' && (
            <>
              <div className="pay-title">Choose a Plan</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {(gym.plans || []).map((plan, i) => (
                  <div key={i} className={`plan-card ${selectedPlan?.name === plan.name ? 'selected' : ''}`}
                    style={{ textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    onClick={() => setSelectedPlan(plan)}>
                    <div>
                      <div className="plan-name">{plan.name}</div>
                      <div className="plan-period">per {plan.period}</div>
                    </div>
                    <div className="plan-price" style={{ fontSize: 20 }}>{plan.price.toLocaleString()} <small>ETB</small></div>
                  </div>
                ))}
              </div>
              <button className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center' }}
                disabled={!selectedPlan} onClick={() => setPayStep('gateway')}>
                Continue <Icons.ArrowRight width={16} height={16} />
              </button>
            </>
          )}

          {payStep === 'gateway' && (
            <>
              <div className="pay-title">Payment Method</div>
              <div style={{ textAlign: 'center', marginBottom: 20 }}>
                <div style={{ fontSize: 28, fontWeight: 900 }}>{selectedPlan?.price.toLocaleString()} ETB</div>
                <div style={{ fontSize: 14, color: 'var(--gray-400)' }}>{selectedPlan?.name} — {gym.name}</div>
              </div>
              <div className="gateway-grid">
                {gateways.map(gw => (
                  <div key={gw.id} className={`gateway-card ${selectedGateway?.id === gw.id ? 'selected' : ''}`} onClick={() => setSelectedGateway(gw)}>
                    <div className="gateway-name">{gw.name}</div>
                    <div className="gateway-sub">{gw.desc}</div>
                  </div>
                ))}
              </div>
              <div className="form-group">
                <label className="form-label">Phone / Account Number</label>
                <input className="form-input" placeholder="+251 9XX XXX XXX" />
              </div>
              <button className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center' }}
                disabled={!selectedGateway} onClick={handlePay}>
                Pay {selectedPlan?.price.toLocaleString()} ETB
              </button>
              <div style={{ textAlign: 'center', marginTop: 12, fontSize: 12, color: 'var(--gray-400)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Icons.Shield width={12} height={12} style={{ color: 'var(--green)' }} />
                Secured by {selectedGateway?.name || 'Haiil'} — 256-bit SSL
              </div>
            </>
          )}

          {payStep === 'processing' && (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <div style={{
                width: 48, height: 48, border: '3px solid var(--gray-100)', borderTopColor: 'var(--purple)',
                borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 20px',
              }} />
              <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Processing Payment...</div>
              <div style={{ fontSize: 14, color: 'var(--gray-400)' }}>Please wait</div>
              <style>{`@keyframes spin { to { transform:rotate(360deg); } }`}</style>
            </div>
          )}

          {payStep === 'success' && (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <div style={{
                width: 72, height: 72, borderRadius: 20, background: 'rgba(34,197,94,0.1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px',
              }}>
                <Icons.Check width={32} height={32} style={{ color: 'var(--green)' }} />
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, marginBottom: 4 }}>Payment Successful!</div>
              <div style={{ fontSize: 14, color: 'var(--gray-400)', marginBottom: 4 }}>
                {selectedPlan?.name} subscription at <strong>{gym.name}</strong>
              </div>
              <div style={{ fontSize: 14, color: 'var(--gray-600)', fontWeight: 700, marginBottom: 24 }}>
                {selectedPlan?.price.toLocaleString()} ETB via {selectedGateway?.name}
              </div>
              <button className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center' }} onClick={resetPayment}>
                Done <Icons.Check width={16} height={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ---- FULLSCREEN LIGHTBOX ---- */}
      <div className={`lightbox-overlay ${isLightboxOpen ? 'open' : ''}`}>
        <div className="lightbox-header">
          <div style={{ fontSize: 14, fontWeight: 600 }}>{activeSlide + 1} / {gym.images.length}</div>
          <button className="lightbox-close" onClick={() => setIsLightboxOpen(false)}>
            <Icons.X width={20} height={20} />
          </button>
        </div>
        
        <div id="lightbox-slider" className="lightbox-slider" onScroll={(e) => {
          const scrollX = e.target.scrollLeft;
          const width = e.target.offsetWidth;
          const index = Math.round(scrollX / width);
          setActiveSlide(index);
        }}>
          {gym.images.map((img, i) => (
            <div key={i} className="lightbox-slide" id={`slide-${i}`}>
              <img src={img} alt="" />
            </div>
          ))}
        </div>

        <div className="lightbox-dots">
          {gym.images.map((_, i) => (
            <div key={i} className={`lightbox-dot ${activeSlide === i ? 'active' : ''}`} />
          ))}
        </div>
      </div>
    </>
  );
}
