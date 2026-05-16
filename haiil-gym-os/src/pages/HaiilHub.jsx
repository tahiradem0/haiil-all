import React from 'react';
import toast from 'react-hot-toast';
import { Search, Eye, Flame, Award, CheckCircle, Clock, XCircle, MapPin, Star } from 'lucide-react';
import { useGym } from '../context/GymContext';

const HaiilHub = () => {
  const { members, gymProfile, equipmentRequests } = useGym();

  const streakMembers = members
    .filter((m) => m.workoutStats && m.workoutStats.currentStreak >= 7)
    .sort((a, b) => b.workoutStats.currentStreak - a.workoutStats.currentStreak);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      <div>
        <h1 style={{ fontSize: '24px', fontWeight: 800 }}>Haiil Hub</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Your gym's search listing, member streaks, and equipment requests.</p>
      </div>

      <div style={{ display: 'flex', gap: '32px' }}>
        <div style={{ flex: 2, display: 'flex', flexDirection: 'column', gap: '32px' }}>
          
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
                <div style={{ width: 80, height: 80, borderRadius: 'var(--radius-md)', background: 'var(--primary-faint)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect width="40" height="40" rx="10" fill="var(--primary-light)" />
                    <path d="M12 12v16M12 20h8M28 12v16M20 28h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <h2 style={{ fontSize: '20px', fontWeight: 800 }}>{gymProfile.name}</h2>
                    {gymProfile.registrationStatus === 'Verified' && <CheckCircle size={16} color="var(--success)" />}
                  </div>
                  <p style={{ fontSize: '14px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
                    <MapPin size={14} /> {gymProfile.address}
                  </p>
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Star size={14} color="var(--warning)" fill="var(--warning)" />
                      <span style={{ fontWeight: 700, fontSize: '14px' }}>4.8</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>(demo)</span>
                    </div>
                    <span style={{ color: 'var(--border-color)' }}>·</span>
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
              <div style={{ marginTop: '20px', padding: '16px', background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  <Eye size={12} style={{ display: 'inline', position: 'relative', top: 2, marginRight: 4 }} />
                  This is how your gym appears when Haiil app users search for gyms. To update amenities or photos, contact Haiil HQ through Settings.
                </p>
              </div>
            </div>
          </div>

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
            <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Flame size={20} color="var(--warning)" /> Streak Milestones
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '24px' }}>
              Members with 7+ day streaks. Tap to send a reward notification.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
              {streakMembers.length > 0 ? streakMembers.map((member, i) => (
                <div key={member.id} style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px', background: 'var(--bg-hover)', borderRadius: '16px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: i === 0 ? 'var(--warning)' : 'var(--bg-card)', color: i === 0 ? 'var(--bg-main)' : 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
                    {member.name.charAt(0)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: '15px', fontWeight: 700 }}>{member.name}</p>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{member.workoutStats.totalSessions} total sessions</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontSize: '16px', fontWeight: 800, color: 'var(--warning)' }}>{member.workoutStats.currentStreak} 🔥</p>
                  </div>
                </div>
              )) : (
                <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)' }}>
                  <Flame size={32} style={{ margin: '0 auto 12px', opacity: 0.3 }} />
                  <p style={{ fontSize: '14px' }}>No members with 7+ day streaks yet.</p>
                </div>
              )}
            </div>

            {streakMembers.length > 0 && (
              <button className="btn btn-primary" style={{ width: '100%', marginTop: '24px' }} onClick={() => {
                toast.success(`Reward notification sent to ${streakMembers.length} member(s)!`);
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
