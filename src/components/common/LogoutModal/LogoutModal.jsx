import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import './LogoutModal.css';

const LogoutModal = ({ isOpen, user, onCancel, onConfirm }) => {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const displayName = user?.name || user?.email || 'tài khoản hiện tại';

  return createPortal(
    <div
      className="logout-modal__backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-modal-title"
      onClick={onCancel}
    >
      <div className="logout-modal__card" onClick={(e) => e.stopPropagation()}>
        <div className="logout-modal__icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </div>
        <h3 id="logout-modal-title" className="logout-modal__title">
          Xác nhận đăng xuất
        </h3>
        <p className="logout-modal__message">
          Bạn có chắc chắn muốn đăng xuất khỏi tài khoản{' '}
          <strong>{displayName}</strong> không?
        </p>
        <div className="logout-modal__actions">
          <button type="button" className="logout-modal__btn logout-modal__btn--cancel" onClick={onCancel}>
            Ở lại
          </button>
          <button type="button" className="logout-modal__btn logout-modal__btn--confirm" onClick={onConfirm} autoFocus>
            Đăng xuất
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default LogoutModal;
