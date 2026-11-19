import { Logo } from '../App';
import { useAuth } from '../App';
import { useNavigate, useLocation } from 'react-router-dom';

const nav = [
    { id: '/', label: 'Dashboard', icon: '📊' },
    { id: '/simulator', label: 'Nutrition Simulator', icon: '🧪' },
    { id: '/foods', label: 'Foods', icon: '🍗' },
    { id: '/categories', label: 'Categories', icon: '📁' },
    { id: '/recipes', label: 'Recipes', icon: '👨‍🍳' },
    { id: '/allergens', label: 'Allergens & Tags', icon: '🏷️' },
    { id: '/meals', label: 'Meals & Templates', icon: '🍽️' },
    { id: '/combos', label: 'Meal Combos', icon: '🍱' },
    { id: '/interactions', label: 'Interactions', icon: '⚠️' },
    { id: '/substitutions', label: 'Substitutions', icon: '🔄' },
    { id: '/settings', label: 'Settings', icon: '⚙️' },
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
            {/* Mobile overlay */}
            {mobileOpen && <div className="sidebar-overlay" onClick={onCloseMobile} />}
            <aside className={`sidebar ${mobileOpen ? 'sidebar-mobile-open' : ''}`}>
                <div className="sidebar-logo">
                    <Logo size={36} />
                    <span className="sidebar-logo-text">haiil</span>
                    <span className="sidebar-logo-badge">ADMIN</span>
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
