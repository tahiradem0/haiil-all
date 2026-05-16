import { useEffect, useState } from 'react';

export function useDarkMode() {
    const [dark, setDark] = useState(() => {
        try { return localStorage.getItem('haiil-exercise-dark') === 'true'; } catch { return false; }
    });

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
        try { localStorage.setItem('haiil-exercise-dark', dark); } catch { }
    }, [dark]);

    return [dark, setDark];
}

export default function DarkModeToggle({ dark, setDark }) {
    return (
        <button
            className="dark-mode-toggle"
            onClick={() => setDark(d => !d)}
            title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle dark mode"
        >
            <span className="dark-mode-icon">{dark ? '☀️' : '🌙'}</span>
        </button>
    );
}
