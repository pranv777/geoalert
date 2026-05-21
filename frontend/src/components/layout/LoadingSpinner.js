import React from 'react';

const LoadingSpinner = ({ size = 'full', message = 'Loading...' }) => {
  if (size === 'full') {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        minHeight: '100vh', background: 'var(--bg-primary)', gap: 16
      }}>
        <div style={{
          width: 48, height: 48,
          border: '3px solid var(--border-subtle)',
          borderTop: '3px solid var(--accent-cyan)',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite'
        }} />
        <p style={{ color: 'var(--text-secondary)', fontFamily: 'Space Mono', fontSize: '0.85rem' }}>
          {message}
        </p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 40, gap: 10
    }}>
      <div style={{
        width: 24, height: 24,
        border: '2px solid var(--border-subtle)',
        borderTop: '2px solid var(--accent-cyan)',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite'
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

export default LoadingSpinner;
