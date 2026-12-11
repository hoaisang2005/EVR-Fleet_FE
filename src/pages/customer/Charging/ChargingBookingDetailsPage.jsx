import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import { bookingService } from '@services/booking.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import { BOOKING_STATUS_LABELS, CHARGER_TYPE_LABELS } from '@utils/constants';

import './ChargingPages.css';

const formatDateTime = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.valueOf())
    ? raw
    : d.toLocaleString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const ChargingBookingDetailsPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [booking, setBooking] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const res = await bookingService.getBooking(id);
        if (res && res.booking) {
          setBooking(res.booking);
          setPayments(Array.isArray(res.payments) ? res.payments : []);
        } else {
          setBooking(res || null);
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải thông tin lịch sạc.');
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [id]);

  const handleCancel = async () => {
    if (!user?.userId || !booking?.bookingId) return;
    setCancelling(true);
    setError(null);
    try {
      const updated = await bookingService.cancelBooking(booking.bookingId, user.userId);
      setBooking(updated);
      setSuccess('Đã hủy lịch sạc thành công.');
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể hủy lịch sạc.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <CustomerLayout>
      <div className="evr-charging-page">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <LoadingSpinner />
          </div>
        ) : !booking ? (
          <div className="evr-charging-empty">
            <h2>Không tìm thấy lịch đặt sạc #{id}</h2>
            <Link to="/bookings/history" className="btn btn-primary">
              Quay lại lịch sử sạc
            </Link>
          </div>
        ) : (
          <>
            <section className="evr-charging-hero">
              <div>
                <span className="evr-charging-hero__eyebrow">Chi tiết phiên sạc</span>
                <h1>Booking sạc #{booking.bookingId}</h1>
                <p>
                  {booking.station?.name || 'Trạm sạc EVR'} — Trụ {booking.port?.portCode || '—'} ({booking.port?.connectorType || '—'})
                </p>
              </div>
              <span className={`evr-badge evr-badge--${(booking.bookingStatus || '').toLowerCase()}`}>
                {BOOKING_STATUS_LABELS[booking.bookingStatus] || booking.bookingStatus}
              </span>
            </section>

            <ErrorMessage message={error} onDismiss={() => setError(null)} />
            <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

            <div className="evr-charging-split">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <section className="evr-charging-card">
                  <h2 style={{ marginTop: 0 }}>Thông tin trụ sạc & phương tiện</h2>
                  <div className="evr-charging-kv">
                    <span>Trạm sạc</span>
                    <strong>{booking.station?.name || '—'}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Địa chỉ</span>
                    <strong>{booking.station?.address || '—'}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Trụ sạc</span>
                    <strong>
                      {booking.port
                        ? `${booking.port.portCode} • ${CHARGER_TYPE_LABELS[booking.port.chargerType] || booking.port.chargerType} • ${booking.port.maxPowerKw} kW`
                        : '—'}
                    </strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Biển số xe</span>
                    <strong>{booking.vehiclePlate || booking.vehicle?.plateNumber || '—'}</strong>
                  </div>
                  {booking.notes && (
                    <div className="evr-charging-kv">
                      <span>Ghi chú</span>
                      <strong>{booking.notes}</strong>
                    </div>
                  )}
                </section>

                <section className="evr-charging-card">
                  <h2 style={{ marginTop: 0 }}>Thời gian & đo đếm điện năng</h2>
                  <div className="evr-charging-kv">
                    <span>Khung giờ đặt</span>
                    <strong>
                      {formatDateTime(booking.startTime)} → {formatDateTime(booking.endTime)}
                    </strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Thực tế sạc</span>
                    <strong>
                      {booking.actualStartTime
                        ? `${formatDateTime(booking.actualStartTime)} → ${formatDateTime(booking.actualEndTime)}`
                        : 'Chưa bắt đầu'}
                    </strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Mức pin</span>
                    <strong>
                      {booking.startBattery != null ? `${booking.startBattery}%` : '—'} →{' '}
                      {booking.endBattery != null ? `${booking.endBattery}%` : '—'}
                    </strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Điện năng tiêu thụ</span>
                    <strong>{booking.energyConsumedKwh != null ? `${booking.energyConsumedKwh} kWh` : '—'}</strong>
                  </div>
                </section>

                <section className="evr-charging-card">
                  <h2 style={{ marginTop: 0 }}>Lịch sử thanh toán (Payment)</h2>
                  {payments.length === 0 ? (
                    <p style={{ margin: 0, color: 'var(--evr-muted)' }}>
                      Thanh toán sẽ được ghi nhận tự động khi nhân viên trạm kết thúc phiên sạc.
                    </p>
                  ) : (
                    <div className="evr-charging-table-wrap">
                      <table className="evr-charging-table">
                        <thead>
                          <tr>
                            <th>Mã GD</th>
                            <th>Loại</th>
                            <th>Phương thức</th>
                            <th>Số tiền</th>
                            <th>Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody>
                          {payments.map((p) => (
                            <tr key={p.paymentId}>
                              <td>{p.transactionRef || `#${p.paymentId}`}</td>
                              <td>{p.paymentType || 'CHARGING_BOOKING'}</td>
                              <td>{p.method}</td>
                              <td><strong>{formatCurrency(p.amount)}</strong></td>
                              <td>
                                <span className={`evr-badge evr-badge--${(p.status || '').toLowerCase()}`}>
                                  {p.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="evr-charging-card">
                  <h3 style={{ marginTop: 0 }}>Tổng hợp chi phí</h3>
                  <div className="evr-charging-kv">
                    <span>Phí giữ chỗ ước tính</span>
                    <strong>{formatCurrency(booking.estimatedPrice)}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Phí lưu bãi quá giờ</span>
                    <strong>{formatCurrency(booking.idleFee)}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Tổng thanh toán</span>
                    <strong style={{ fontSize: '1.15rem', color: 'var(--evr-primary)' }}>
                      {formatCurrency(booking.totalPrice ?? booking.estimatedPrice)}
                    </strong>
                  </div>
                </div>

                <div className="evr-charging-card">
                  <h3 style={{ marginTop: 0 }}>Hành động</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(booking.bookingStatus === 'CONFIRMED' || booking.bookingStatus === 'PENDING') && (
                      <button
                        type="button"
                        className="btn btn-outline-danger w-100"
                        onClick={handleCancel}
                        disabled={cancelling}
                      >
                        {cancelling ? 'Đang hủy...' : 'Hủy lịch đặt sạc'}
                      </button>
                    )}
                    <Link to="/bookings/history" className="btn btn-outline-secondary w-100">
                      Quay lại lịch sử sạc
                    </Link>
                  </div>
                </div>
              </aside>
            </div>
          </>
        )}
      </div>
    </CustomerLayout>
  );
};

export default ChargingBookingDetailsPage;
