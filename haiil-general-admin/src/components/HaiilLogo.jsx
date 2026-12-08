import React from 'react';

const HaiilLogo = ({ size = 28, showWordmark = true }) => {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="48" height="48" rx="12" fill="var(--accent-bg)" />
        <rect x="11" y="11" width="7" height="26" rx="2.5" fill="var(--accent-fg)" />
        <rect x="30" y="11" width="7" height="26" rx="2.5" fill="var(--accent-fg)" />
        <rect x="11" y="20.5" width="26" height="7" rx="2.5" fill="var(--accent-fg)" />
      </svg>
      {showWordmark && (
        <span
          style={{
            fontFamily: 'var(--font-sans)',
            fontSize: Math.round(size * 0.68),
            fontWeight: 800,
            letterSpacing: '-0.04em',
            color: 'var(--text-primary)',
            lineHeight: 1,
          }}
        >
          haiil
        </span>
      )}
    </div>
  );
};

export default HaiilLogo;
