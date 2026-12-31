import React, { useState, useEffect } from 'react';
import { Plus, Users, Calendar as CalendarIcon, BarChart2, Edit, Trash2, X, Check, ChevronDown, QrCode } from 'lucide-react';
import toast from 'react-hot-toast';
import { useGym } from '../context/GymContext';
import { apiFetch } from '../utils/api';

// Tabs: 'programs', 'trainers', 'calendar', 'analytics'

export default function GroupPrograms() {
  const [activeTab, setActiveTab] = useState('programs');
  const { gymProfile, adminId } = useGym();

  return (
    <div className="page-container animate-fade-in" style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--text-primary)' }}>Group Programs</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>Manage your gym's classes, bootcamps, and trainers.</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
        <button 
          onClick={() => setActiveTab('programs')}
          style={{ padding: '8px 16px', borderRadius: '8px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', 
            background: activeTab === 'programs' ? 'var(--primary-color)' : 'transparent',
            color: activeTab === 'programs' ? '#fff' : 'var(--text-secondary)',
            border: 'none'
          }}
        >
          <CalendarIcon size={16} /> Programs
        </button>
        <button 
          onClick={() => setActiveTab('trainers')}
          style={{ padding: '8px 16px', borderRadius: '8px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', 
            background: activeTab === 'trainers' ? 'var(--primary-color)' : 'transparent',
            color: activeTab === 'trainers' ? '#fff' : 'var(--text-secondary)',
            border: 'none'
          }}
        >
          <Users size={16} /> Trainers
        </button>
        <button 
          onClick={() => setActiveTab('calendar')}
          style={{ padding: '8px 16px', borderRadius: '8px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', 
            background: activeTab === 'calendar' ? 'var(--primary-color)' : 'transparent',
            color: activeTab === 'calendar' ? '#fff' : 'var(--text-secondary)',
            border: 'none'
          }}
        >
          <CalendarIcon size={16} /> Calendar
        </button>
        <button 
          onClick={() => setActiveTab('analytics')}
          style={{ padding: '8px 16px', borderRadius: '8px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', 
            background: activeTab === 'analytics' ? 'var(--primary-color)' : 'transparent',
            color: activeTab === 'analytics' ? '#fff' : 'var(--text-secondary)',
            border: 'none'
          }}
        >
          <BarChart2 size={16} /> Analytics
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'programs' && <ProgramManagement gymId={adminId} />}
      {activeTab === 'trainers' && <TrainerManagement gymId={adminId} />}
      {activeTab === 'calendar' && <CalendarTab gymId={adminId} />}
      {activeTab === 'analytics' && <AnalyticsTab gymId={adminId} />}
    </div>
  );
}

function ProgramManagement({ gymId }) {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editProgram, setEditProgram] = useState(null);

  const fetchPrograms = () => {
    if (!gymId) return;
    apiFetch(`/group-programs/gym/${gymId}/programs`)
      .then(res => res.json())
      .then(data => {
        // A failed request returns an error object, not a list. Keep an array.
        setPrograms(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchPrograms();
  }, [gymId]);

  const handleDelete = (id) => {
    if (!window.confirm("Are you sure you want to delete this program?")) return;
    apiFetch(`/group-programs/programs/${id}`, { method: 'DELETE' })
      .then(res => {
        if (res.ok) fetchPrograms();
        else alert('Failed to delete program');
      })
      .catch(err => console.error(err));
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Program Roster</h2>
        <button className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => { setEditProgram(null); setShowFormModal(true); }}>
          <Plus size={16} /> Create Program
        </button>
      </div>
      
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading programs...</div>
        ) : programs.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>No programs created yet.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Program Name</th>
                <th>Type</th>
                <th>Trainer</th>
                <th>Schedule</th>
                <th>Enrolled</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {programs.map(prog => (
                <tr key={prog.id}>
                  <td style={{ fontWeight: 600 }}>{prog.name}</td>
                  <td><span className="badge badge-primary">{prog.type}</span></td>
                  <td>{prog.trainer ? prog.trainer.name : 'Unassigned'}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>
                    {(() => {
                      try {
                        const s = typeof prog.schedule === 'string' ? JSON.parse(prog.schedule) : prog.schedule;
                        if (!s || (!s.days?.length && !s.startTime)) return 'TBD';
                        const days = s.days?.join(', ') || '';
                        const time = (s.startTime && s.endTime) ? `${s.startTime} - ${s.endTime}` : (s.startTime || s.endTime || '');
                        const displayStr = days && time ? `${days} • ${time}` : (days || time);
                        return (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {s.recurring && <span title="Repeats Weekly" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', background: 'var(--primary-faint)', color: 'var(--primary-color)', borderRadius: '4px' }}>↻</span>}
                            <span>{displayStr}</span>
                          </div>
                        );
                      } catch (e) { return 'TBD'; }
                    })()}
                  </td>
                  <td>{prog.currentEnrolled} / {prog.maxParticipants}</td>
                  <td>
                    <span className="badge" style={{ background: prog.status === 'active' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', color: prog.status === 'active' ? 'var(--success)' : 'var(--danger)' }}>
                      {prog.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="icon-btn" title="Edit" onClick={() => { setEditProgram(prog); setShowFormModal(true); }}><Edit size={16} /></button>
                      <button className="icon-btn" style={{ color: 'var(--danger)' }} title="Delete" onClick={() => handleDelete(prog.id)}><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showFormModal && <ProgramFormModal gymId={gymId} initialData={editProgram} onClose={() => setShowFormModal(false)} onRefresh={fetchPrograms} />}
    </div>
  );
}

function CalendarTab({ gymId }) {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!gymId) return;
    apiFetch(`/group-programs/gym/${gymId}/programs`)
      .then(res => res.json())
      .then(data => {
        // A failed request returns an error object, not a list. Keep an array.
        setPrograms(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [gymId]);

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  if (loading) return <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading calendar...</div>;

  return (
    <div className="card animate-fade-in" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-main)' }}>
        {days.map(day => (
          <div key={day} style={{ padding: '16px 8px', textAlign: 'center', fontWeight: 600, borderRight: '1px solid var(--border-color)', fontSize: '14px' }}>
            {day}
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', minHeight: '400px', background: 'var(--bg-card)' }}>
        {days.map(day => (
          <div key={day} style={{ borderRight: '1px solid var(--border-color)', padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {programs.filter(p => {
              try {
                const s = typeof p.schedule === 'string' ? JSON.parse(p.schedule) : p.schedule;
                return s?.days?.includes(day);
              } catch (e) { return false; }
            }).sort((a, b) => {
               const sA = typeof a.schedule === 'string' ? JSON.parse(a.schedule) : a.schedule;
               const sB = typeof b.schedule === 'string' ? JSON.parse(b.schedule) : b.schedule;
               return (sA?.startTime || '00:00').localeCompare(sB?.startTime || '00:00');
            }).map(prog => {
              const s = typeof prog.schedule === 'string' ? JSON.parse(prog.schedule) : prog.schedule;
              return (
                <div 
                  key={prog.id} 
                  style={{ background: 'var(--primary-faint)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px', fontSize: '12px', transition: 'transform 0.2s', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }} 
                  onMouseOver={e => e.currentTarget.style.transform = 'translateY(-2px)'} 
                  onMouseOut={e => e.currentTarget.style.transform = 'none'}
                >
                  <div style={{ fontWeight: 700, color: 'var(--primary-color)', marginBottom: '4px', fontSize: '13px' }}>{prog.name}</div>
                  <div style={{ color: 'var(--text-secondary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <CalendarIcon size={12} /> {s.startTime} - {s.endTime}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary)', fontWeight: 500 }}>
                    <div className="avatar" style={{ width: 18, height: 18, fontSize: '9px', minWidth: 18 }}>{prog.trainer?.name?.slice(0, 2).toUpperCase() || 'NA'}</div>
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{prog.trainer?.name || 'Unassigned'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function AnalyticsTab({ gymId }) {
  const [stats, setStats] = useState({
    totalPrograms: 0,
    activePrograms: 0,
    totalTrainers: 0,
    totalCapacity: 0,
    totalEnrolled: 0,
    mostPopular: 'N/A'
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!gymId) return;
    
    Promise.all([
      apiFetch(`/group-programs/gym/${gymId}/programs`).then(r => r.json()),
      apiFetch(`/group-programs/gym/${gymId}/trainers`).then(r => r.json())
    ]).then(([programsData, trainersData]) => {
      const progs = Array.isArray(programsData) ? programsData : [];
      const trainers = Array.isArray(trainersData) ? trainersData : [];
      
      const totalCapacity = progs.reduce((acc, p) => acc + (p.maxParticipants || 0), 0);
      const totalEnrolled = progs.reduce((acc, p) => acc + (p.currentEnrolled || 0), 0);
      
      let mostPopular = 'N/A';
      if (progs.length > 0) {
        const sorted = [...progs].sort((a, b) => (b.currentEnrolled || 0) - (a.currentEnrolled || 0));
        if (sorted[0].currentEnrolled > 0) {
          mostPopular = sorted[0].name;
        }
      }

      setStats({
        totalPrograms: progs.length,
        activePrograms: progs.filter(p => p.status === 'active').length,
        totalTrainers: trainers.length,
        totalCapacity,
        totalEnrolled,
        mostPopular
      });
      setLoading(false);
    }).catch(console.error);
  }, [gymId]);

  if (loading) return <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading analytics...</div>;

  return (
    <div className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
      <div className="card">
        <div style={{ color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>Total Programs</div>
        <div style={{ fontSize: '28px', fontWeight: 800 }}>{stats.totalPrograms}</div>
      </div>
      <div className="card">
        <div style={{ color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>Active Programs</div>
        <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--success)' }}>{stats.activePrograms}</div>
      </div>
      <div className="card">
        <div style={{ color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>Total Trainers</div>
        <div style={{ fontSize: '28px', fontWeight: 800 }}>{stats.totalTrainers}</div>
      </div>
      <div className="card">
        <div style={{ color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>Total Enrollments</div>
        <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--primary-color)' }}>{stats.totalEnrolled} <span style={{ fontSize: '14px', color: 'var(--text-secondary)', fontWeight: 500 }}>/ {stats.totalCapacity} spots</span></div>
      </div>
      <div className="card">
        <div style={{ color: 'var(--text-secondary)', fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>Most Popular Class</div>
        <div style={{ fontSize: '18px', fontWeight: 700, marginTop: '8px' }}>{stats.mostPopular}</div>
      </div>
    </div>
  );
}

function TrainerManagement({ gymId }) {
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFormModal, setShowFormModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [editTrainer, setEditTrainer] = useState(null);

  const fetchTrainers = () => {
    if (!gymId) return;
          apiFetch(`/group-programs/gym/${gymId}/trainers`)
      .then(res => res.json())
      .then(data => {
        // A failed request returns an error object, not a list. Keep an array.
        setTrainers(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchTrainers();
  }, [gymId]);

  const handleDelete = (id) => {
    if (!window.confirm("Are you sure you want to delete this trainer?")) return;
    apiFetch(`/group-programs/trainers/${id}`, { method: 'DELETE' })
      .then(res => {
        if (res.ok) fetchTrainers();
        else alert('Failed to delete trainer');
      })
      .catch(err => console.error(err));
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Our Trainers</h2>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => setShowQRModal(true)}>
            <QrCode size={16} /> Get Login QR
          </button>
          <button className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => { setEditTrainer(null); setShowFormModal(true); }}>
            <Plus size={16} /> Add Trainer
          </button>
        </div>
      </div>
      
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading trainers...</div>
        ) : trainers.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>No trainers added yet.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Trainer Name</th>
                <th>Specializations</th>
                <th>Phone</th>
                <th>Programs</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {trainers.map(trainer => (
                <tr key={trainer.id}>
                  <td style={{ display: 'flex', alignItems: 'center', gap: '12px', fontWeight: 600 }}>
                    <div className="avatar" style={{ width: 32, height: 32, fontSize: '12px', overflow: 'hidden' }}>
                      {trainer.avatar ? (
                        <img src={trainer.avatar} alt={trainer.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        trainer.name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    {trainer.name}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {trainer.specializations?.map(spec => (
                        <span key={spec} className="badge badge-secondary">{spec}</span>
                      ))}
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{trainer.phone || 'N/A'}</td>
                  <td>{trainer._count?.programs || 0}</td>
                  <td>
                    <span className="badge" style={{ background: trainer.isActive ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', color: trainer.isActive ? 'var(--success)' : 'var(--danger)' }}>
                      {trainer.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="icon-btn" title="Edit" onClick={() => { setEditTrainer(trainer); setShowFormModal(true); }}><Edit size={16} /></button>
                      <button className="icon-btn" style={{ color: 'var(--danger)' }} title="Delete" onClick={() => handleDelete(trainer.id)}><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showFormModal && <TrainerFormModal gymId={gymId} initialData={editTrainer} onClose={() => setShowFormModal(false)} onRefresh={fetchTrainers} />}
      
      {showQRModal && (
        <div className="modal-overlay" onClick={() => setShowQRModal(false)}>
          <div className="modal-content" style={{ width: '400px', textAlign: 'center', padding: '32px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="icon-btn" onClick={() => setShowQRModal(false)}><X size={20} /></button>
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '8px' }}>Trainer Portal Access</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>Have your trainers scan this QR code to access their portal.</p>
            
            <div style={{ padding: '16px', background: 'white', borderRadius: '12px', display: 'inline-block', marginBottom: '24px' }}>
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(`${window.location.origin}/gym-os/trainer/login?gymId=${gymId}`)}`} 
                alt="Trainer Login QR" 
                style={{ width: '200px', height: '200px' }} 
              />
            </div>
            
            <div style={{ padding: '12px', background: 'var(--bg-main)', borderRadius: '8px', fontSize: '13px', color: 'var(--text-secondary)', userSelect: 'all' }}>
              {window.location.origin}/gym-os/trainer/login?gymId={gymId}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// MODALS
// ==========================================

function TrainerFormModal({ gymId, initialData, onClose, onRefresh }) {
  const COMMON_SPECIALIZATIONS = ['Yoga', 'HIIT', 'Boxing', 'Pilates', 'Strength', 'Cardio', 'CrossFit', 'Zumba'];
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [formData, setFormData] = useState({
    name: initialData?.name || '', 
    phone: initialData?.phone || '', 
    specializations: initialData?.specializations?.join(', ') || '', 
    bio: initialData?.bio || '',
    password: initialData?.password || '',
    avatar: initialData?.avatar || ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedSpecs = formData.specializations ? formData.specializations.split(',').map(s => s.trim()).filter(Boolean) : [];
  
  const toggleSpec = (spec) => {
    let newSpecs = [...selectedSpecs];
    if (newSpecs.includes(spec)) {
      newSpecs = newSpecs.filter(s => s !== spec);
    } else {
      newSpecs.push(spec);
    }
    setFormData({ ...formData, specializations: newSpecs.join(', ') });
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Check file size (limit to 1MB to prevent enormous base64 strings)
      if (file.size > 1024 * 1024) {
        toast.error('Image must be less than 1MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, avatar: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) return toast.error("Trainer name is required");
    
    setIsSubmitting(true);
    try {
      const payload = {
        gymId,
        name: formData.name,
        phone: formData.phone,
        bio: formData.bio,
        specializations: formData.specializations.split(',').map(s => s.trim()).filter(Boolean),
        password: formData.password,
        avatar: formData.avatar
      };

      const url = initialData ? `/group-programs/trainers/${initialData.id}` : `/group-programs/trainers`;
      const method = initialData ? 'PUT' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to save trainer');
      
      toast.success(initialData ? "Trainer updated!" : "Trainer added!");
      onRefresh();
      onClose();
    } catch (err) {
      console.error(err);
      toast.error("Error saving trainer");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ width: '700px' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 800 }}>{initialData ? 'Edit Trainer' : 'Add New Trainer'}</h2>
          <button className="icon-btn" onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '4px' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--bg-main)', border: '1px dashed var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
              {formData.avatar ? (
                <img src={formData.avatar} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <span style={{ fontSize: '20px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {formData.name ? formData.name.slice(0, 2).toUpperCase() : '?'}
                </span>
              )}
            </div>
            <div>
              <label htmlFor="avatar-upload" className="btn" style={{ fontSize: '13px', cursor: 'pointer', padding: '6px 12px' }}>
                Upload Photo
              </label>
              <input 
                id="avatar-upload"
                type="file" 
                accept="image/*" 
                style={{ display: 'none' }} 
                onChange={handleImageUpload} 
              />
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>Max size 1MB (JPG/PNG)</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="form-group">
              <label>Full Name *</label>
              <input type="text" className="input-field" placeholder="e.g. Coach Ahmed" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
            </div>
            <div className="form-group">
              <label>Phone Number</label>
              <input type="tel" className="input-field" placeholder="+251 9XX XXX XXX" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
            </div>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="form-group" style={{ position: 'relative' }}>
              <label>Specializations</label>
              <div 
                className="input-field" 
                style={{ minHeight: '42px', display: 'flex', flexWrap: 'wrap', gap: '6px', cursor: 'pointer', padding: '8px 12px' }}
                onClick={() => setDropdownOpen(!dropdownOpen)}
              >
                {selectedSpecs.length === 0 ? <span style={{color: 'var(--text-secondary)'}}>Select specializations...</span> : selectedSpecs.map(spec => (
                  <span key={spec} className="badge" style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'var(--primary-color)', color: 'white' }}>
                    {spec} <X size={12} onClick={(e) => { e.stopPropagation(); toggleSpec(spec); }} style={{ cursor: 'pointer' }} />
                  </span>
                ))}
              </div>
              {dropdownOpen && (
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', marginTop: '4px', zIndex: 10, boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', maxHeight: '200px', overflowY: 'auto', padding: '8px' }}>
                  {COMMON_SPECIALIZATIONS.map(spec => (
                    <div 
                      key={spec} 
                      onClick={() => toggleSpec(spec)}
                      style={{ padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', background: selectedSpecs.includes(spec) ? 'rgba(99, 102, 241, 0.1)' : 'transparent', color: selectedSpecs.includes(spec) ? 'var(--primary-color)' : 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                      onMouseOver={e => e.currentTarget.style.background = selectedSpecs.includes(spec) ? 'rgba(99, 102, 241, 0.1)' : 'var(--bg-main)'}
                      onMouseOut={e => e.currentTarget.style.background = selectedSpecs.includes(spec) ? 'rgba(99, 102, 241, 0.1)' : 'transparent'}
                    >
                      {spec}
                      {selectedSpecs.includes(spec) && <Check size={16} />}
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="form-group">
              <label>Password (for Trainer Login)</label>
              <input type="text" className="input-field" placeholder="Secret password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} required />
            </div>
          </div>
          
          <div className="form-group">
            <label>Bio</label>
            <textarea className="input-field" placeholder="Short bio..." rows={2} value={formData.bio} onChange={e => setFormData({...formData, bio: e.target.value})} />
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Save Trainer'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ProgramFormModal({ gymId, initialData, onClose, onRefresh }) {
  const [trainers, setTrainers] = useState([]);
  const [formData, setFormData] = useState({
    name: initialData?.name || '', 
    type: initialData?.type || 'group_class', 
    difficulty: initialData?.difficulty || 'beginner', 
    trainerId: initialData?.trainerId || '', 
    maxParticipants: initialData?.maxParticipants || 20, 
    isPremium: initialData?.isPremium || false, 
    extraPrice: initialData?.extraPrice || 0, 
    description: initialData?.description || '',
    scheduleDays: initialData?.schedule?.days || [],
    startTime: initialData?.schedule?.startTime || '08:00',
    endTime: initialData?.schedule?.endTime || '09:00',
    reminderHours: initialData?.schedule?.reminderHours || 4,
    isRecurring: initialData?.schedule?.recurring !== false, // Default to true
    imageUrl: initialData?.imageUrl || ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 1024 * 1024 * 2) {
        toast.error("Image size must be less than 2MB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, imageUrl: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    apiFetch(`/group-programs/gym/${gymId}/trainers`)
      .then(res => res.json())
      .then(data => setTrainers(Array.isArray(data) ? data : []))
      .catch(console.error);
  }, [gymId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) return toast.error("Program name is required");
    
    setIsSubmitting(true);
    try {
      const payload = { 
        ...formData, 
        gymId, 
        extraPrice: Number(formData.extraPrice), 
        maxParticipants: Number(formData.maxParticipants),
        schedule: {
          days: formData.scheduleDays,
          startTime: formData.startTime,
          endTime: formData.endTime,
          reminderHours: Number(formData.reminderHours),
          recurring: formData.isRecurring
        }
      };
      
      delete payload.scheduleDays;
      delete payload.startTime;
      delete payload.endTime;
      delete payload.reminderHours;
      delete payload.isRecurring;
      
      const url = initialData ? `/group-programs/programs/${initialData.id}` : `/group-programs/programs`;
      const method = initialData ? 'PUT' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to save program');
      
      toast.success(initialData ? "Program updated!" : "Program created!");
      onRefresh();
      onClose();
    } catch (err) {
      console.error(err);
      toast.error("Error creating program");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ width: '850px' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 800 }}>{initialData ? 'Edit Program' : 'Create New Program'}</h2>
          <button className="icon-btn" onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          
          {/* Cover Image Upload */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '8px' }}>
            <div style={{ width: 120, height: 80, borderRadius: '8px', background: 'var(--bg-main)', border: '1px dashed var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
              {formData.imageUrl ? (
                <img src={formData.imageUrl} alt="Cover Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500 }}>No Cover</span>
              )}
            </div>
            <div>
              <label htmlFor="program-cover-upload" className="btn" style={{ fontSize: '13px', cursor: 'pointer', padding: '6px 12px' }}>
                Upload Cover Image
              </label>
              <input 
                id="program-cover-upload"
                type="file" 
                accept="image/*" 
                style={{ display: 'none' }} 
                onChange={handleImageUpload} 
              />
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>Max size 2MB (JPG/PNG). Used in Member App.</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '16px' }}>
            <div className="form-group" style={{ flex: 1.5 }}>
              <label>Program Name *</label>
              <CustomSelect 
                value={formData.name} 
                onChange={val => setFormData({...formData, name: val})}
                placeholder="e.g. Morning HIIT"
                options={[
                  { label: 'Yoga Class', value: 'Yoga Class' },
                  { label: 'Boxing', value: 'Boxing' },
                  { label: 'Morning HIIT', value: 'Morning HIIT' },
                  { label: 'Pilates', value: 'Pilates' },
                  { label: 'Zumba', value: 'Zumba' },
                  { label: 'Spin Class', value: 'Spin Class' },
                  { label: 'Core Strength', value: 'Core Strength' },
                  { label: 'Powerlifting', value: 'Powerlifting' },
                  { label: 'CrossFit', value: 'CrossFit' },
                  { label: 'Full Body Workout', value: 'Full Body Workout' }
                ]}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Type</label>
              <CustomSelect 
                value={formData.type} 
                onChange={val => setFormData({...formData, type: val})}
                options={[
                  { label: 'Group Class', value: 'group_class' },
                  { label: 'Bootcamp', value: 'bootcamp' },
                  { label: 'Challenge', value: 'challenge' },
                  { label: 'Course', value: 'course' }
                ]}
              />
            </div>
          </div>
          
          <div style={{ display: 'flex', gap: '16px' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Assign Trainer</label>
              <CustomSelect 
                value={formData.trainerId} 
                onChange={val => setFormData({...formData, trainerId: val})}
                placeholder="Unassigned"
                options={[
                  { label: 'Unassigned', value: '' },
                  ...trainers.map(t => ({ label: t.name, value: t.id }))
                ]}
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Capacity (Max spots)</label>
              <input type="number" className="input-field" min={1} value={formData.maxParticipants} onChange={e => setFormData({...formData, maxParticipants: e.target.value})} />
            </div>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <label style={{ margin: 0 }}>Schedule (Days of the week)</label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                <input type="checkbox" checked={formData.isRecurring} onChange={e => setFormData({...formData, isRecurring: e.target.checked})} style={{ width: '16px', height: '16px' }} />
                Repeats Weekly
              </label>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                <div 
                  key={day}
                  onClick={() => {
                    const newDays = formData.scheduleDays.includes(day) ? formData.scheduleDays.filter(d => d !== day) : [...formData.scheduleDays, day];
                    setFormData({...formData, scheduleDays: newDays});
                  }}
                  style={{ padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '13px', background: formData.scheduleDays.includes(day) ? 'var(--primary-color)' : 'var(--bg-card)', color: formData.scheduleDays.includes(day) ? 'white' : 'var(--text-secondary)', border: '1px solid', borderColor: formData.scheduleDays.includes(day) ? 'var(--primary-color)' : 'var(--border-color)', transition: 'all 0.2s', userSelect: 'none' }}
                >
                  {day}
                </div>
              ))}
            </div>
          </div>
          
          <div style={{ display: 'flex', gap: '16px' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Time</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input type="time" className="input-field" style={{ flex: 1 }} value={formData.startTime} onChange={e => setFormData({...formData, startTime: e.target.value})} />
                <span style={{ color: 'var(--text-secondary)' }}>to</span>
                <input type="time" className="input-field" style={{ flex: 1 }} value={formData.endTime} onChange={e => setFormData({...formData, endTime: e.target.value})} />
              </div>
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label>Reminder Schedule</label>
              <CustomSelect 
                value={formData.reminderHours} 
                onChange={val => setFormData({...formData, reminderHours: val})}
                options={[
                  { label: '1 Hour Before', value: 1 },
                  { label: '2 Hours Before', value: 2 },
                  { label: '4 Hours Before', value: 4 },
                  { label: '12 Hours Before', value: 12 },
                  { label: '1 Day Before', value: 24 }
                ]}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', background: 'var(--bg-main)', padding: '12px', borderRadius: '8px' }}>
            <div className="form-group" style={{ flex: 1, margin: 0 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input type="checkbox" checked={formData.isPremium} onChange={e => setFormData({...formData, isPremium: e.target.checked})} style={{ width: '18px', height: '18px' }} />
                Premium Program (Requires Extra Payment)
              </label>
            </div>
            {formData.isPremium && (
              <div className="form-group" style={{ flex: 1, margin: 0 }}>
                <label>Price (ETB)</label>
                <input type="number" className="input-field" placeholder="0" value={formData.extraPrice} onChange={e => setFormData({...formData, extraPrice: e.target.value})} />
              </div>
            )}
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea className="input-field" placeholder="Describe the program..." rows={2} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Save Program'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CustomSelect({ value, onChange, options, placeholder = "Select..." }) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find(o => o.value === value);

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div 
        className="input-field" 
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', userSelect: 'none', height: '48px' }}
        onClick={() => setIsOpen(!isOpen)}
      >
        {selectedOption && selectedOption.value !== '' ? selectedOption.label : <span style={{color: 'var(--text-secondary)'}}>{placeholder}</span>}
        <ChevronDown size={16} style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s', color: 'var(--text-secondary)' }} />
      </div>
      
      {isOpen && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setIsOpen(false)} />
          <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', marginTop: '4px', zIndex: 50, boxShadow: 'var(--shadow-md)', maxHeight: '200px', overflowY: 'auto', padding: '8px' }}>
            {options.map(opt => (
              <div 
                key={opt.value}
                onClick={() => { onChange(opt.value); setIsOpen(false); }}
                style={{ padding: '10px 12px', borderRadius: '6px', cursor: 'pointer', background: value === opt.value ? 'rgba(99, 102, 241, 0.1)' : 'transparent', color: value === opt.value ? 'var(--primary-color)' : 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', whiteSpace: 'nowrap' }}
                onMouseOver={e => e.currentTarget.style.background = value === opt.value ? 'rgba(99, 102, 241, 0.1)' : 'var(--bg-main)'}
                onMouseOut={e => e.currentTarget.style.background = value === opt.value ? 'rgba(99, 102, 241, 0.1)' : 'transparent'}
              >
                {opt.label}
                {value === opt.value && <Check size={16} />}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
