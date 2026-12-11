import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '@contexts/AuthContext';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import { bookingService } from '@services/booking.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import { BOOKING_STATUS_LABELS } from '@utils/constants';

import '@pages/customer/Charging/ChargingPages.css';

const formatDateTime = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.valueOf())
    ? raw
    : d.toLocaleString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const StaffChargingQueuePage = () => {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Active start/complete forms per booking
  const [startBatteryMap, setStartBatteryMap] = useState({});
  const [completingBooking, setCompletingBooking] = useState(null);
  const [completeForm, setCompleteForm] = useState({
    endBattery: '85',
    energyConsumedKwh: '25',
    paymentMethod: 'E_WALLET',
  });

  const loadQueue = useCallback(async () => {
    if (!user?.userId) return;
    setLoading(true);
    try {
      const data = await bookingService.getStaffChargingQueue(user.userId, statusFilter || null);
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải hàng đợi trạm sạc.');
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const metrics = useMemo(() => {
    return {
      total: bookings.length,
      confirmed: bookings.filter((b) => b.bookingStatus === 'CONFIRMED' || b.bookingStatus === 'PENDING').length,
      charging: bookings.filter((b) => b.bookingStatus === 'CHARGING').length,
      completed: bookings.filter((b) => b.bookingStatus === 'COMPLETED').length,
    };
  }, [bookings]);

  const handleStartCharging = async (bookingId) => {
    setActionLoadingId(bookingId);
    setError(null);
    setSuccess(null);
    try {
      const startBattery = startBatteryMap[bookingId];
      await bookingService.startCharging(bookingId, user.userId, startBattery ?? null);
      setSuccess(`Đã kích hoạt phiên sạc cho Booking #${bookingId}.`);
      loadQueue();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể bắt đầu phiên sạc.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleMarkNoShow = async (bookingId) => {
    setActionLoadingId(bookingId);
    setError(null);
    setSuccess(null);
    try {
      await bookingService.markNoShow(bookingId, user.userId);
      setSuccess(`Đã đánh dấu NO_SHOW cho Booking #${bookingId}.`);
      loadQueue();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể đánh dấu NO_SHOW.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const openCompleteModal = (booking) => {
    setCompletingBooking(booking);
    setCompleteForm({
      endBattery: '85',
      energyConsumedKwh: '20',
      paymentMethod: 'E_WALLET',
    });
    setError(null);
  };

  const handleCompleteSubmit = async (e) => {
    e.preventDefault();
    if (!completingBooking) return;
    setActionLoadingId(completingBooking.bookingId);
    setError(null);
    setSuccess(null);
    try {
      const res = await bookingService.completeCharging(completingBooking.bookingId, user.userId, {
        endBattery: completeForm.endBattery !== '' ? Number(completeForm.endBattery) : null,
        energyConsumedKwh: Number(completeForm.energyConsumedKwh),
        paymentMethod: completeForm.paymentMethod,
      });
      const total = res?.breakdown?.totalPrice ?? res?.booking?.totalPrice ?? 0;
      const ref = res?.payment?.transactionRef || '';
      setSuccess(
        `Hoàn tất phiên sạc Booking #${completingBooking.bookingId}! Tổng tiền: ${formatCurrency(total)}${ref ? ` (Mã GD: ${ref})` : ''}.`
      );
      setCompletingBooking(null);
      loadQueue();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể kết thúc phiên sạc.');
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <StaffLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">Station Charging Operations</span>
            <h1>Vận hành trạm sạc (Booking)</h1>
            <p>
              Xác nhận khách đến sạc, kích hoạt trụ sạc, chốt số kWh tiêu thụ và xuất thanh toán tự động vào bảng Payment hợp nhất.
            </p>
          </div>
          <button type="button" className="btn btn-outline-primary" onClick={loadQueue}>
            Làm mới hàng đợi
          </button>
        </section>

        <section className="evr-charging-metrics">
          <div className="evr-charging-metric">
            <span>Tổng booking tại trạm</span>
            <strong>{metrics.total}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Chờ kích hoạt</span>
            <strong>{metrics.confirmed}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Đang sạc</span>
            <strong>{metrics.charging}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Đã hoàn tất</span>
            <strong>{metrics.completed}</strong>
          </div>
        </section>

        <section className="evr-charging-card">
          <div className="evr-charging-toolbar">
            <div className="evr-charging-field">
              <label htmlFor="staffStatusFilter">Lọc trạng thái</label>
              <select
                id="staffStatusFilter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Tất cả</option>
                <option value="CONFIRMED">Đã xác nhận</option>
                <option value="CHARGING">Đang sạc</option>
                <option value="COMPLETED">Hoàn tất</option>
                <option value="NO_SHOW">Không đến</option>
                <option value="CANCELLED">Đã hủy</option>
              </select>
            </div>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {completingBooking && (
          <section className="evr-charging-card" style={{ borderColor: 'var(--evr-primary)' }}>
            <h2 style={{ marginTop: 0 }}>
              Chốt kWh & Thanh toán — Booking #{completingBooking.bookingId} (Trụ {completingBooking.port?.portCode})
            </h2>
            <form onSubmit={handleCompleteSubmit} className="evr-charging-form-grid">
              <div className="evr-charging-field">
                <label htmlFor="energyConsumedKwh">Sản lượng điện tiêu thụ (kWh) *</label>
                <input
                  id="energyConsumedKwh"
                  type="number"
                  step="0.1"
                  min="0"
                  required
                  value={completeForm.energyConsumedKwh}
                  onChange={(e) => setCompleteForm((p) => ({ ...p, energyConsumedKwh: e.target.value }))}
                />
              </div>
              <div className="evr-charging-field">
                <label htmlFor="endBattery">Mức pin kết thúc (%)</label>
                <input
                  id="endBattery"
                  type="number"
                  min="0"
                  max="100"
                  value={completeForm.endBattery}
                  onChange={(e) => setCompleteForm((p) => ({ ...p, endBattery: e.target.value }))}
                />
              </div>
              <div className="evr-charging-field">
                <label htmlFor="paymentMethod">Phương thức thanh toán</label>
                <select
                  id="paymentMethod"
                  value={completeForm.paymentMethod}
                  onChange={(e) => setCompleteForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                >
                  <option value="E_WALLET">Ví điện tử (E-Wallet)</option>
                  <option value="CARD">Thẻ ngân hàng (Card)</option>
                  <option value="CASH">Tiền mặt (Cash)</option>
                </select>
              </div>
              <div className="evr-charging-actions evr-charging-field--full">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={actionLoadingId === completingBooking.bookingId}
                >
                  {actionLoadingId === completingBooking.bookingId ? 'Đang xử lý...' : 'Xác nhận hoàn tất & Thanh toán'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setCompletingBooking(null)}
                >
                  Hủy
                </button>
              </div>
            </form>
          </section>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <LoadingSpinner />
          </div>
        ) : bookings.length === 0 ? (
          <div className="evr-charging-empty">
            <h3>Chưa có booking trạm sạc nào tại trạm của bạn</h3>
          </div>
        ) : (
          <section className="evr-charging-card">
            <div className="evr-charging-table-wrap">
              <table className="evr-charging-table">
                <thead>
                  <tr>
                    <th>Mã Booking</th>
                    <th>Khách hàng</th>
                    <th>Trụ sạc</th>
                    <th>Biển số</th>
                    <th>Khung giờ</th>
                    <th>Trạng thái</th>
                    <th>Tổng tiền</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => {
                    const isBusy = actionLoadingId === b.bookingId;
                    const badgeKey = (b.bookingStatus || '').toLowerCase();
                    return (
                      <tr key={b.bookingId}>
                        <td><strong>#{b.bookingId}</strong></td>
                        <td>{b.user?.name || `User #${b.user?.userId || '—'}`}</td>
                        <td>
                          {b.port ? `${b.port.portCode} (${b.port.maxPowerKw} kW)` : '—'}
                        </td>
                        <td>{b.vehiclePlate || b.vehicle?.plateNumber || '—'}</td>
                        <td>
                          <div>{formatDateTime(b.startTime)}</div>
                          <small style={{ color: 'var(--evr-muted)' }}>→ {formatDateTime(b.endTime)}</small>
                        </td>
                        <td>
                          <span className={`evr-badge evr-badge--${badgeKey}`}>
                            {BOOKING_STATUS_LABELS[b.bookingStatus] || b.bookingStatus}
                          </span>
                        </td>
                        <td>{formatCurrency(b.totalPrice ?? b.estimatedPrice)}</td>
                        <td>
                          <div className="evr-charging-actions">
                            {(b.bookingStatus === 'CONFIRMED' || b.bookingStatus === 'PENDING') && (
                              <>
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  placeholder="Pin %"
                                  style={{ width: 72, padding: '4px 6px', borderRadius: 6, border: '1px solid var(--evr-input-border)' }}
                                  value={startBatteryMap[b.bookingId] ?? ''}
                                  onChange={(e) =>
                                    setStartBatteryMap((prev) => ({ ...prev, [b.bookingId]: e.target.value }))
                                  }
                                />
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={isBusy}
                                  onClick={() => handleStartCharging(b.bookingId)}
                                >
                                  Bắt đầu sạc
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm"
                                  disabled={isBusy}
                                  onClick={() => handleMarkNoShow(b.bookingId)}
                                >
                                  No-Show
                                </button>
                              </>
                            )}
                            {b.bookingStatus === 'CHARGING' && (
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                disabled={isBusy}
                                onClick={() => openCompleteModal(b)}
                              >
                                Chốt kWh & Hoàn tất
                              </button>
                            )}
                            {b.bookingStatus === 'COMPLETED' && (
                              <span style={{ color: 'var(--evr-muted)', fontSize: '0.84rem' }}>
                                {b.energyConsumedKwh ?? 0} kWh
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </StaffLayout>
  );
};

export default StaffChargingQueuePage;
