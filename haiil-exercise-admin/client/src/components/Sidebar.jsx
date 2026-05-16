import { Logo } from '../App';
import { useAuth } from '../App';
import { useNavigate, useLocation } from 'react-router-dom';

const nav = [
    { id: '/', label: 'Dashboard', icon: '📊' },
    { id: '/exercises', label: 'Exercises', icon: '🏋️' },
    { id: '/categories', label: 'Categories', icon: '💪' },
    { id: '/guide', label: 'How To Use', icon: '📖' },
];

export default function Sidebar({ mobileOpen, onCloseMobile }) {
    const { logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const handleNav = (path) => {
        navigate(path);
        if (onCloseMobile) onCloseMobile();
    };

    return (
        <>
            {mobileOpen && <div className="sidebar-overlay" onClick={onCloseMobile} />}
            <aside className={`sidebar ${mobileOpen ? 'sidebar-mobile-open' : ''}`}>
                <div className="sidebar-logo">
                    <Logo size={36} />
                    <span className="sidebar-logo-text">haiil</span>
                    <span className="sidebar-logo-badge">EXERCISE</span>
                </div>
                <div className="sidebar-section">
                    <div className="sidebar-section-title">Navigation</div>
                    {nav.map(n => (
                        <div key={n.id} className={`sidebar-link ${location.pathname === n.id ? 'active' : ''}`}
                            onClick={() => handleNav(n.id)}>
                            <span>{n.icon}</span> {n.label}
                        </div>
                    ))}
                </div>
                <div className="sidebar-footer">
                    <div className="sidebar-link" onClick={logout}>
                        <span>🚪</span> Logout
                    </div>
                </div>
            </aside>
        </>
    );
}
