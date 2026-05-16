export default function ConfirmDialog({ title, message, onConfirm, onCancel, loading }) {
    return (
        <div className="modal-overlay">
            <div className="modal" style={{ maxWidth: 420 }}>
                <div className="modal-header">
                    <span className="modal-title">{title || 'Confirm'}</span>
                    <span className="modal-close" onClick={onCancel}>✕</span>
                </div>
                <div className="modal-body">
                    <p className="confirm-text">{message}</p>
                </div>
                <div className="modal-footer">
                    <button className="btn btn-ghost" onClick={onCancel} disabled={loading}>Cancel</button>
                    <button className="btn btn-danger" onClick={onConfirm} disabled={loading}>
                        {loading ? <><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }}></span> Deleting...</> : '🗑️ Delete'}
                    </button>
                </div>
            </div>
        </div>
    );
}
