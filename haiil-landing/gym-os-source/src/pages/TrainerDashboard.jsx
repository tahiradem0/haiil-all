import React, { useState, useEffect } from 'react';
import { LogOut, Calendar, Users, Activity, Clock, FileText, Star, MessageSquare, Settings, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

const BACKEND_URL = 'http://localhost:4000';

export default function TrainerDashboard() {
  const navigate = useNavigate();
  const [trainer, setTrainer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileFormData, setProfileFormData] = useState({ phone: '', avatar: '' });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  
  useEffect(() => {
    const rawData = localStorage.getItem('trainerData');
    if (!rawData) {
      navigate('/trainer/login');
      return;
    }
    
    try {
      const parsed = JSON.parse(rawData);
      if (parsed.trainerId) {
        fetchTrainerData(parsed.trainerId);
      } else {
        navigate('/trainer/login');
      }
    } catch (e) {
      navigate('/trainer/login');
    }
  }, [navigate]);

  const fetchTrainerData = async (trainerId) => {
    try {
      const res = await fetch(`${BACKEND_URL}/group-programs/trainers/${trainerId}`);
      if (!res.ok) throw new Error('Failed to fetch trainer data');
      const data = await res.json();
      setTrainer(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('trainerAuth');
    localStorage.removeItem('trainerData');
    navigate('/trainer/login');
  };

  const openProfileModal = () => {
    setProfileFormData({
      phone: trainer.phone || '',
      avatar: trainer.avatar || ''
    });
    setShowProfileModal(true);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 1024 * 1024) {
        toast.error('Image must be less than 1MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfileFormData({ ...profileFormData, avatar: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      const res = await fetch(`${BACKEND_URL}/group-programs/trainers/${trainer.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...trainer, // send existing
          phone: profileFormData.phone,
          avatar: profileFormData.avatar
        })
      });
      if (!res.ok) throw new Error('Failed to update profile');
      toast.success('Profile updated successfully!');
      setShowProfileModal(false);
      fetchTrainerData(trainer.id);
    } catch (err) {
      console.error(err);
      toast.error('Could not save profile');
    } finally {
      setIsSavingProfile(false);
    }
  };

  if (loading) {
    return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading your dashboard...</div>;
  }

  if (!trainer) {
    return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Failed to load data. Please log in again.</div>;
  }

  const programs = trainer.programs || [];
  
  // Stats
  const totalStudents = programs.reduce((acc, p) => acc + (p.currentEnrolled || 0), 0);
  const totalCapacity = programs.reduce((acc, p) => acc + (p.maxParticipants || 0), 0);
  const avgAttendance = totalCapacity > 0 ? Math.round((totalStudents / totalCapacity) * 100) : 0;

  // Figure out today's day string (e.g. "Mon")
  const todayDate = new Date();
  const daysMap = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayString = daysMap[todayDate.getDay()];

  // Filter classes scheduled for today
  const todaysClasses = programs.filter(p => {
    try {
      const s = typeof p.schedule === 'string' ? JSON.parse(p.schedule) : p.schedule;
      return s?.days?.includes(todayString);
    } catch (e) { return false; }
  }).sort((a, b) => {
    const sA = typeof a.schedule === 'string' ? JSON.parse(a.schedule) : a.schedule;
    const sB = typeof b.schedule === 'string' ? JSON.parse(b.schedule) : b.schedule;
    return (sA?.startTime || '00:00').localeCompare(sB?.startTime || '00:00');
  });

  // Dummy feedback for preview since DB is likely empty
  const recentFeedback = [
    { id: 1, memberName: 'Sarah Jenkins', program: 'Morning HIIT', rating: 5, comment: 'Tony is amazing! Pushed me to my limits but kept it fun.', date: 'Today' },
    { id: 2, memberName: 'Michael Chen', program: 'Powerlifting Base', rating: 5, comment: 'Great attention to form. Exactly what I needed.', date: 'Yesterday' },
    { id: 3, memberName: 'Emily R.', program: 'Evening Yoga', rating: 4, comment: 'Very relaxing, though the music was a bit loud.', date: 'Oct 1' }
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-main)' }}>
      {/* Top Navbar */}
      <nav style={{ background: 'var(--bg-card)', padding: '16px 32px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--primary-color)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', overflow: 'hidden' }}>
            {trainer.avatar ? (
              <img src={trainer.avatar} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              trainer.name ? trainer.name.slice(0, 2).toUpperCase() : 'TR'
            )}
          </div>
          <span style={{ fontWeight: 700, fontSize: '18px' }}>Trainer Portal</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button onClick={openProfileModal} className="btn" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
            <Settings size={16} /> Settings
          </button>
          <button onClick={handleLogout} className="btn" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', border: 'none' }}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </nav>

      <div style={{ padding: '32px', maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '24px' }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 800 }}>Welcome back, {trainer.name.split(' ')[0]}!</h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>Here is your overview for today.</p>
          </div>
          {trainer.specializations?.length > 0 && (
            <div style={{ display: 'flex', gap: '6px' }}>
              {trainer.specializations.map(spec => (
                <span key={spec} className="badge badge-secondary">{spec}</span>
              ))}
            </div>
          )}
        </div>

        {/* Quick Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '32px' }}>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 600 }}>
              <Calendar size={18} /> Today's Classes
            </div>
            <div style={{ fontSize: '32px', fontWeight: 800 }}>{todaysClasses.length}</div>
          </div>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 600 }}>
              <Users size={18} /> Total Enrolled Students
            </div>
            <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--primary-color)' }}>{totalStudents}</div>
          </div>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 600 }}>
              <Activity size={18} /> Average Fill Rate
            </div>
            <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--success)' }}>{avgAttendance}%</div>
          </div>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 600 }}>
              <FileText size={18} /> Total Programs
            </div>
            <div style={{ fontSize: '32px', fontWeight: 800 }}>{programs.length}</div>
          </div>
        </div>

        {/* Today's Schedule */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '24px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Today's Schedule</h2>
            <div style={{ color: 'var(--text-secondary)', fontSize: '14px', fontWeight: 500 }}>{todayDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          </div>
          
          {todaysClasses.length === 0 ? (
            <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <Calendar size={48} style={{ opacity: 0.2, margin: '0 auto 16px' }} />
              <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '8px' }}>No classes scheduled for today</h3>
              <p>Enjoy your time off or check your full schedule for upcoming classes.</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Class Name</th>
                  <th>Enrolled</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {todaysClasses.map(cls => {
                  const s = typeof cls.schedule === 'string' ? JSON.parse(cls.schedule) : cls.schedule;
                  const max = cls.maxParticipants || 1;
                  const enrolled = cls.currentEnrolled || 0;
                  const fillPercentage = (enrolled / max) * 100;
                  
                  return (
                    <tr key={cls.id}>
                      <td style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Clock size={14} color="var(--text-secondary)" /> {s?.startTime || ''} - {s?.endTime || ''}
                      </td>
                      <td style={{ fontWeight: 700 }}>
                        {cls.name}
                        <span className="badge badge-secondary" style={{ marginLeft: '8px', fontSize: '10px' }}>{cls.type}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ flex: 1, height: '6px', background: 'var(--bg-main)', borderRadius: '3px', overflow: 'hidden', minWidth: '80px' }}>
                            <div style={{ height: '100%', width: `${fillPercentage}%`, background: enrolled >= max ? 'var(--danger)' : 'var(--primary-color)' }}></div>
                          </div>
                          <span style={{ fontSize: '13px', fontWeight: 600, minWidth: '45px' }}>{enrolled} / {max}</span>
                        </div>
                      </td>
                      <td>
                        <span className="badge" style={{ background: cls.status === 'active' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', color: cls.status === 'active' ? 'var(--success)' : 'var(--danger)' }}>
                          {cls.status === 'active' ? 'Scheduled' : 'Cancelled'}
                        </span>
                      </td>
                      <td>
                        <button className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '13px' }}>View Roster</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        
        {/* All Other Assigned Programs */}
        {programs.length > 0 && (
          <div style={{ marginTop: '32px' }}>
             <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px' }}>All Assigned Programs</h2>
             <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
               {programs.map(p => {
                 const s = typeof p.schedule === 'string' ? JSON.parse(p.schedule) : p.schedule;
                 return (
                   <div key={p.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                     <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                       <h3 style={{ fontSize: '16px', fontWeight: 700 }}>{p.name}</h3>
                       <span className="badge badge-primary">{p.type}</span>
                     </div>
                     <div style={{ color: 'var(--text-secondary)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                       <Calendar size={14} /> {s?.days?.join(', ') || 'TBD'} • {s?.startTime || ''} - {s?.endTime || ''}
                     </div>
                     <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                        <div style={{ fontSize: '13px', fontWeight: 600 }}>
                          <span style={{ color: 'var(--primary-color)' }}>{p.currentEnrolled}</span> / {p.maxParticipants} Enrolled
                        </div>
                        <button className="btn" style={{ padding: '4px 10px', fontSize: '12px' }}>Details</button>
                     </div>
                   </div>
                 );
               })}
             </div>
          </div>
        )}

        {/* Member Feedback Section */}
        <div style={{ marginTop: '32px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Recent Member Feedback</h2>
            <button className="btn" style={{ fontSize: '13px' }}>View All Reviews</button>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
            {recentFeedback.map(fb => (
              <div key={fb.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div className="avatar" style={{ width: 32, height: 32, fontSize: '12px' }}>
                      {fb.memberName.slice(0,2).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>{fb.memberName}</div>
                      <div style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>{fb.program}</div>
                    </div>
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>{fb.date}</div>
                </div>
                
                <div style={{ display: 'flex', gap: '2px', color: '#F59E0B' }}>
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={14} fill={i < fb.rating ? "currentColor" : "none"} strokeWidth={i < fb.rating ? 0 : 2} color={i < fb.rating ? "currentColor" : "var(--border-color)"} />
                  ))}
                </div>
                
                <div style={{ fontSize: '14px', color: 'var(--text-primary)', lineHeight: 1.5, display: 'flex', gap: '8px' }}>
                  <MessageSquare size={16} color="var(--primary-color)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>"{fb.comment}"</span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Profile Settings Modal */}
      {showProfileModal && (
        <div className="modal-overlay" onClick={() => setShowProfileModal(false)}>
          <div className="modal-content" style={{ width: '400px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Profile Settings</h2>
              <button className="icon-btn" onClick={() => setShowProfileModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--bg-main)', border: '1px dashed var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  {profileFormData.avatar ? (
                    <img src={profileFormData.avatar} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span style={{ fontSize: '24px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {trainer.name ? trainer.name.slice(0, 2).toUpperCase() : 'TR'}
                    </span>
                  )}
                </div>
                <label htmlFor="trainer-avatar" className="btn" style={{ fontSize: '13px', cursor: 'pointer' }}>
                  Change Photo
                </label>
                <input 
                  id="trainer-avatar"
                  type="file" 
                  accept="image/*" 
                  style={{ display: 'none' }} 
                  onChange={handleImageUpload} 
                />
              </div>

              <div className="form-group">
                <label>Phone Number</label>
                <input 
                  type="tel" 
                  className="input-field" 
                  placeholder="+251 9XX XXX XXX" 
                  value={profileFormData.phone} 
                  onChange={e => setProfileFormData({...profileFormData, phone: e.target.value})} 
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '16px' }}>
                <button type="button" className="btn" onClick={() => setShowProfileModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={isSavingProfile}>
                  {isSavingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
