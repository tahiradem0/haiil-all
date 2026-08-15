import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Save, Building, Key, CreditCard, Wifi, WifiOff, Download, Shield, ExternalLink, Dumbbell, Plus, Trash2, Edit2, Image as ImageIcon, Upload, Wallet, LogOut } from 'lucide-react';
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { useGym } from '../context/GymContext';

const Settings = () => {
  const { gymProfile, updateGymProfile, fetchGymCapacity, adminId, subscriptionPlans, addPlan, updatePlan, deletePlan, processPayment, logout } = useGym();
  const [activeSection, setActiveSection] = useState('profile');
  const [showChapaModal, setShowChapaModal] = useState(false);
  const [chapaLoading, setChapaLoading] = useState(false);
  const [subscriptionPayMethod, setSubscriptionPayMethod] = useState('chapa');
  const navigate = useNavigate();

  const { isExpired, isPaymentDue } = useMemo(() => {
    if (!gymProfile?.haiilPlan?.nextPayment) return { isExpired: true, isPaymentDue: true };
    const dueDate = new Date(gymProfile.haiilPlan.nextPayment);
    const now = new Date();
    const diffDays = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));
    return {
      isExpired: diffDays <= 0,
      isPaymentDue: diffDays <= 3
    };
  }, [gymProfile?.haiilPlan?.nextPayment]);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: gymProfile.name || '',
    phone: gymProfile.phone || '',
    address: gymProfile.address || '',
    openingTime: gymProfile.openingTime || '06:00',
    closingTime: gymProfile.closingTime || '22:00',
    maxCapacity: gymProfile.maxCapacity || 80,
    logoUrl: gymProfile.logoUrl || '',
    additionalPhones: gymProfile.additionalPhones ? gymProfile.additionalPhones.join(', ') : '',
    additionalEmails: gymProfile.additionalEmails ? gymProfile.additionalEmails.join(', ') : '',
  });

  const hasInitialized = React.useRef(false);

  React.useEffect(() => {
    if (gymProfile && !hasInitialized.current) {
      hasInitialized.current = true;
      setProfileForm({
        name: gymProfile.name || '',
        phone: gymProfile.phone || '',
        address: gymProfile.address || '',
        openingTime: gymProfile.openingTime || '06:00',
        closingTime: gymProfile.closingTime || '22:00',
        maxCapacity: gymProfile.maxCapacity || 80,
        logoUrl: gymProfile.logoUrl || '',
        additionalPhones: gymProfile.additionalPhones ? gymProfile.additionalPhones.join(', ') : '',
        additionalEmails: gymProfile.additionalEmails ? gymProfile.additionalEmails.join(', ') : '',
      });
    }
  }, [gymProfile]);

  // Plans form state
  const [editingPlan, setEditingPlan] = useState(null);
  const [showAddPlanForm, setShowAddPlanForm] = useState(false);
  const [planForm, setPlanForm] = useState({
    name: '',
    price: '',
    currency: 'ETB',
    duration: '1 Month',
    features: '',
  });

  const handleSaveProfile = async () => {
    try {
      // In a real app with Cloudinary:
      // if (profileForm.logoUrl.startsWith('data:image')) {
      //   const uploadedUrl = await uploadToCloudinary(profileForm.logoUrl);
      //   profileForm.logoUrl = uploadedUrl;
      // }
      const payload = {
        ...profileForm,
        additionalPhones: profileForm.additionalPhones.split(',').map(s => s.trim()).filter(Boolean),
        additionalEmails: profileForm.additionalEmails.split(',').map(s => s.trim()).filter(Boolean),
      };
      const success = await updateGymProfile(payload);
      if (success) {
        toast.success('General Profile saved successfully to database!');
        if (fetchGymCapacity) fetchGymCapacity();
      } else {
        throw new Error('Backend sync failed');
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to sync profile settings with database.');
    }
  };

  const handleSavePlan = async () => {
    if (!planForm.name || !planForm.price) {
      toast.error('Plan name and price are required.');
      return;
    }

    const payload = {
      name: planForm.name,
      price: parseFloat(planForm.price) || 0,
      currency: planForm.currency,
      duration: planForm.duration,
      features: planForm.features ? planForm.features.split(',').map(f => f.trim()).filter(Boolean) : [],
    };

    if (editingPlan) {
      const success = await updatePlan(editingPlan.id, payload);
      if (success) {
        toast.success(`Plan "${planForm.name}" updated successfully!`);
        setEditingPlan(null);
      } else {
        toast.error('Failed to update plan');
      }
    } else {
      const success = await addPlan(payload);
      if (success) {
        toast.success(`Plan "${planForm.name}" created successfully!`);
        setShowAddPlanForm(false);
      } else {
        toast.error('Failed to create plan');
      }
    }
  };

  const handleTogglePlanActive = async (plan) => {
    const success = await updatePlan(plan.id, { active: !plan.active });
    if (success) {
      toast.success(`Plan "${plan.name}" ${!plan.active ? 'activated' : 'deactivated'}!`);
    } else {
      toast.error('Failed to update plan status');
    }
  };

  const handleDeletePlan = async (planId) => {
    if (window.confirm('Are you sure you want to permanently delete this plan?')) {
      const success = await deletePlan(planId);
      if (success) {
        toast.success('Plan deleted successfully!');
      } else {
        toast.error('Failed to delete plan');
      }
    }
  };

  // handleChapaPayment is now a real Chapa hosted form in the modal below

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error('Image must be less than 2MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfileForm({ ...profileForm, logoUrl: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const sections = [
    { id: 'profile', label: 'General Profile', icon: Building, desc: 'Gym name, location, and hours', color: 'var(--primary-light)', bg: 'var(--primary-faint)' },
    { id: 'plans', label: 'Membership Plans', icon: Dumbbell, desc: 'Configure membership pricing & terms', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.1)' },
    { id: 'hardware', label: 'Smart Door Hardware', icon: Key, desc: 'Device status and firmware', color: 'var(--success)', bg: 'rgba(16, 185, 129, 0.1)' },
    { id: 'subscription', label: 'Haiil Subscription', icon: CreditCard, desc: 'Your Haiil OS plan and invoices', color: 'var(--warning)', bg: 'rgba(245, 158, 11, 0.1)' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 800 }}>Gym Settings</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Configure your gym profile, hardware, and Haiil subscription.</p>
      </div>

      <div style={{ display: 'flex', gap: '24px' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {sections.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                className="card glass-panel"
                style={{
                  display: 'flex', alignItems: 'center', gap: '16px', textAlign: 'left', cursor: 'pointer',
                  border: activeSection === s.id ? `1px solid ${s.color}` : '1px solid var(--border-color)',
                }}
                onClick={() => setActiveSection(s.id)}
              >
                <div style={{ padding: '12px', background: s.bg, color: s.color, borderRadius: '12px' }}><Icon size={24} /></div>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700 }}>{s.label}</h3>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{s.desc}</p>
                </div>
              </button>
            );
          })}
          
          <div style={{ marginTop: 'auto', paddingTop: '24px' }}>
            <button
              onClick={() => {
                logout();
                toast.success('Logged out successfully');
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                padding: '14px',
                borderRadius: '12px',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                background: 'rgba(239, 68, 68, 0.05)',
                color: '#ef4444',
                fontWeight: 600,
                fontSize: '15px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.05)'}
            >
              <LogOut size={18} /> Logout
            </button>
          </div>
        </div>

        <div style={{ flex: 2 }}>
          {/* General Profile */}
          {activeSection === 'profile' && (
            <div className="card glass-panel" style={{ height: '100%' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '20px' }}>General Profile</h2>
              
              <div style={{ display: 'flex', gap: '24px', marginBottom: '24px', alignItems: 'flex-start' }}>
                <div style={{ 
                  width: 100, height: 100, borderRadius: 'var(--radius-md)', 
                  background: 'var(--bg-hover)', border: '1px dashed var(--border-color)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  overflow: 'hidden', position: 'relative'
                }}>
                  {profileForm.logoUrl ? (
                    <img src={profileForm.logoUrl} alt="Gym Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <ImageIcon size={32} color="var(--text-muted)" />
                  )}
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '8px' }}>Gym Logo</h3>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                    This logo will be displayed on the public Explore Gyms map and your Gym Profile.
                  </p>
                  <label className="btn btn-secondary" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <Upload size={14} /> Upload New Logo
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogoUpload} />
                  </label>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Primary Email (Login) - <span style={{color: 'var(--text-muted)'}}>Cannot be edited</span></label>
                  <input type="text" className="input-field" value={gymProfile.email || ''} readOnly style={{ opacity: 0.6, cursor: 'not-allowed' }} />
                </div>
                <div className="form-group">
                  <label>Password - <span style={{color: 'var(--text-muted)'}}>Cannot be edited here</span></label>
                  <input type="password" className="input-field" value="••••••••••••" readOnly style={{ opacity: 0.6, cursor: 'not-allowed' }} />
                </div>
                <div className="form-group">
                  <label>Gym Name</label>
                  <input type="text" className="input-field" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Primary Contact Phone</label>
                  <input type="text" className="input-field" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Additional Phones <span style={{fontWeight: 400, color: 'var(--text-muted)'}}>(comma separated)</span></label>
                  <input type="text" className="input-field" placeholder="+251911..., +251922..." value={profileForm.additionalPhones} onChange={(e) => setProfileForm({ ...profileForm, additionalPhones: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Additional Emails <span style={{fontWeight: 400, color: 'var(--text-muted)'}}>(comma separated)</span></label>
                  <input type="text" className="input-field" placeholder="support@..., info@..." value={profileForm.additionalEmails} onChange={(e) => setProfileForm({ ...profileForm, additionalEmails: e.target.value })} />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Physical Address</label>
                  <input type="text" className="input-field" value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} />
                </div>
              </div>
              <h3 style={{ fontSize: '14px', fontWeight: 600, marginTop: '24px', marginBottom: '16px' }}>Operating Hours</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Opening Time</label>
                  <input type="time" className="input-field" value={profileForm.openingTime} onChange={(e) => setProfileForm({ ...profileForm, openingTime: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Closing Time</label>
                  <input type="time" className="input-field" value={profileForm.closingTime} onChange={(e) => setProfileForm({ ...profileForm, closingTime: e.target.value })} />
                </div>
              </div>
              <div className="form-group" style={{ marginTop: '16px' }}>
                <label>Max Capacity</label>
                <input type="number" className="input-field" value={profileForm.maxCapacity} onChange={(e) => setProfileForm({ ...profileForm, maxCapacity: parseInt(e.target.value, 10) || 0 })} style={{ maxWidth: '200px' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px' }}>
                <button className="btn btn-primary" onClick={handleSaveProfile}><Save size={16} /> Save Changes</button>
              </div>
            </div>
          )}

          {/* Membership Plans */}
          {activeSection === 'plans' && (
            <div className="card glass-panel" style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Membership Plans</h2>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Manage your gym house subscription plan offers.</p>
                </div>
                {!showAddPlanForm && !editingPlan && (
                  <button className="btn btn-primary" onClick={() => {
                    setPlanForm({ name: '', price: '', currency: 'ETB', duration: '1 Month', features: '' });
                    setShowAddPlanForm(true);
                  }}>
                    <Plus size={16} /> Add New Plan
                  </button>
                )}
              </div>

              {/* Add/Edit Plan Form */}
              {(showAddPlanForm || editingPlan) && (
                <div style={{ background: 'var(--bg-main)', padding: '20px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 700 }}>
                    {editingPlan ? `Edit Subscription Plan: ${editingPlan.name}` : 'Create a New Plan'}
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div className="form-group">
                      <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Plan Name *</label>
                      <input 
                        type="text" 
                        className="input-field" 
                        placeholder="e.g. Basic, Premium, Annual VIP" 
                        value={planForm.name} 
                        onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} 
                      />
                    </div>
                    <div className="form-group">
                      <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Price (ETB) *</label>
                      <input 
                        type="number" 
                        className="input-field" 
                        placeholder="e.g. 2000" 
                        value={planForm.price} 
                        onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })} 
                      />
                    </div>
                    <div className="form-group">
                      <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Duration *</label>
                      <select 
                        className="input-field" 
                        value={planForm.duration} 
                        onChange={(e) => setPlanForm({ ...planForm, duration: e.target.value })}
                        style={{ height: '42px' }}
                      >
                        <option value="1 Month">1 Month</option>
                        <option value="3 Months">3 Months</option>
                        <option value="6 Months">6 Months</option>
                        <option value="12 Months">12 Months</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Features (comma-separated)</label>
                      <input 
                        type="text" 
                        className="input-field" 
                        placeholder="e.g. Gym access, Free Locker, Group class" 
                        value={planForm.features} 
                        onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })} 
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
                    <button className="btn btn-secondary" onClick={() => {
                      setShowAddPlanForm(false);
                      setEditingPlan(null);
                    }}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSavePlan}>
                      <Save size={16} /> {editingPlan ? 'Save Changes' : 'Create Plan'}
                    </button>
                  </div>
                </div>
              )}

              {/* Plans List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {subscriptionPlans.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)' }}>
                    No membership plans configured. Add a plan to start.
                  </div>
                ) : (
                  subscriptionPlans.map((plan) => (
                    <div 
                      key={plan.id} 
                      style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        padding: '20px', 
                        background: plan.active ? 'var(--bg-card)' : 'rgba(0,0,0,0.02)', 
                        border: '1px solid var(--border-color)', 
                        borderRadius: 'var(--radius-md)',
                        opacity: plan.active ? 1 : 0.75,
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>{plan.name}</h3>
                          <span className="badge badge-primary" style={{ fontSize: '11px' }}>{plan.duration}</span>
                          {!plan.active && <span className="badge badge-warning" style={{ fontSize: '11px' }}>Inactive</span>}
                        </div>
                        <h2 style={{ fontSize: '24px', fontWeight: 800, margin: 0, color: 'var(--primary-light)' }}>
                          {plan.price} <span style={{ fontSize: '14px', fontWeight: 500 }}>{plan.currency}</span>
                        </h2>
                        {plan.features && plan.features.length > 0 && (
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                            {plan.features.map((feat, idx) => (
                              <span 
                                key={idx} 
                                style={{ 
                                  fontSize: '11px', 
                                  padding: '2px 8px', 
                                  background: 'var(--bg-hover)', 
                                  border: '1px solid var(--border-color)', 
                                  borderRadius: '4px',
                                  color: 'var(--text-secondary)',
                                  fontWeight: 500
                                }}
                              >
                                {feat}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '6px 12px', fontSize: '13px' }} 
                          onClick={() => {
                            setEditingPlan(plan);
                            setPlanForm({
                              name: plan.name,
                              price: plan.price.toString(),
                              currency: plan.currency,
                              duration: plan.duration,
                              features: (plan.features || []).join(', '),
                            });
                            setShowAddPlanForm(false);
                          }}
                        >
                          <Edit2 size={14} /> Edit
                        </button>
                        <button 
                          className="btn btn-secondary" 
                          style={{ 
                            padding: '6px 12px', 
                            fontSize: '13px', 
                            color: plan.active ? 'var(--warning)' : 'var(--success)',
                            borderColor: plan.active ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.3)'
                          }} 
                          onClick={() => handleTogglePlanActive(plan)}
                        >
                          {plan.active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '6px 12px', fontSize: '13px', color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.3)' }} 
                          onClick={() => handleDeletePlan(plan.id)}
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Hardware Status */}
          {activeSection === 'hardware' && (
            <div className="card glass-panel" style={{ height: '100%' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>Smart Door Hardware</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px',
                  background: gymProfile.hardware.status === 'Online' ? 'rgba(16, 185, 129, 0.05)' : 'rgba(239, 68, 68, 0.05)',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${gymProfile.hardware.status === 'Online' ? 'var(--success)' : 'var(--danger)'}`,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {gymProfile.hardware.status === 'Online' ? <Wifi size={24} color="var(--success)" /> : <WifiOff size={24} color="var(--danger)" />}
                    <div>
                      <h3 style={{ fontSize: '16px', fontWeight: 700 }}>Connection Status</h3>
                      <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Last ping: {gymProfile.hardware.lastPing}</p>
                    </div>
                  </div>
                  <span className={`badge ${gymProfile.hardware.status === 'Online' ? 'badge-success' : 'badge-warning'}`} style={{ padding: '8px 16px', fontSize: '14px' }}>
                    {gymProfile.hardware.status}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div style={{ padding: '20px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '8px' }}>Serial Number</p>
                    <p style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '15px' }}>{gymProfile.hardware.smartDoorSerial}</p>
                  </div>
                  <div style={{ padding: '20px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '8px' }}>Firmware Version</p>
                    <p style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '15px' }}>{gymProfile.hardware.firmware}</p>
                  </div>
                </div>
                <div style={{ padding: '16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)', marginTop: '8px' }}>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    Hardware is managed by Haiil HQ. For firmware updates, replacements, or troubleshooting, contact Haiil support.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Haiil Subscription */}
          {activeSection === 'subscription' && (
            <div className="card glass-panel" style={{ height: '100%' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '24px' }}>Haiil Subscription</h2>
              
              {/* Current Plan */}
              <div style={{ padding: '24px', background: 'var(--primary-faint)', borderRadius: 'var(--radius-md)', border: '1px solid var(--primary-light)', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Shield size={20} color="var(--primary-light)" />
                    <h3 style={{ fontSize: '16px', fontWeight: 700 }}>Current Plan: {gymProfile.haiilPlan?.tier || 'Basic'}</h3>
                  </div>
                </div>
                <h2 style={{ fontSize: '32px', fontWeight: 800, color: 'var(--primary-light)', marginBottom: '8px' }}>
                  {typeof gymProfile.haiilPlan?.price === 'number' ? `${gymProfile.haiilPlan.price.toLocaleString()} ETB/mo` : gymProfile.haiilPlan?.price || '—'}
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>Next payment: {gymProfile.haiilPlan?.nextPayment || '—'}</p>
                <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                  {(gymProfile.haiilPlan?.features || []).map((f, i) => (
                    <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                      <span style={{ color: 'var(--success)' }}>✔</span> {f}
                    </li>
                  ))}
                </ul>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button 
                    className="btn btn-primary" 
                    style={{ flex: 1, opacity: !isPaymentDue ? 0.6 : 1, cursor: !isPaymentDue ? 'not-allowed' : 'pointer' }} 
                    onClick={() => {
                      if (isPaymentDue) {
                        navigate('/payment');
                      }
                    }}
                    title={!isPaymentDue ? "You have paid this month's bill" : ""}
                    disabled={!isPaymentDue}
                  >
                    <CreditCard size={16} /> Manage Subscription — Pay Now
                  </button>
                </div>
              </div>

              {/* Invoice History */}
              <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Invoice History</h3>
              <table className="data-table" style={{ borderSpacing: 0, width: '100%' }}>
                <thead>
                  <tr>
                    <th style={{ padding: '16px 20px' }}>Invoice</th>
                    <th>Date</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {gymProfile.invoices.map((inv) => (
                    <tr key={inv.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '16px 20px', fontFamily: 'monospace' }}>{inv.id}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{inv.date}</td>
                      <td style={{ fontWeight: 600 }}>{inv.amount}</td>
                      <td><span className="badge badge-success">{inv.status}</span></td>
                      <td><button className="icon-btn" style={{ width: 28, height: 28 }}><Download size={14} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Payment Modal — Chapa + PayPal */}
      {showChapaModal && (
        <div className="modal-overlay" onClick={() => !chapaLoading && setShowChapaModal(false)}>
          <div className="modal-content" style={{ width: '480px' }} onClick={e => e.stopPropagation()}>
            <div style={{ width: 64, height: 64, borderRadius: '16px', background: 'rgba(76, 175, 80, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
              <CreditCard size={32} color="#4CAF50" />
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '8px', textAlign: 'center' }}>Renew Subscription</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', lineHeight: 1.5, textAlign: 'center' }}>
              Pay your monthly Haiil subscription to keep managing your gym.
            </p>

            <div style={{ padding: '16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)', marginBottom: '24px', textAlign: 'left' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Plan</span>
                <span style={{ fontWeight: 700, fontSize: '13px' }}>{gymProfile.haiilPlan?.tier || 'Basic'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Amount</span>
                <span style={{ fontWeight: 700, fontSize: '13px' }}>
                  {typeof gymProfile.haiilPlan?.price === 'number' ? `${gymProfile.haiilPlan.price.toLocaleString()} ETB` : gymProfile.haiilPlan?.price || '—'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Due Date</span>
                <span style={{ fontWeight: 700, fontSize: '13px' }}>{gymProfile.haiilPlan?.nextPayment || '—'}</span>
              </div>
            </div>

            {/* Payment method tabs */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
              <button 
                className={`btn ${subscriptionPayMethod === 'chapa' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, fontSize: '13px' }}
                onClick={() => setSubscriptionPayMethod('chapa')}
              >
                🇪🇹 Chapa (ETB)
              </button>
              <button 
                className={`btn ${subscriptionPayMethod === 'paypal' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, fontSize: '13px' }}
                onClick={() => setSubscriptionPayMethod('paypal')}
              >
                💳 PayPal (USD)
              </button>
            </div>

            {subscriptionPayMethod === 'chapa' ? (
              <form method="POST" action="https://api.chapa.co/v1/hosted/pay" onSubmit={() => {
                localStorage.setItem('haiil_selected_plan', JSON.stringify({
                  tier: gymProfile.haiilPlan?.tier || 'Basic',
                  price: gymProfile.haiilPlan?.price || 0
                }));
              }}>
                <input type="hidden" name="public_key" value={import.meta.env.VITE_CHAPA_PUBLIC_KEY} />
                <input type="hidden" name="tx_ref" value={`haiil-renew-${Date.now()}`} />
                <input type="hidden" name="amount" value={gymProfile.haiilPlan?.price || 0} />
                <input type="hidden" name="currency" value="ETB" />
                <input type="hidden" name="email" value={gymProfile?.email || 'manager@gym.com'} />
                <input type="hidden" name="first_name" value={gymProfile?.name || 'Gym'} />
                <input type="hidden" name="last_name" value="Renewal" />
                <input type="hidden" name="title" value={`Haiil OS ${gymProfile.haiilPlan?.tier || 'Basic'} Renewal`} />
                <input type="hidden" name="description" value="Monthly Subscription Renewal" />
                <input type="hidden" name="logo" value="https://chapa.link/asset/images/chapa_swirl.svg" />
                <input type="hidden" name="return_url" value={`${window.location.origin}${import.meta.env.BASE_URL}payment-success`} />
                
                <button type="submit" className="btn btn-primary" style={{ width: '100%', height: '48px', fontSize: '15px', fontWeight: 700, justifyContent: 'center', background: '#32D583', color: '#000', border: 'none' }}>
                  Pay with Chapa
                </button>
              </form>
            ) : (
              <div style={{ minHeight: '120px' }}>
                <PayPalScriptProvider options={{ "client-id": import.meta.env.VITE_PAYPAL_CLIENT_ID }}>
                  <PayPalButtons 
                    style={{ layout: "vertical", shape: "rect", color: "blue" }}
                    createOrder={(data, actions) => {
                      // Convert ETB price to approximate USD (rough estimate, or use a fixed USD price from env)
                      const usdAmount = (gymProfile.haiilPlan?.price || 0) / 130; // ~130 ETB per USD approximate
                      return actions.order.create({
                        purchase_units: [{
                          description: `Haiil OS ${gymProfile.haiilPlan?.tier || 'Basic'} Renewal`,
                          amount: { value: Math.max(usdAmount, 1).toFixed(2) }
                        }]
                      });
                    }}
                    onApprove={async (data, actions) => {
                      const details = await actions.order.capture();
                      toast.success(`Renewal completed by ${details.payer.name.given_name}`);
                      localStorage.setItem('haiil_selected_plan', JSON.stringify({
                        tier: gymProfile.haiilPlan?.tier || 'Basic',
                        price: gymProfile.haiilPlan?.price || 0
                      }));
                      await processPayment();
                      setShowChapaModal(false);
                    }}
                  />
                </PayPalScriptProvider>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px' }}>
              <button className="btn btn-secondary" onClick={() => setShowChapaModal(false)}>Cancel</button>
            </div>

            <p style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '16px' }}>
              Or <a href="/payment" style={{ color: 'var(--primary-light)', textDecoration: 'underline' }}>change your plan</a>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
