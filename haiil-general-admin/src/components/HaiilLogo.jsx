import React from 'react';

// Real Haiil logo — SVG icon + Outfit wordmark matching the landing page
const HaiilLogo = ({ size = 32, showWordmark = true, light = false }) => {
  const color = light ? '#fff' : '#6D28D9';
  const textColor = light ? '#fff' : '#1A1A2E';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      {/* Icon: stylised "H" hexagonal mark */}
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="48" height="48" rx="14" fill={color} />
        {/* H letterform */}
        <rect x="10" y="10" width="8" height="28" rx="3" fill="white" />
        <rect x="30" y="10" width="8" height="28" rx="3" fill="white" />
        <rect x="10" y="20" width="28" height="8" rx="3" fill="white" />
      </svg>
      {showWordmark && (
        <span style={{
          fontFamily: "'Outfit', 'Inter', sans-serif",
          fontSize: size * 0.72,
          fontWeight: 800,
          letterSpacing: '-1.5px',
          color: textColor,
          lineHeight: 1,
        }}>
          haiil
        </span>
      )}
    </div>
  );
};

export default HaiilLogo;
