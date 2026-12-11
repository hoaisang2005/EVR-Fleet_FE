import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import { bookingService } from '@services/booking.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import { BOOKING_STATUS_LABELS } from '@utils/constants';

import './ChargingPages.css';

const formatDateTime = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.valueOf())
    ? raw
    : d.toLocaleString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const ChargingBookingHistoryPage = () => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const loadBookings = useCallback(async () => {
    if (!user?.userId) return;
    setLoading(true);
    try {
      const data = await bookingService.getUserBookingsAdvanced(user.userId, statusFilter || null, null, null, 0, 50);
      if (data && Array.isArray(data.bookings)) {
        setBookings(data.bookings);
      } else {
        const list = await bookingService.getUserBookings(user.userId);
        setBookings(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải lịch sử đặt trạm sạc.');
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const metrics = useMemo(() => {
    const completed = bookings.filter((b) => b.bookingStatus === 'COMPLETED');
    const upcoming = bookings.filter(
      (b) => b.bookingStatus === 'CONFIRMED' || b.bookingStatus === 'PENDING' || b.bookingStatus === 'CHARGING'
    );
    const totalKwh = completed.reduce((sum, b) => sum + Number(b.energyConsumedKwh || 0), 0);
    const totalSpent = completed.reduce((sum, b) => sum + Number(b.totalPrice || 0), 0);
    return { total: bookings.length, completed: completed.length, upcoming: upcoming.length, totalKwh, totalSpent };
  }, [bookings]);

  const handleCancel = async (bookingId) => {
    setError(null);
    setSuccess(null);
    try {
      await bookingService.cancelBooking(bookingId, user.userId);
      setSuccess(`Đã hủy lịch sạc #${bookingId}.`);
      loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể hủy lịch sạc.');
    }
  };

  return (
    <CustomerLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">Charging Station Bookings</span>
            <h1>Lịch sử đặt trạm sạc</h1>
            <p>Quản lý toàn bộ lịch đặt trụ sạc điện, theo dõi sản lượng kWh tiêu thụ và biên lai thanh toán.</p>
          </div>
          <Link to="/bookings/create" className="btn btn-primary">
            + Đặt lịch sạc mới
          </Link>
        </section>

        <section className="evr-charging-metrics">
          <div className="evr-charging-metric">
            <span>Tổng lượt đặt sạc</span>
            <strong>{metrics.total}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Sắp tới / Đang sạc</span>
            <strong>{metrics.upcoming}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Tổng điện năng đã sạc</span>
            <strong>{metrics.totalKwh.toFixed(1)} kWh</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Tổng chi phí sạc</span>
            <strong>{formatCurrency(metrics.totalSpent)}</strong>
          </div>
        </section>

        <section className="evr-charging-card">
          <div className="evr-charging-toolbar">
            <div className="evr-charging-field">
              <label htmlFor="statusFilter">Lọc trạng thái</label>
              <select id="statusFilter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">Tất cả trạng thái</option>
                <option value="CONFIRMED">Đã xác nhận</option>
                <option value="CHARGING">Đang sạc</option>
                <option value="COMPLETED">Hoàn tất</option>
                <option value="CANCELLED">Đã hủy</option>
                <option value="NO_SHOW">Không đến</option>
              </select>
            </div>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <LoadingSpinner />
          </div>
        ) : bookings.length === 0 ? (
          <div className="evr-charging-empty">
            <h3>Bạn chưa có lịch đặt trạm sạc nào</h3>
            <p>Đặt trước trụ sạc để đảm bảo luôn có cổng sạc nhanh khi đến trạm.</p>
            <Link to="/bookings/create" className="btn btn-primary">
              Đặt lịch sạc ngay
            </Link>
          </div>
        ) : (
          <section className="evr-charging-grid">
            {bookings.map((b) => {
              const badgeKey = (b.bookingStatus || 'CONFIRMED').toLowerCase();
              const canCancel = b.bookingStatus === 'CONFIRMED' || b.bookingStatus === 'PENDING';
              return (
                <article key={b.bookingId} className="evr-charging-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--evr-muted)', fontWeight: 600 }}>
                        Booking #{b.bookingId}
                      </span>
                      <h3 style={{ margin: '2px 0 0', fontSize: '1.1rem' }}>
                        {b.station?.name || 'Trạm sạc EVR'}
                      </h3>
                    </div>
                    <span className={`evr-badge evr-badge--${badgeKey}`}>
                      {BOOKING_STATUS_LABELS[b.bookingStatus] || b.bookingStatus}
                    </span>
                  </div>

                  <div className="evr-charging-kv">
                    <span>Trụ sạc</span>
                    <strong>{b.port ? `${b.port.portCode} (${b.port.connectorType} • ${b.port.maxPowerKw} kW)` : '—'}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Biển số xe</span>
                    <strong>{b.vehiclePlate || b.vehicle?.plateNumber || '—'}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Khung giờ</span>
                    <strong>{formatDateTime(b.startTime)}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Sản lượng / Chi phí</span>
                    <strong>
                      {b.energyConsumedKwh != null ? `${b.energyConsumedKwh} kWh • ` : ''}
                      {formatCurrency(b.totalPrice ?? b.estimatedPrice)}
                    </strong>
                  </div>

                  <div className="evr-charging-actions" style={{ marginTop: 14 }}>
                    <Link to={`/bookings/${b.bookingId}`} className="btn btn-outline-primary btn-sm">
                      Chi tiết
                    </Link>
                    {canCancel && (
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => handleCancel(b.bookingId)}
                      >
                        Hủy lịch
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </CustomerLayout>
  );
};

export default ChargingBookingHistoryPage;
