import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@contexts/AuthContext';
import StaffLayout from '@components/layout/StaffLayout/StaffLayout';
import { bookingService } from '@services/booking.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import {
  BOOKING_STATUS_LABELS,
  CHARGING_PAYMENT_STATUS_LABELS,
  CHARGING_PORT_STATUS_LABELS,
  CHARGING_SESSION_STATUS_LABELS,
} from '@utils/constants';

import '@pages/customer/Charging/ChargingPages.css';

const formatDateTime = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.valueOf())
    ? raw
    : d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} ₫`;

const StaffChargingQueuePage = () => {
  const { user } = useAuth();
  const [monitor, setMonitor] = useState(null);
  const [stationHistory, setStationHistory] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [activeTab, setActiveTab] = useState('bookings');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const loadData = useCallback(async () => {
    if (!user?.userId) return;
    setLoading(true);
    try {
      const data = await bookingService.getStaffChargingMonitor(user.userId, null, statusFilter || null);
      setMonitor(data);
      if (data?.stationId) {
        const hist = await bookingService.getStationChargingHistory(data.stationId);
        setStationHistory(hist);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải dữ liệu giám sát trạm sạc.');
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExpireHolds = async () => {
    setBusyId('expire');
    setError(null);
    setSuccess(null);
    try {
      const res = await bookingService.staffExpireStaleHolds();
      setSuccess(`Đã kiểm tra và giải phóng ${res?.expiredCount || 0} slot giữ chỗ tạm quá hạn 5 phút.`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể giải phóng slot hết hạn.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkNoShow = async (bookingId) => {
    setBusyId(bookingId);
    setError(null);
    setSuccess(null);
    try {
      const res = await bookingService.staffProcessNoShow(
        bookingId,
        user.userId,
        'Nhân viên xác nhận khách không đến check-in sau thời gian chờ'
      );
      setSuccess(
        `Đã xử lý No-show cho #${bookingId} (Vi phạm lần ${res.strikeNumber} → ${res.actionTaken}, khấu trừ 100% cọc).`
      );
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xử lý No-show.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCloseUnclosed = async (bookingId) => {
    setBusyId(bookingId);
    setError(null);
    setSuccess(null);
    try {
      const res = await bookingService.staffCloseUnclosedSession(bookingId, user.userId, {
        reason: 'Staff đóng phiên sạc khách quên kết thúc và giải phóng trụ',
      });
      setSuccess(
        `Đã đóng cưỡng chế phiên #${bookingId} (quá giờ ${res.overstayMinutes}p, phí quá giờ ${formatCurrency(res.idleFee)}) và giải phóng trụ.`
      );
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể đóng phiên sạc.');
    } finally {
      setBusyId(null);
    }
  };

  const summary = monitor?.summary || {};
  const bookings = monitor?.bookings || [];
  const ports = monitor?.ports || [];
  const anomalies = monitor?.anomalies || [];
  const payments = monitor?.payments || [];

  return (
    <StaffLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">Station Charging Monitoring</span>
            <h1>Giám sát trạm sạc & Xử lý ngoại lệ</h1>
            <p>
              Khách hàng tự thực hiện đăng ký, Check-in QR, bắt đầu và kết thúc phiên sạc. Staff theo dõi trạng thái trụ/slot, tiếp nhận sự cố bất thường, No-show và phiên chưa kết thúc.
            </p>
          </div>
          <div className="evr-charging-actions">
            <button type="button" className="btn btn-outline-secondary" disabled={busyId === 'expire'} onClick={handleExpireHolds}>
              Giải phóng slot hết hạn 5p
            </button>
            <button type="button" className="btn btn-primary" onClick={loadData}>
              Làm mới
            </button>
          </div>
        </section>

        <section className="evr-charging-metrics">
          <div className="evr-charging-metric">
            <span>Tổng đăng ký</span>
            <strong>{summary.totalRegistrations || 0}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Đã xác nhận / Check-in</span>
            <strong>{(summary.confirmed || 0) + (summary.checkedIn || 0)}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Đang sạc</span>
            <strong>{summary.chargingNow || 0}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>No-show / Đến muộn</span>
            <strong>{summary.noShow || 0} / {summary.lateArrivals || 0}</strong>
          </div>
          <div className="evr-charging-metric">
            <span>Chờ xác minh pin</span>
            <strong style={{ color: (summary.pendingVerification || 0) > 0 ? '#b45309' : undefined }}>
              {summary.pendingVerification || 0}
            </strong>
          </div>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        <div className="evr-charging-tabs">
          <button
            type="button"
            className={`evr-charging-tab ${activeTab === 'bookings' ? 'evr-charging-tab--active' : ''}`}
            onClick={() => setActiveTab('bookings')}
          >
            Đăng ký & Phiên sạc ({bookings.length})
          </button>
          <button
            type="button"
            className={`evr-charging-tab ${activeTab === 'ports' ? 'evr-charging-tab--active' : ''}`}
            onClick={() => setActiveTab('ports')}
          >
            Trạng thái trụ ({ports.length})
          </button>
          <button
            type="button"
            className={`evr-charging-tab ${activeTab === 'anomalies' ? 'evr-charging-tab--active' : ''}`}
            onClick={() => setActiveTab('anomalies')}
          >
            Bất thường & Ngoại lệ ({anomalies.length})
          </button>
          <button
            type="button"
            className={`evr-charging-tab ${activeTab === 'payments' ? 'evr-charging-tab--active' : ''}`}
            onClick={() => setActiveTab('payments')}
          >
            Thanh toán & Hoàn cọc ({payments.length})
          </button>
          <button
            type="button"
            className={`evr-charging-tab ${activeTab === 'history' ? 'evr-charging-tab--active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            Thống kê lịch sử trạm
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <LoadingSpinner />
          </div>
        ) : (
          <>
            {activeTab === 'bookings' && (
              <section className="evr-charging-card">
                <div className="evr-charging-card__head">
                  <h2>Danh sách đăng ký & phiên sạc ({bookings.length})</h2>
                  <div className="evr-charging-field" style={{ minWidth: 200 }}>
                    <select id="staffStatusFilter" aria-label="Lọc trạng thái đăng ký" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option value="">Tất cả trạng thái</option>
                      <option value="PENDING_PAYMENT">Chờ thanh toán</option>
                      <option value="CONFIRMED">Đã xác nhận</option>
                      <option value="CHECKED_IN">Đã Check-in</option>
                      <option value="IN_PROGRESS">Đang sử dụng</option>
                      <option value="COMPLETED">Hoàn tất</option>
                      <option value="NO_SHOW">No-show</option>
                      <option value="CANCELLED">Đã hủy</option>
                      <option value="EXPIRED">Hết hạn</option>
                    </select>
                  </div>
                </div>
                <div className="evr-charging-table-wrap">
                  <table className="evr-charging-table">
                    <thead>
                      <tr>
                        <th>Mã đăng ký</th>
                        <th>Khách hàng & Xe</th>
                        <th>Trụ</th>
                        <th>Khung giờ</th>
                        <th>3 Trạng thái</th>
                        <th>Pin / Quá giờ</th>
                        <th>Xử lý ngoại lệ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((b) => (
                        <tr key={b.bookingId}>
                          <td><strong>{b.registrationCode || `#${b.bookingId}`}</strong></td>
                          <td>
                            <div>{b.user?.name || `User #${b.user?.userId}`}</div>
                            <small style={{ color: 'var(--evr-muted)' }}>{b.vehiclePlate}</small>
                          </td>
                          <td>{b.port?.portCode || '—'}</td>
                          <td>
                            <div>{formatDateTime(b.startTime)}</div>
                            <small style={{ color: 'var(--evr-muted)' }}>→ {formatDateTime(b.endTime)}</small>
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                              <span className={`evr-badge evr-badge--${(b.bookingStatus || '').toLowerCase()}`}>
                                {BOOKING_STATUS_LABELS[b.bookingStatus] || b.bookingStatus}
                              </span>
                              <span className={`evr-badge evr-badge--${(b.sessionStatus || 'not_started').toLowerCase()}`}>
                                {CHARGING_SESSION_STATUS_LABELS[b.sessionStatus] || b.sessionStatus || 'Chưa bắt đầu'}
                              </span>
                              <span className={`evr-badge evr-badge--${(b.paymentStatus || 'pending').toLowerCase()}`}>
                                {CHARGING_PAYMENT_STATUS_LABELS[b.paymentStatus] || b.paymentStatus || 'Chờ TT'}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div>{b.startBattery ?? b.currentBatteryPercent ?? '—'}% → {b.endBattery ?? b.targetBatteryPercent ?? '—'}%</div>
                            <small style={{ color: 'var(--evr-muted)' }}>
                              Muộn: {b.lateMinutes || 0}p • Quá giờ: {b.overstayMinutes || 0}p
                            </small>
                          </td>
                          <td>
                            <div className="evr-charging-actions">
                              {b.bookingStatus === 'CONFIRMED' && !b.checkedInAt && (
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm"
                                  disabled={busyId === b.bookingId}
                                  onClick={() => handleMarkNoShow(b.bookingId)}
                                >
                                  Xử lý No-show
                                </button>
                              )}
                              {(b.sessionStatus === 'CHARGING' || b.bookingStatus === 'IN_PROGRESS') && (
                                <button
                                  type="button"
                                  className="btn btn-outline-warning btn-sm"
                                  disabled={busyId === b.bookingId}
                                  onClick={() => handleCloseUnclosed(b.bookingId)}
                                >
                                  Đóng phiên chưa kết thúc
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {bookings.length === 0 && (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center', color: 'var(--evr-muted)' }}>
                            Chưa có đăng ký trạm sạc nào.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === 'ports' && (
              <section className="evr-charging-grid">
                {ports.map((p) => (
                  <article key={p.portId} className="evr-charging-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <strong>{p.portCode} {p.portName ? `— ${p.portName}` : ''}</strong>
                      <span className={`evr-badge evr-badge--${(p.status || '').toLowerCase()}`}>
                        {CHARGING_PORT_STATUS_LABELS[p.status] || p.status}
                      </span>
                    </div>
                    <div className="evr-charging-kv"><span>Chuẩn & Công suất</span><strong>{p.connectorType} • {p.maxPowerKw} kW</strong></div>
                    <div className="evr-charging-kv"><span>Phí giữ trụ / Điện</span><strong>{formatCurrency(p.hourlyRate)}/h • {formatCurrency(p.pricePerKwh)}/kWh</strong></div>
                    <div className="evr-charging-kv"><span>Tiền cọc trụ</span><strong>{formatCurrency(p.depositAmount)}</strong></div>
                    <div className="evr-charging-kv"><span>Phí quá giờ / Đến muộn</span><strong>{formatCurrency(p.idleFeePerMinute)}/p • {formatCurrency(p.lateArrivalFeePerMinute)}/p</strong></div>
                  </article>
                ))}
              </section>
            )}

            {activeTab === 'anomalies' && (
              <section className="evr-charging-card">
                <h2 style={{ marginTop: 0 }}>Danh sách ngoại lệ (No-show, đến muộn, pin bất thường, chưa kết thúc phiên)</h2>
                <div className="evr-charging-table-wrap">
                  <table className="evr-charging-table">
                    <thead>
                      <tr>
                        <th>Mã</th>
                        <th>Khách hàng</th>
                        <th>Trạng thái</th>
                        <th>Chi tiết bất thường</th>
                        <th>Khấu trừ / Hoàn</th>
                      </tr>
                    </thead>
                    <tbody>
                      {anomalies.map((a) => (
                        <tr key={a.bookingId}>
                          <td><strong>{a.registrationCode || `#${a.bookingId}`}</strong></td>
                          <td>{a.user?.name} ({a.vehiclePlate})</td>
                          <td>
                            <span className={`evr-badge evr-badge--${(a.sessionStatus === 'PENDING_VERIFICATION' ? 'pending_verification' : a.bookingStatus || '').toLowerCase()}`}>
                              {a.sessionStatus === 'PENDING_VERIFICATION' ? 'Chờ xác minh pin' : (BOOKING_STATUS_LABELS[a.bookingStatus] || a.bookingStatus)}
                            </span>
                          </td>
                          <td>
                            {a.abnormalBatteryFlag && <div>Pin bất thường ({a.startBattery}% → {a.endBattery}%): {a.abnormalBatteryReason}</div>}
                            {a.lateMinutes > 0 && <div>Đến muộn {a.lateMinutes} phút (khấu trừ {formatCurrency(a.lateArrivalDeduction)})</div>}
                            {a.bookingStatus === 'NO_SHOW' && <div>No-show: {a.cancelReason}</div>}
                          </td>
                          <td>{formatCurrency(a.depositForfeitedAmount)} / {formatCurrency(a.refundAmount)}</td>
                        </tr>
                      ))}
                      {anomalies.length === 0 && (
                        <tr>
                          <td colSpan="5" style={{ textAlign: 'center', color: 'var(--evr-muted)' }}>
                            Chưa ghi nhận trường hợp bất thường nào.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === 'payments' && (
              <section className="evr-charging-card">
                <h2 style={{ marginTop: 0 }}>Lịch sử thanh toán, khấu trừ & hoàn cọc tại trạm</h2>
                <div className="evr-charging-table-wrap">
                  <table className="evr-charging-table">
                    <thead>
                      <tr>
                        <th>Mã GD</th>
                        <th>Đăng ký</th>
                        <th>Loại</th>
                        <th>Số tiền</th>
                        <th>Trạng thái</th>
                        <th>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.paymentId}>
                          <td><code>{p.transactionRef || `#${p.paymentId}`}</code></td>
                          <td>{p.booking?.registrationCode || `#${p.booking?.bookingId}`}</td>
                          <td>{p.paymentType}</td>
                          <td><strong>{formatCurrency(p.amount)}</strong></td>
                          <td><span className={`evr-badge evr-badge--${(p.status || '').toLowerCase()}`}>{p.status}</span></td>
                          <td style={{ fontSize: '0.82rem', color: 'var(--evr-muted)' }}>{p.notes || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === 'history' && stationHistory && (
              <section className="evr-charging-card">
                <h2 style={{ marginTop: 0 }}>Thống kê lịch sử trạm: {stationHistory.station?.name}</h2>
                <div className="evr-charging-metrics" style={{ marginBottom: 16 }}>
                  <div className="evr-charging-metric">
                    <span>Hoàn thành / Hủy / No-show</span>
                    <strong>{stationHistory.completedSessions} / {stationHistory.cancelledRegistrations} / {stationHistory.noShowCount}</strong>
                  </div>
                  <div className="evr-charging-metric">
                    <span>Doanh thu phí giữ trụ</span>
                    <strong>{formatCurrency(stationHistory.slotFeeRevenue)}</strong>
                  </div>
                  <div className="evr-charging-metric">
                    <span>Doanh thu phí điện</span>
                    <strong>{formatCurrency(stationHistory.energyFeeRevenue)}</strong>
                  </div>
                  <div className="evr-charging-metric">
                    <span>Doanh thu phí quá giờ</span>
                    <strong>{formatCurrency(stationHistory.overtimeFeeRevenue)}</strong>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--evr-muted)' }}>
                  Số khách từng đăng ký: <strong>{(stationHistory.customers || []).length}</strong> • Số xe từng sạc: <strong>{(stationHistory.vehicles || []).length}</strong> (tổng hợp hoàn toàn từ dữ liệu thực trong database).
                </p>
              </section>
            )}
          </>
        )}
      </div>
    </StaffLayout>
  );
};

export default StaffChargingQueuePage;
