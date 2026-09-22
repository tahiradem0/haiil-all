import { useState, useEffect } from 'react';
import { useAffiliateTracking } from '../hooks/useAffiliateTracking';

export default function CartPage({ cart, setCart, navigate, Icons }) {
  const { getReferralCode } = useAffiliateTracking();
  const [payStep, setPayStep] = useState('cart'); // cart | checkout | processing | success
  const [receiptData, setReceiptData] = useState(null);
  const [deliveryInfo, setDeliveryInfo] = useState({ name: '', phone: '', address: '' });
  const [deliveryFeeRate, setDeliveryFeeRate] = useState(500);

  useEffect(() => {
    fetchWithFailover('/admin/settings/MARKETPLACE_DELIVERY_FEE')
      .then(res => res.text())
      .then(text => {
        if (text && !isNaN(Number(text))) {
          setDeliveryFeeRate(Number(text));
        }
      })
      .catch(err => console.error('Failed to fetch delivery fee:', err));
  }, []);

  const updateQty = (id, delta) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(0, item.qty + delta);
        return { ...item, qty: newQty };
      }
      return item;
    }).filter(item => item.qty > 0));
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const delivery = subtotal > 0 ? (subtotal > 50000 ? 0 : deliveryFeeRate) : 0;
  const total = subtotal + delivery;

  const handleCheckout = () => {
    if (cart.length === 0) return;
    setPayStep('checkout');
  };

  const handlePlaceOrder = async () => {
    if (!deliveryInfo.name || !deliveryInfo.phone || !deliveryInfo.address) {
      alert('Please fill out all delivery details.');
      return;
    }

    setPayStep('processing');
    
    try {
      const res = await fetchWithFailover('/market/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerType: 'User',
          buyerId: deliveryInfo.name,
          items: cart.map(c => ({ productId: c.id, quantity: c.qty })),
          shippingAddress: deliveryInfo.address,
          contactPhone: deliveryInfo.phone,
          referralCode: getReferralCode() || undefined,
        })
      });

      if (res.ok) {
        const data = await res.json();
        
        if (data.checkout_url) {
          window.location.href = data.checkout_url;
        } else if (data.error) {
          alert('Checkout failed: ' + data.error);
          setPayStep('checkout');
        } else {
          // Fallback if Chapa didn't initialize but order created
          const orderId = data.order?.id || data.id || 'N/A';
          setTimeout(() => {
            setPayStep('success');
            setReceiptData({ 
              items: [...cart], subtotal, delivery, total, 
              orderId: orderId.slice(0, 8).toUpperCase(), 
              date: new Date().toLocaleDateString() 
            });
            setCart([]);
          }, 1500);
        }
      } else {
        try {
          const errData = await res.json();
          alert(`Checkout failed: ${errData.message || 'Unknown error'}`);
        } catch(e) {
          alert('Failed to place your order. Please try again.');
        }
        setPayStep('checkout');
      }
    } catch (err) {
      console.error(err);
      alert('Something went wrong. Please try again.');
      setPayStep('checkout');
    }
  };

  return (
    <>
      <div className="page-hero" style={{ paddingBottom: 24, textAlign: 'left' }}>
        <button className="detail-back" style={{ margin: '0 0 24px 0' }} onClick={() => navigate('shop')}>
          <Icons.ArrowLeft width={16} height={16} /> Continue Shopping
        </button>
        <h1 className="page-hero-title" style={{ fontSize: 36, textAlign: 'left' }}>Your Cart</h1>
        {cart.length > 0 && <p className="page-hero-sub" style={{ textAlign: 'left', margin: 0 }}>Review your items and proceed to checkout.</p>}
      </div>

      <div className="container" style={{ marginBottom: 40 }}>
        {cart.length === 0 && payStep === 'cart' ? (
          <div style={{ textAlign: 'center', padding: '64px 20px', background: 'var(--white)', borderRadius: 'var(--radius)', border: '1px solid var(--gray-100)' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--gray-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', color: 'var(--gray-400)' }}>
              <Icons.ShoppingCart width={32} height={32} />
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Your cart is empty</h2>
            <p style={{ color: 'var(--gray-400)', marginBottom: 24 }}>Looks like you haven't added any gear yet.</p>
            <button className="btn btn-primary btn-lg" onClick={() => navigate('shop')}>
              Browse Store
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 24 }}>
            {/* CART LIST */}
            {payStep === 'cart' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {cart.map(item => (
                  <div key={item.id} style={{ display: 'flex', gap: 16, padding: 16, background: 'var(--white)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-100)', alignItems: 'center' }}>
                    <img src={item.image} alt={item.name} style={{ width: 80, height: 80, objectFit: 'contain', background: 'var(--gray-50)', borderRadius: 'var(--radius-xs)', padding: 8 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>{item.name}</div>
                      <div style={{ fontSize: 14, color: 'var(--gray-600)', marginBottom: 8 }}>{item.price.toLocaleString()} ETB</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--gray-200)', borderRadius: 'var(--radius-full)' }}>
                          <button style={{ padding: '4px 12px', fontSize: 16 }} onClick={() => updateQty(item.id, -1)}>-</button>
                          <span style={{ fontSize: 14, fontWeight: 600, width: 24, textAlign: 'center' }}>{item.qty}</span>
                          <button style={{ padding: '4px 12px', fontSize: 16 }} onClick={() => updateQty(item.id, 1)}>+</button>
                        </div>
                      </div>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>
                      {(item.price * item.qty).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* CHECKOUT - Delivery Details Form */}
            {payStep === 'checkout' && (
              <div className="fade-up" style={{ background: 'var(--white)', padding: 24, borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-100)' }}>
                <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>Where should we deliver?</h3>
                <p style={{ fontSize: 14, color: 'var(--gray-400)', margin: '0 0 24px' }}>We'll deliver your order directly to your address.</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Full Name *</label>
                    <input className="form-input" placeholder="Your full name" value={deliveryInfo.name} onChange={e => setDeliveryInfo({...deliveryInfo, name: e.target.value})} />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Phone Number *</label>
                    <input className="form-input" placeholder="+251 9XX XXX XXX" value={deliveryInfo.phone} onChange={e => setDeliveryInfo({...deliveryInfo, phone: e.target.value})} />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Delivery Address *</label>
                    <textarea className="form-textarea" placeholder="City, Sub City, Woreda, Specific location..." style={{ minHeight: 80 }} value={deliveryInfo.address} onChange={e => setDeliveryInfo({...deliveryInfo, address: e.target.value})} />
                  </div>
                </div>
                
                <button className="btn btn-outline" style={{ marginTop: 24 }} onClick={() => setPayStep('cart')}>
                  <Icons.ArrowLeft width={16} height={16} /> Back to Cart
                </button>
              </div>
            )}

            {/* PROCESSING */}
            {payStep === 'processing' && (
              <div style={{ textAlign: 'center', padding: '60px 0', background: 'var(--white)', borderRadius: 'var(--radius)', border: '1px solid var(--gray-100)' }}>
                <div style={{
                  width: 56, height: 56, border: '4px solid var(--gray-100)', borderTopColor: 'var(--purple)',
                  borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 24px',
                }} />
                <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Placing your order...</div>
                <div style={{ fontSize: 15, color: 'var(--gray-400)' }}>Please wait a moment</div>
                <style>{`@keyframes spin { to { transform:rotate(360deg); } }`}</style>
              </div>
            )}

            {/* SUCCESS & RECEIPT */}
            {payStep === 'success' && receiptData && (
              <div className="fade-up" style={{ textAlign: 'center', margin: '0 auto', maxWidth: 480, width: '100%' }}>
                <div style={{ background: 'var(--white)', borderRadius: '16px 16px 0 0', border: '1px solid var(--gray-200)', borderBottom: '2px dashed var(--gray-300)', padding: '32px 24px', position: 'relative' }}>
                  <div style={{ width: 64, height: 64, borderRadius: 20, background: 'rgba(52, 199, 89, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                    <Icons.Check width={32} height={32} style={{ color: 'var(--green)' }} />
                  </div>
                  <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 4, color: 'var(--green)' }}>Order Placed!</h2>
                  <div style={{ fontSize: 14, color: 'var(--gray-400)', marginBottom: 32 }}>Order #{receiptData.orderId} — We'll deliver it to you soon!</div>

                  <div style={{ textAlign: 'left', marginBottom: 24 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--gray-400)', letterSpacing: 1, marginBottom: 12 }}>Items Ordered</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {receiptData.items.map(item => (
                        <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                          <span>{item.qty}x {item.name}</span>
                          <span style={{ fontWeight: 600 }}>{(item.price * item.qty).toLocaleString()} ETB</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ textAlign: 'left', borderTop: '1px solid var(--gray-100)', paddingTop: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--gray-500)', marginBottom: 8 }}>
                      <span>Subtotal</span><span>{receiptData.subtotal.toLocaleString()} ETB</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--gray-500)', marginBottom: 16 }}>
                      <span>Delivery Fee</span><span>{receiptData.delivery === 0 ? 'Free' : `${receiptData.delivery.toLocaleString()} ETB`}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 800 }}>
                      <span>Total</span><span>{receiptData.total.toLocaleString()} ETB</span>
                    </div>
                  </div>
                  
                  <div style={{ position: 'absolute', bottom: -12, left: -12, width: 24, height: 24, borderRadius: '50%', background: 'var(--gray-50)', borderRight: '1px solid var(--gray-200)' }}></div>
                  <div style={{ position: 'absolute', bottom: -12, right: -12, width: 24, height: 24, borderRadius: '50%', background: 'var(--gray-50)', borderLeft: '1px solid var(--gray-200)' }}></div>
                </div>

                <div style={{ background: 'var(--gray-50)', borderRadius: '0 0 16px 16px', border: '1px solid var(--gray-200)', borderTop: 'none', padding: '24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--gray-500)' }}>
                    <span>Date: {receiptData.date}</span>
                    <span>Pay on Delivery</span>
                  </div>
                  <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                    <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => navigate('shop')}>
                      Continue Shopping
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ORDER SUMMARY SIDEBAR */}
            {(payStep === 'cart' || payStep === 'checkout') && (
              <div style={{ background: 'var(--gray-50)', padding: 24, borderRadius: 'var(--radius)', border: '1px solid var(--gray-100)', alignSelf: 'start' }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20 }}>Order Summary</h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, color: 'var(--gray-600)', fontSize: 15 }}>
                  <span>Subtotal</span>
                  <span style={{ fontWeight: 600, color: 'var(--black)' }}>{subtotal.toLocaleString()} ETB</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20, color: 'var(--gray-600)', fontSize: 15 }}>
                  <span>Delivery Fee</span>
                  <span style={{ fontWeight: 600, color: 'var(--black)' }}>{delivery === 0 ? 'Free' : `${delivery.toLocaleString()} ETB`}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, borderTop: '1px solid var(--gray-200)', marginBottom: 24 }}>
                  <span style={{ fontSize: 16, fontWeight: 700 }}>Total</span>
                  <span style={{ fontSize: 24, fontWeight: 700 }}>{total.toLocaleString()} ETB</span>
                </div>

                {payStep === 'cart' ? (
                  <button className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center' }} onClick={handleCheckout}>
                    Proceed to Checkout <Icons.ArrowRight width={16} height={16} />
                  </button>
                ) : (
                  <button className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center' }} disabled={!deliveryInfo.name || !deliveryInfo.phone || !deliveryInfo.address} onClick={handlePlaceOrder}>
                    Place Order — {total.toLocaleString()} ETB
                  </button>
                )}
                
                {payStep === 'checkout' && (
                  <div style={{ textAlign: 'center', marginTop: 16, fontSize: 12, color: 'var(--gray-400)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                    <Icons.Shield width={14} height={14} style={{ color: 'var(--green)' }} />
                    Pay on delivery · Free returns
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      
      <style>{`
        @media (min-width: 768px) {
          .container > div[style*="grid-template-columns: 1fr"] {
            grid-template-columns: 2fr 1fr !important;
            align-items: start;
          }
        }
      `}</style>
    </>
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
