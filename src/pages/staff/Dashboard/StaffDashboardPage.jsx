import { Link } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import './StaffDashboardPage.css';

const quickLinks = [
  {
    title: 'Bàn giao xe (Hợp đồng)',
    description: 'Xác nhận hợp đồng thuê xe, ký bàn giao và kiểm tra xe cho khách.',
    cta: 'Đi tới giao xe',
    href: '/staff/contracts/check-in',
    variant: 'primary',
  },
  {
    title: 'Vận hành trạm sạc (Booking)',
    description: 'Check-in phiên sạc, nhập sản lượng điện kWh và thu phí trụ sạc.',
    cta: 'Hàng đợi trạm sạc',
    href: '/staff/bookings',
    variant: 'teal',
  },
  {
    title: 'Theo dõi bảo dưỡng',
    description: 'Cập nhật tình trạng xe cần bảo dưỡng hoặc đã hoàn tất.',
    cta: 'Quản lý bảo dưỡng',
    href: '/staff/maintenance',
    variant: 'purple',
  },
];

const StaffDashboardPage = () => {
  const { user } = useAuth();

  return (
    <StaffLayout>
      <div className="staff-dashboard">
        <section className="staff-dashboard__hero">
          <div>
            <span>EVR Station</span>
            <h1>Xin chào, {user?.name || 'nhân viên EVR'}!</h1>
            <p>Quản lý hợp đồng thuê xe trực tiếp, vận hành booking trạm sạc và bảo dưỡng đội xe tại trạm.</p>
          </div>
        </section>

        <section className="staff-dashboard__links">
          {quickLinks.map((item) => (
            <article key={item.title} className={`staff-dashboard__card staff-dashboard__card--${item.variant}`}>
              <div>
                <h2>{item.title}</h2>
                <p>{item.description}</p>
              </div>
              <Link to={item.href}>{item.cta}</Link>
            </article>
          ))}
        </section>
      </div>
    </StaffLayout>
  );
};

export default StaffDashboardPage;
