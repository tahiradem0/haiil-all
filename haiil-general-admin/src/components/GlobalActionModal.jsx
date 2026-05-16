import React from 'react';
import { useGlobalState } from '../context/GlobalState';
import { CheckCircle, Loader2, AlertCircle, X } from 'lucide-react';

const GlobalActionModal = () => {
  const { globalAction, setGlobalAction } = useGlobalState();

  if (!globalAction) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: 400, textAlign: 'center', padding: '40px 32px' }}>
        {globalAction.type === 'loading' && (
          <>
            <Loader2 size={48} className="spinning" style={{ color: 'var(--primary-color)', margin: '0 auto 20px' }} />
            <h3 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>{globalAction.title}</h3>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{globalAction.desc || 'Please wait while we process this request...'}</p>
          </>
        )}

        {globalAction.type === 'success' && (
          <>
            <CheckCircle size={56} style={{ color: '#10B981', margin: '0 auto 20px' }} />
            <h3 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>{globalAction.title}</h3>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{globalAction.desc}</p>
          </>
        )}

        {globalAction.type === 'error' && (
          <>
            <AlertCircle size={56} style={{ color: '#EF4444', margin: '0 auto 20px' }} />
            <h3 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>{globalAction.title}</h3>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{globalAction.desc}</p>
            <button className="btn-primary" onClick={() => setGlobalAction(null)} style={{ marginTop: 24, background: '#EF4444' }}>Dismiss</button>
          </>
        )}
      </div>
    </div>
  );
};

export default GlobalActionModal;
