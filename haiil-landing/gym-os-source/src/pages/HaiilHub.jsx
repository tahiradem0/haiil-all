import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Search, Eye, Flame, Award, CheckCircle, Clock, XCircle, MapPin, Star, Image as ImageIcon, Upload, ShoppingCart, Target, Plus, X } from 'lucide-react';
import { useGym } from '../context/GymContext';
import { fetchWithFailover } from '../utils/api';

const HaiilHub = () => {
  const { members, gymProfile, equipmentRequests, updateGymProfile } = useGym();
  const [activeTab, setActiveTab] = useState('listing');
  const [wholesaleProducts, setWholesaleProducts] = React.useState([]);
  const [activeRules, setActiveRules] = React.useState([]);

  React.useEffect(() => {
    fetchWithFailover('/market/products')
      .then(res => res.json())
      .then(data => {
        // Show B2B products and public products to gyms
        setWholesaleProducts(data);
      })
      .catch(err => console.error(err));

    fetchWithFailover('/admin/gamification/rules')
      .then(res => res.json())
      .then(data => {
        // Filter rules that are active
        setActiveRules(data.filter(r => r.status === 'Active'));
      })
      .catch(err => console.error(err));
  }, []);

  const minTarget = activeRules.length > 0 ? Math.min(...activeRules.map(r => r.targetDays)) : 7;
  const streakMembers = members
    .filter((m) => m.workoutStats && m.workoutStats.currentStreak >= minTarget)
    .sort((a, b) => b.workoutStats.currentStreak - a.workoutStats.currentStreak);

  const handleGalleryUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    
    // Convert to base64 for now
    const base64Files = await Promise.all(files.map(file => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });
    }));

    const newGallery = [...(gymProfile.gallery || []), ...base64Files].slice(0, 5); // Limit to 5 images
    await updateGymProfile({ ...gymProfile, gallery: newGallery });
    toast.success('Gallery updated!');
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      await updateGymProfile({ ...gymProfile, logoUrl: reader.result });
      toast.success('Logo updated!');
    };
    reader.readAsDataURL(file);
  };

  const handleLocationUpdate = async () => {
    // Mock asking for location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          await updateGymProfile({
            ...gymProfile,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
          toast.success('Location pinned to your current GPS coordinates!');
        },
        () => toast.error('Failed to get location')
      );
    } else {
      toast.error('Geolocation is not supported by your browser');
    }
  };


  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800 }}>Haiil Hub</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manage your public directory listing and B2B procurement.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button 
            className={`btn ${activeTab === 'listing' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('listing')}
          >
            <Search size={16} /> Directory Listing
          </button>
          <button 
            className={`btn ${activeTab === 'procurement' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('procurement')}
          >
            <ShoppingCart size={16} /> B2B Procurement
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '32px' }}>
        <div style={{ flex: 2, display: 'flex', flexDirection: 'column', gap: '32px' }}>
          
          {activeTab === 'listing' && (
            <>
              {/* Gym Search Listing Preview */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '24px', borderBottom: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Search size={20} /> Search Listing Preview
                </h3>
                <span className="badge badge-primary" style={{ fontSize: '11px' }}>How users see your gym</span>
              </div>
            </div>
            <div style={{ padding: '24px' }}>
              <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
                  <label style={{ width: 80, height: 80, borderRadius: 'var(--radius-md)', background: 'var(--primary-faint)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: 'pointer', position: 'relative' }} title="Upload Gym Logo">
                    {gymProfile.logoUrl ? (
                      <img src={gymProfile.logoUrl} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect width="40" height="40" rx="10" fill="var(--primary-light)" />
                        <path d="M12 12v16M12 20h8M28 12v16M20 28h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                    <div style={{ position: 'absolute', bottom: 0, width: '100%', background: 'rgba(0,0,0,0.5)', color: 'white', fontSize: '10px', textAlign: 'center', padding: '2px 0' }}>Edit Logo</div>
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogoUpload} />
                  </label>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <h2 style={{ fontSize: '20px', fontWeight: 800 }}>{gymProfile.name}</h2>
                    {gymProfile.registrationStatus === 'Verified' && <CheckCircle size={16} color="var(--success)" />}
                  </div>
                  <p style={{ fontSize: '14px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
                    <MapPin size={14} /> {gymProfile.address}
                  </p>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '16px' }}>
                    {Number(gymProfile.haiilRating) > 0 && (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Star size={14} color="var(--warning)" fill="var(--warning)" />
                          <span style={{ fontWeight: 700, fontSize: '14px' }}>{Number(gymProfile.haiilRating).toFixed(1)}</span>
                        </div>
                        <span style={{ color: 'var(--border-color)' }}>·</span>
                      </>
                    )}
                    <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{gymProfile.openingTime} – {gymProfile.closingTime}</span>
                    <span style={{ color: 'var(--border-color)' }}>·</span>
                    <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Hub Score: {gymProfile.hubScore}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {['Cardio', 'Free Weights', 'Group Classes', 'Sauna', 'Smart Door'].map((tag) => (
                      <span key={tag} className="badge badge-primary" style={{ fontSize: '11px', background: 'var(--primary-faint)', color: 'var(--primary-light)' }}>{tag}</span>
                    ))}
                  </div>
                </div>
              </div>
              
              <div style={{ marginTop: '24px', display: 'flex', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '8px' }}>Photo Gallery</h4>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {(gymProfile.gallery || []).map((img, i) => (
                      <div key={i} style={{ position: 'relative', width: 60, height: 60, flexShrink: 0 }}>
                        <img src={img} alt={`Gallery ${i}`} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} />
                        <button 
                          onClick={() => {
                            const newGallery = gymProfile.gallery.filter((_, index) => index !== i);
                            updateGymProfile({ ...gymProfile, gallery: newGallery });
                            toast.success('Image removed');
                          }}
                          style={{
                            position: 'absolute', top: 2, right: 2, width: 18, height: 18, 
                            borderRadius: '50%', background: 'rgba(220, 38, 38, 0.9)', color: 'white',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', 
                            border: '1.5px solid white', cursor: 'pointer', padding: 0,
                            zIndex: 10, fontSize: '11px', fontWeight: 700, lineHeight: 1,
                            boxShadow: '0 1px 3px rgba(0,0,0,0.4)'
                          }}
                          title="Remove image"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <label style={{ width: 60, height: 60, border: '1px dashed var(--border-color)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: 'var(--bg-hover)' }}>
                      <Plus size={20} color="var(--text-muted)" />
                      <input type="file" multiple accept="image/*" style={{ display: 'none' }} onChange={handleGalleryUpload} />
                    </label>
                  </div>
                </div>

                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '8px' }}>Location GPS Coordinates</h4>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <div className="input-field" style={{ flex: 1, fontSize: '13px', background: 'var(--bg-hover)', color: 'var(--text-secondary)' }}>
                      {gymProfile.latitude ? `${gymProfile.latitude.toFixed(4)}, ${gymProfile.longitude.toFixed(4)}` : 'Not Set'}
                    </div>
                    <button className="btn btn-secondary" onClick={handleLocationUpdate} style={{ padding: '8px' }}>
                      <Target size={16} /> Pin Current
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '20px', padding: '16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  <Eye size={12} style={{ display: 'inline', position: 'relative', top: 2, marginRight: 4 }} />
                  This is how your gym appears when Haiil app users search for gyms. Hub Score is calculated automatically by Haiil based on your integrations.
                </p>
              </div>
            </div>
          </div>
          </>
          )}

          {activeTab === 'procurement' && (
            <div className="card" style={{ flex: 1 }}>
              <div style={{ padding: '24px', borderBottom: '1px solid var(--border-color)' }}>
                <h3 style={{ fontSize: '18px', fontWeight: 700 }}>Haiil Wholesale Procurement</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Buy wholesale products and smart hardware directly from Haiil HQ.</p>
              </div>
              <div style={{ padding: '24px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                {wholesaleProducts.length === 0 ? (
                  <p style={{ gridColumn: 'span 2', color: 'var(--text-secondary)' }}>No wholesale products available yet.</p>
                ) : (
                  wholesaleProducts.map(product => (
                    <div key={product.id} style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column' }}>
                      <span className="badge badge-primary" style={{ fontSize: '10px', marginBottom: '8px', alignSelf: 'flex-start' }}>{product.category}</span>
                      <h4 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '8px' }}>{product.title}</h4>
                      {product.imageUrls && product.imageUrls.length > 0 && (
                        <div style={{ width: '100%', height: 120, background: 'var(--bg-hover)', borderRadius: '8px', marginBottom: '12px', overflow: 'hidden' }}>
                          <img src={product.imageUrls[0]} alt={product.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                      )}
                      <p style={{ fontSize: '18px', fontWeight: 800, color: 'var(--primary-light)', marginBottom: '16px', marginTop: 'auto' }}>
                        ${product.price.toLocaleString()}
                      </p>
                      <button className="btn btn-primary" style={{ width: '100%' }} onClick={async () => {
                        try {
                          const res = await fetchWithFailover('/market/checkout', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              buyerType: 'Gym',
                              buyerId: gymProfile.id,
                              items: [{ productId: product.id, quantity: 1 }],
                              returnUrl: `${window.location.origin}/marketplace/verify`,
                            })
                          });
                          const data = await res.json().catch(() => ({}));
                          if (!res.ok || data.error) {
                            toast.error(data.message || data.error || 'Checkout failed');
                            return;
                          }
                          if (data.checkout_url) {
                            window.location.href = data.checkout_url;
                          } else {
                            toast.success(`${product.title} ordered from HQ!`);
                          }
                        } catch {
                          toast.error('Checkout failed');
                        }
                      }}>
                        <ShoppingCart size={14} /> Buy Now
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Equipment Requests from HQ */}
          <div className="card">
            <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px' }}>Equipment Requests to HQ</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              Track machine submissions sent to Haiil Central for exercise library integration.
            </p>
            {equipmentRequests.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {equipmentRequests.map((req) => (
                  <div key={req.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                    <div>
                      <p style={{ fontWeight: 600, fontSize: '14px' }}>{req.machineName}</p>
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{req.type} · Submitted {req.submittedDate}</p>
                    </div>
                    <span className={`badge ${req.status === 'Approved' ? 'badge-success' : req.status === 'Rejected' ? 'badge-warning' : 'badge-primary'}`} style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      {req.status === 'Approved' ? <CheckCircle size={12} /> : req.status === 'Rejected' ? <XCircle size={12} /> : <Clock size={12} />}
                      {req.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px' }}>No requests submitted yet.</p>
            )}
          </div>
        </div>

        {/* Right Column — Streak Milestones */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '32px' }}>
          <div className="card" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div className="section-header" style={{ marginBottom: '24px' }}>
              <div className="title-group" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Flame className="icon primary" size={24} color="var(--warning)" />
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>Streak Milestones</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>Members who reached a streak milestone.</p>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
              {streakMembers.length > 0 ? streakMembers.map((member, i) => {
                const reachedRules = activeRules.filter(r => r.targetDays <= member.workoutStats.currentStreak);
                const highestReward = reachedRules.length > 0 
                  ? reachedRules.reduce((prev, curr) => (prev.targetDays > curr.targetDays) ? prev : curr).reward 
                  : null;

                return (
                  <div key={member.id} style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px', background: 'var(--bg-hover)', borderRadius: '16px' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: i === 0 ? 'var(--warning)' : 'var(--bg-card)', color: i === 0 ? 'var(--bg-main)' : 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
                      {member.name.charAt(0)}
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: '15px', fontWeight: 700 }}>{member.name}</p>
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{member.workoutStats.totalSessions} total sessions</p>
                    </div>
                    <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                      <p style={{ fontSize: '16px', fontWeight: 800, color: 'var(--warning)' }}>{member.workoutStats.currentStreak} 🔥</p>
                      {highestReward && (
                        <span style={{ fontSize: '11px', background: 'var(--warning-faint)', color: 'var(--warning)', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                          Reward: {highestReward}
                        </span>
                      )}
                    </div>
                  </div>
                );
              }) : (
                <div className="empty-state" style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)' }}>
                  <Flame size={48} color="var(--border-color)" />
                  <p>No members with active milestones yet.</p>
                </div>
              )}
            </div>

            {streakMembers.length > 0 && (
              <button className="btn btn-primary" style={{ width: '100%', marginTop: '24px' }} onClick={() => {
                toast.success(`Reward notification sent to members!`);
              }}>
                <Award size={16} /> Send Streak Rewards
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HaiilHub;
