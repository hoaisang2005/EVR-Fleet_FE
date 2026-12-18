import { Link } from 'react-router-dom';
import { useMemo, useState, useEffect } from 'react';
import { useAuth } from '@contexts/AuthContext';
import { trafficFineService } from '@services/trafficFine.service';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';

import './CustomerDashboardPage.css';

const actionCards = [
  {
    title: 'Thuê xe (Tạo hợp đồng)',
    description: 'Chọn trạm, dòng xe điện và ký hợp đồng thuê xe trực tiếp không qua bước trung gian.',
    cta: 'Tạo hợp đồng thuê xe',
    href: '/contracts/create',
    accent: 'primary',
  },
  {
    title: 'Đặt lịch trạm sạc (Booking)',
    description: 'Giữ chỗ trụ sạc AC/DC theo khung giờ cho xe thuê EVR hoặc xe điện cá nhân.',
    cta: 'Đặt trụ sạc ngay',
    href: '/bookings/create',
    accent: 'teal',
  },
  {
    title: 'Hợp đồng & Lịch sử',
    description: 'Theo dõi hợp đồng thuê xe, lịch đặt trạm sạc, hóa đơn thanh toán và hồ sơ.',
    cta: 'Xem hợp đồng của tôi',
    href: '/contracts/history',
    accent: 'purple',
  },
];

const CustomerDashboardPage = () => {
  const { user } = useAuth();
  const [fineSummary, setFineSummary] = useState(null);

  useEffect(() => {
    let active = true;
    trafficFineService
      .getMySummary()
      .then((res) => {
        if (active) setFineSummary(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const greeting = useMemo(() => {
    const hours = new Date().getHours();
    if (hours < 12) return 'Buổi sáng năng động';
    if (hours < 18) return 'Buổi chiều hiệu quả';
    return 'Buổi tối thư thái';
  }, []);

  const latestFine = fineSummary?.latestPendingFines?.[0] || null;

  return (
    <CustomerLayout>
      <div className="customer-dashboard">
        {fineSummary?.pendingCount > 0 && (
          <div
            className="alert alert-danger border-0 shadow-sm mb-4 d-flex flex-wrap justify-content-between align-items-center gap-3"
            style={{ borderRadius: '16px', background: '#fef2f2', borderLeft: '5px solid #dc2626' }}
            role="alert"
          >
            <div>
              <div className="fw-bold text-danger fs-6">
                🚨 Thông báo phạt nguội: Bạn có {fineSummary.pendingCount} phiếu phạt nguội chưa xử lý (
                {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
                  Number(fineSummary.totalPendingAmount || 0)
                )}
                )
              </div>
              {latestFine && (
                <div className="small text-dark mt-1">
                  📍 Bị phạt nguội tại: <strong>{latestFine.violationLocation}</strong> — Lỗi:{' '}
                  <strong>{latestFine.violationType}</strong> (Xe <code>{latestFine.plateNumber}</code>)
                </div>
              )}
            </div>
            <Link to="/traffic-fines" className="btn btn-danger fw-semibold">
              Xem vị trí &amp; xử lý phạt nguội →
            </Link>
          </div>
        )}
        <section className="customer-dashboard__hero">
          <div>
            <span className="customer-dashboard__eyebrow">{greeting}</span>
            <h1>Xin chào, {user?.name || 'khách hàng EVR'}!</h1>
            <p>Quản lý hợp đồng thuê xe điện trực tiếp và đặt lịch trụ sạc tại mọi chi nhánh EVR.</p>
          </div>
          <div className="customer-dashboard__next-booking">
            <span>Thao tác nhanh</span>
            <strong>Thuê xe / Đặt sạc</strong>
            <Link to="/contracts/create">Tạo hợp đồng ngay →</Link>
          </div>
        </section>

        <section className="customer-dashboard__actions">
          {actionCards.map((card) => (
            <article key={card.title} className={`customer-dashboard__card customer-dashboard__card--${card.accent}`}>
              <div>
                <h2>{card.title}</h2>
                <p>{card.description}</p>
              </div>
              <Link to={card.href}>{card.cta}</Link>
            </article>
          ))}
        </section>

        <section className="customer-dashboard__links">
          <h2>Các tiện ích nhanh</h2>
          <div className="customer-dashboard__grid">
            <Link to="/bookings/history">
              <span>Lịch sử đặt trạm sạc</span>
              <small>Xem trạng thái phiên sạc và hóa đơn kWh</small>
            </Link>
            <Link to="/traffic-fines">
              <span>Thông báo phạt nguội</span>
              <small>Tra cứu địa điểm bị phạt nguội, biên bản và thanh toán</small>
            </Link>
            <Link to="/stations">
              <span>Trạm &amp; Trụ sạc</span>
              <small>Tìm trạm gần bạn và xem danh sách trụ sạc trống</small>
            </Link>
            <Link to="/vehicles/search">
              <span>Dòng xe điện EVR</span>
              <small>Lọc theo mẫu xe, phạm vi, mức pin</small>
            </Link>
            <Link to="/dashboard/analytics">
              <span>Analytics cá nhân</span>
              <small>Theo dõi chi tiêu thuê xe &amp; sạc điện</small>
            </Link>
          </div>
        </section>
      </div>
    </CustomerLayout>
  );
};

export default CustomerDashboardPage;
