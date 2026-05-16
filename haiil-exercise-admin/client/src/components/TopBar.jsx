import { useAuth } from '../App';
import DarkModeToggle from './DarkModeToggle';

const topNavLinks = [
    { id: 'website', label: 'Website', url: 'https://haiil.vercel.app/' },
    { id: 'exercise', label: 'Exercise' },
    { id: 'foods', label: 'Foods' },
    { id: 'cs', label: 'Customer Service' },
    { id: 'payments', label: 'Payments' },
    { id: 'analytics', label: 'Analytics' },
];

export default function TopBar({ onMenuToggle, dark, setDark }) {
    const { username } = useAuth();

    return (
        <header className="topbar">
            <div className="topbar-left">
                <button className="hamburger-btn" onClick={onMenuToggle} aria-label="Toggle menu">
                    <span className="hamburger-line" />
                    <span className="hamburger-line" />
                    <span className="hamburger-line" />
                </button>
                <nav className="topnav">
                    {topNavLinks.map(link => (
                        <a
                            key={link.id}
                            className={`topnav-link${link.id === 'exercise' ? ' active' : ''}`}
                            href={link.url || "#"}
                            target={link.url ? "_blank" : undefined}
                            rel={link.url ? "noopener noreferrer" : undefined}
                            onClick={e => !link.url && e.preventDefault()}
                        >
                            {link.label}
                        </a>
                    ))}
                </nav>
            </div>
            <div className="topbar-right">
                <DarkModeToggle dark={dark} setDark={setDark} />
                <div className="topbar-user">
                    <div className="topbar-avatar">{(username || 'A')[0].toUpperCase()}</div>
                    <span className="topbar-username">{username}</span>
                </div>
            </div>
        </header>
    );
}
