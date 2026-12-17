import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import { bookingService } from '@services/booking.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import {
  BOOKING_STATUS_LABELS,
  CHARGING_PAYMENT_STATUS_LABELS,
  CHARGING_SESSION_STATUS_LABELS,
} from '@utils/constants';

import './ChargingPages.css';

const formatDateTime = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.valueOf())
    ? raw
    : d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const ChargingBookingHistoryPage = () => {
  const { user } = useAuth();
  const [historyData, setHistoryData] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadHistory = useCallback(async () => {
    if (!user?.userId) return;
    setLoading(true);
    try {
      const data = await bookingService.getCustomerChargingHistory(user.userId);
      setHistoryData(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải lịch sử sử dụng trạm sạc.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const bookings = useMemo(() => {
    const list = historyData?.bookings || [];
    if (!statusFilter) return list;
    return list.filter((b) => b.bookingStatus === statusFilter);
  }, [historyData, statusFilter]);

  const violations = historyData?.violations || [];

  const metrics = useMemo(() => {
    const all = historyData?.bookings || [];
    const completed = all.filter((b) => b.bookingStatus === 'COMPLETED');
    const active = all.filter((b) =>
      ['PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS', 'CHARGING'].includes(b.bookingStatus)
    );
    const totalKwh = completed.reduce((sum, b) => sum + Number(b.energyConsumedKwh || 0), 0);
    const totalRefund = all.reduce((sum, b) => sum + Number(b.refundAmount || 0), 0);
    return {
      total: all.length,
      active: active.length,
      totalKwh,
      totalRefund,
      violations: historyData?.chargingViolationCount || 0,
    };
  }, [historyData]);

  return (
    <CustomerLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">Charging History & Self-Service</span>
            <h1>Lịch sử đăng ký & sử dụng trạm sạc</h1>
            <p>Theo dõi mã đăng ký, Check-in QR, trạng thái phiên sạc, đối soát tiền cọc/hoàn tiền và lịch sử vi phạm của riêng bạn.</p>
          </div>
          <Link to="/bookings/create" className="btn btn-primary">
            + Đăng ký trạm sạc mới
          </Link>
        </section>

        {historyData?.chargingBookingRestricted && (
          <div className="evr-charging-banner evr-charging-banner--danger">
            <strong>Quyền đăng ký trạm sạc đang tạm khóa ({historyData.chargingRestrictionStatus}):</strong>{' '}
            {historyData.chargingRestrictionReason}
          </div>
        )}

        <section className="evr-charging-metrics">
          <div className="evr-charging-metric">
            <span>Tổng lượt đăng ký</span>
            <strong>{metrics.total}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Đang hoạt động</span>
            <strong>{metrics.active}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Điện năng ước tính</span>
            <strong>{metrics.totalKwh.toFixed(1)} kWh</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Tổng tiền hoàn</span>
            <strong>{formatCurrency(metrics.totalRefund)}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Cảnh báo vi phạm</span>
            <strong style={{ color: metrics.violations >= 3 ? '#b91c1c' : undefined }}>{metrics.violations} / 3</strong>
          </div>
        </section>

        <section className="evr-charging-toolbar">
          <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--evr-text)' }}>
            Danh sách đăng ký ({bookings.length})
          </h2>
          <div className="evr-charging-toolbar__filters">
            <div className="evr-charging-field" style={{ minWidth: 210 }}>
              <select id="statusFilter" aria-label="Lọc trạng thái đăng ký" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">Tất cả trạng thái</option>
                <option value="PENDING_PAYMENT">Chờ thanh toán</option>
                <option value="CONFIRMED">Đã xác nhận</option>
                <option value="CHECKED_IN">Đã Check-in</option>
                <option value="IN_PROGRESS">Đang sử dụng</option>
                <option value="COMPLETED">Hoàn tất</option>
                <option value="CANCELLED">Đã hủy</option>
                <option value="NO_SHOW">No-show</option>
                <option value="EXPIRED">Hết hạn giữ slot</option>
              </select>
            </div>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <LoadingSpinner />
          </div>
        ) : bookings.length === 0 ? (
          <div className="evr-charging-empty">
            <h3>Chưa có lịch đăng ký trạm sạc nào</h3>
            <p>Đăng ký trụ sạc tương thích với xe đang thuê để giữ slot và chủ động Check-in bằng mã QR.</p>
            <Link to="/bookings/create" className="btn btn-primary">
              Đăng ký trạm sạc ngay
            </Link>
          </div>
        ) : (
          <section className="evr-charging-grid">
            {bookings.map((b) => (
              <article key={b.bookingId} className="evr-charging-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 12 }}>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: 'var(--evr-muted)', fontWeight: 600 }}>
                      {b.registrationCode || `Booking #${b.bookingId}`}
                    </span>
                    <h3 style={{ margin: '2px 0 0', fontSize: '1.08rem' }}>{b.station?.name || 'Trạm sạc EVR'}</h3>
                  </div>
                  <span className={`evr-badge evr-badge--${(b.bookingStatus || '').toLowerCase()}`}>
                    {BOOKING_STATUS_LABELS[b.bookingStatus] || b.bookingStatus}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                  <span className={`evr-badge evr-badge--${(b.sessionStatus || 'not_started').toLowerCase()}`}>
                    Phiên: {CHARGING_SESSION_STATUS_LABELS[b.sessionStatus] || b.sessionStatus || 'Chưa bắt đầu'}
                  </span>
                  <span className={`evr-badge evr-badge--${(b.paymentStatus || 'pending').toLowerCase()}`}>
                    TT: {CHARGING_PAYMENT_STATUS_LABELS[b.paymentStatus] || b.paymentStatus || 'Chờ thanh toán'}
                  </span>
                </div>

                <div className="evr-charging-kv">
                  <span>Trụ & Xe</span>
                  <strong>{b.port?.portCode || '—'} • {b.vehiclePlate}</strong>
                </div>
                <div className="evr-charging-kv">
                  <span>Khung giờ</span>
                  <strong>{formatDateTime(b.startTime)}</strong>
                </div>
                <div className="evr-charging-kv">
                  <span>Pin (trước → sau)</span>
                  <strong>
                    {b.startBattery ?? b.currentBatteryPercent ?? '—'}% → {b.endBattery ?? b.targetBatteryPercent ?? '—'}%
                  </strong>
                </div>
                <div className="evr-charging-kv">
                  <span>Cọc / Hoàn lại</span>
                  <strong>{formatCurrency(b.depositAmount)} / {formatCurrency(b.refundAmount)}</strong>
                </div>

                <div className="evr-charging-actions" style={{ marginTop: 14 }}>
                  <Link to={`/bookings/${b.bookingId}`} className="btn btn-primary btn-sm">
                    {b.bookingStatus === 'PENDING_PAYMENT'
                      ? 'Thanh toán ngay'
                      : b.bookingStatus === 'CONFIRMED'
                      ? 'QR Check-in'
                      : b.bookingStatus === 'CHECKED_IN'
                      ? 'Bắt đầu sạc'
                      : b.sessionStatus === 'CHARGING'
                      ? 'Quản lý phiên sạc'
                      : 'Xem chi tiết & đối soát'}
                  </Link>
                </div>
              </article>
            ))}
          </section>
        )}

        {violations.length > 0 && (
          <section className="evr-charging-card">
            <h2 style={{ marginTop: 0 }}>Lịch sử cảnh báo & vi phạm</h2>
            <div className="evr-charging-table-wrap">
              <table className="evr-charging-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Loại</th>
                    <th>Lần thứ</th>
                    <th>Xử lý</th>
                    <th>Lý do</th>
                  </tr>
                </thead>
                <tbody>
                  {violations.map((v) => (
                    <tr key={v.violationId}>
                      <td>{formatDateTime(v.createdAt)}</td>
                      <td>{v.violationType}</td>
                      <td><strong>{v.strikeNumber}</strong></td>
                      <td><span className="evr-badge evr-badge--no_show">{v.actionTaken}</span></td>
                      <td>{v.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </CustomerLayout>
  );
};

export default ChargingBookingHistoryPage;
