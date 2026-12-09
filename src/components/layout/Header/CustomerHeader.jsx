import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';

import './CustomerHeader.css';

const CustomerHeader = ({ onToggleSidebar, sidebarCollapsed }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const initials = (user?.name || user?.email || 'CU')
    .split(' ')
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="customer-header">
      <div className="customer-header__left">
        <button
          type="button"
          className={`customer-header__toggle ${sidebarCollapsed ? 'is-collapsed' : ''}`}
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? 'Mở menu' : 'Thu gọn menu'}
        >
          <span />
          <span />
          <span />
        </button>
        <Link to="/" className="customer-header__brand">
          <span>EVR</span> Journey
        </Link>
      </div>
      <div className="customer-header__right">
        <Link to="/contracts/create" className="customer-header__action">
          Thuê xe
        </Link>
        <Link to="/bookings/create" className="customer-header__action">
          Đặt trạm sạc
        </Link>
        <Link to="/stations" className="customer-header__action">
          Trạm
        </Link>
        <div className="customer-header__user">
          <Link to="/profile" className="d-flex align-items-center gap-2 text-decoration-none text-reset">
            <div className="customer-header__avatar">{initials}</div>
            <div className="customer-header__meta">
              <span>{user?.name || 'Khách hàng'}</span>
              <small>{user?.email}</small>
            </div>
          </Link>
          <button type="button" className="customer-header__logout" onClick={handleLogout}>
            Đăng xuất
          </button>
        </div>
      </div>
    </header>
  );
};

export default CustomerHeader;


