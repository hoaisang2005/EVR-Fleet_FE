import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';

import './StaffHeader.css';

const StaffHeader = ({ onToggleSidebar, sidebarCollapsed }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const initials = (user?.name || user?.email || 'ST')
    .split(' ')
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="staff-header">
      <div className="staff-header__left">
        <button
          type="button"
          className={`staff-header__toggle ${sidebarCollapsed ? 'is-collapsed' : ''}`}
          onClick={onToggleSidebar}
          aria-expanded={!sidebarCollapsed}
          aria-label={sidebarCollapsed ? 'Mở thanh điều hướng' : 'Thu gọn thanh điều hướng'}
        >
          <span />
          <span />
          <span />
        </button>
        <Link to="/staff/dashboard" className="staff-header__brand">
          <span>EVR</span> Station Ops
        </Link>
      </div>

      <div className="staff-header__right">
        <Link to="/staff/contracts/check-in" className="staff-header__action">
          Hợp đồng giao xe
        </Link>
        <Link to="/staff/bookings" className="staff-header__action">
          Booking sạc
        </Link>
        <Link to="/staff/maintenance" className="staff-header__action">
          Bảo trì
        </Link>
        <div className="staff-header__user">
          <Link to="/profile" className="d-flex align-items-center gap-2 text-decoration-none text-reset">
            <div className="staff-header__avatar">{initials}</div>
            <div className="staff-header__meta">
              <span>{user?.name || 'Nhân viên trạm'}</span>
              <small>{user?.station?.name || 'EVR Station'}</small>
            </div>
          </Link>
          <button type="button" className="staff-header__logout" onClick={handleLogout}>
            Đăng xuất
          </button>
        </div>
      </div>
    </header>
  );
};

export default StaffHeader;

