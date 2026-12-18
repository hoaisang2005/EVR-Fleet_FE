import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import { bookingService } from '@services/booking.service';
import { vehicleLifecycleService } from '@services/vehicleLifecycle.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import RefundRequestBox from '@components/common/RefundRequestBox';
import {
  BOOKING_STATUS_LABELS,
  CHARGER_TYPE_LABELS,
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

const ChargingBookingDetailsPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Forms for self-service steps
  const [qrInput, setQrInput] = useState('');
  const [startForm, setStartForm] = useState({ startBattery: '', notes: '', evidenceImages: [], evidenceVideos: [] });
  const [endForm, setEndForm] = useState({
    endBattery: '',
    notes: '',
    evidenceImages: [],
    evidenceVideos: [],
    confirmAbnormal: false,
    abnormalReason: '',
  });
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [extendMinutes, setExtendMinutes] = useState('15');
  const [payMethod, setPayMethod] = useState('E_WALLET');
  const [uploading, setUploading] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingService.getChargingRegistrationDetail(id, user?.userId);
      setDetail(res);
      if (res?.booking) {
        setQrInput(res.booking.qrCodeToken || res.booking.registrationCode || '');
        setStartForm((prev) => ({
          ...prev,
          startBattery:
            prev.startBattery !== ''
              ? prev.startBattery
              : String(res.booking.currentBatteryPercent ?? res.booking.startBattery ?? ''),
        }));
        setEndForm((prev) => ({
          ...prev,
          endBattery:
            prev.endBattery !== ''
              ? prev.endBattery
              : String(res.booking.targetBatteryPercent ?? ''),
        }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải thông tin đăng ký trạm sạc.');
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const booking = detail?.booking || null;
  const payments = detail?.payments || [];
  const nextSlot = detail?.nextSlotBooking || null;

  const handleUploadMedia = async (files, targetForm, fieldName) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const urls = [];
      for (const file of Array.from(files)) {
        const res = await vehicleLifecycleService.uploadMedia(file);
        if (res?.url) urls.push(res.url);
      }
      if (targetForm === 'start') {
        setStartForm((p) => ({ ...p, [fieldName]: [...p[fieldName], ...urls] }));
      } else {
        setEndForm((p) => ({ ...p, [fieldName]: [...p[fieldName], ...urls] }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải tệp minh chứng lên.');
    } finally {
      setUploading(false);
    }
  };

  const handlePayDemo = async (simulateResult = 'SUCCESS') => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await bookingService.payChargingRegistration(booking.bookingId, user.userId, {
        paymentMethod: payMethod,
        simulateResult,
      });
      if (res.expired || !res.paid) {
        setError(res.message || 'Thanh toán mô phỏng không thành công.');
      } else {
        setSuccess('Thanh toán mô phỏng thành công! Đã mở khóa mã QR Check-in.');
      }
      await loadDetail();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xử lý thanh toán mô phỏng.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckIn = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await bookingService.checkInCharging(user.userId, {
        qrCodeToken: qrInput.startsWith('EVR-QR-') ? qrInput : null,
        registrationCode: !qrInput.startsWith('EVR-QR-') ? qrInput : null,
        bookingId: booking.bookingId,
      });
      if (res.onTime) {
        setSuccess('Check-in đúng giờ thành công! Bạn có thể nhập pin và bắt đầu phiên sạc.');
      } else {
        setSuccess(
          `Check-in thành công (đến muộn ${res.lateMinutes} phút, khấu trừ cọc ${formatCurrency(res.lateArrivalDeduction)}).`
        );
      }
      await loadDetail();
    } catch (err) {
      setError(err.response?.data?.message || 'Check-in thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartSession = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await bookingService.startCustomerChargingSession(booking.bookingId, user.userId, {
        startBattery: Number(startForm.startBattery),
        notes: startForm.notes.trim() || null,
        evidenceImages: startForm.evidenceImages,
        evidenceVideos: startForm.evidenceVideos,
      });
      setSuccess('Đã bắt đầu phiên sạc! Trụ sạc chuyển sang trạng thái Đang sử dụng.');
      await loadDetail();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể bắt đầu phiên sạc.');
    } finally {
      setBusy(false);
    }
  };

  const handleExtendSession = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await bookingService.extendCustomerChargingSession(
        booking.bookingId,
        user.userId,
        Number(extendMinutes)
      );
      setSuccess(
        `Đã gia hạn thêm ${res.additionalMinutes} phút (đến ${formatDateTime(res.newEndTime)}, phụ phí giữ trụ +${formatCurrency(res.extraSlotFee)}).`
      );
      await loadDetail();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể gia hạn phiên sạc.');
    } finally {
      setBusy(false);
    }
  };

  const handleEndSession = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await bookingService.endCustomerChargingSession(booking.bookingId, user.userId, {
        endBattery: Number(endForm.endBattery),
        notes: endForm.notes.trim() || null,
        evidenceImages: endForm.evidenceImages,
        evidenceVideos: endForm.evidenceVideos,
        confirmAbnormal: endForm.confirmAbnormal,
        abnormalReason: endForm.abnormalReason.trim() || null,
      });
      if (res.pendingVerification) {
        setSuccess(res.message);
      } else {
        setSuccess(
          `Kết thúc phiên sạc & đối soát thành công! Hoàn lại: ${formatCurrency(res.reconciliation?.refundAmount)}. Trụ đã được giải phóng.`
        );
      }
      await loadDetail();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể kết thúc phiên sạc.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (e) => {
    e.preventDefault();
    if (!cancelReason.trim()) {
      setError('Vui lòng nhập lý do hủy đăng ký.');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await bookingService.cancelChargingRegistration(booking.bookingId, user.userId, cancelReason.trim());
      setSuccess(
        `Đã hủy đăng ký (${res.refundTier}). Hoàn lại: ${formatCurrency(res.refundAmount)}, Khấu trừ cọc: ${formatCurrency(res.forfeitedDeposit)}.`
      );
      setShowCancelBox(false);
      await loadDetail();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể hủy đăng ký.');
    } finally {
      setBusy(false);
    }
  };

  const startBatteryVal = Number(booking?.startBattery ?? booking?.currentBatteryPercent ?? 0);
  const endBatteryLower = endForm.endBattery !== '' && Number(endForm.endBattery) < startBatteryVal;

  return (
    <CustomerLayout>
      <div className="evr-charging-page">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <LoadingSpinner />
          </div>
        ) : !booking ? (
          <div className="evr-charging-empty">
            <h2>Không tìm thấy đăng ký trạm sạc #{id}</h2>
            <Link to="/bookings/history" className="btn btn-primary">
              Quay lại lịch sử sạc
            </Link>
          </div>
        ) : (
          <>
            <section className="evr-charging-hero">
              <div>
                <span className="evr-charging-hero__eyebrow">
                  {booking.registrationCode || `Booking #${booking.bookingId}`}
                </span>
                <h1>Chi tiết đăng ký & phiên sạc</h1>
                <p>
                  {booking.station?.name || 'Trạm sạc EVR'} — Trụ {booking.port?.portCode || '—'} ({booking.port?.connectorType || '—'} • {booking.port?.maxPowerKw || '—'} kW)
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                <span className={`evr-badge evr-badge--${(booking.bookingStatus || '').toLowerCase()}`}>
                  Đăng ký: {BOOKING_STATUS_LABELS[booking.bookingStatus] || booking.bookingStatus}
                </span>
                <span className={`evr-badge evr-badge--${(booking.sessionStatus || 'not_started').toLowerCase()}`}>
                  Phiên sạc: {CHARGING_SESSION_STATUS_LABELS[booking.sessionStatus] || booking.sessionStatus || 'Chưa bắt đầu'}
                </span>
                <span className={`evr-badge evr-badge--${(booking.paymentStatus || 'pending').toLowerCase()}`}>
                  Thanh toán: {CHARGING_PAYMENT_STATUS_LABELS[booking.paymentStatus] || booking.paymentStatus || 'Chờ thanh toán'}
                </span>
              </div>
            </section>

            <ErrorMessage message={error} onDismiss={() => setError(null)} />
            <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

            {/* SELF-SERVICE WORKFLOW PANELS */}
            {booking.bookingStatus === 'PENDING_PAYMENT' && (
              <section className="evr-charging-card" style={{ borderColor: '#f59e0b', borderWidth: 2 }}>
                <h2 style={{ marginTop: 0 }}>Hoàn tất thanh toán mô phỏng (Hạn giữ slot: {formatDateTime(booking.holdExpiresAt)})</h2>
                <div className="evr-charging-toolbar">
                  <div className="evr-charging-field">
                    <label>Phương thức mô phỏng</label>
                    <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                      <option value="E_WALLET">Ví điện tử Demo</option>
                      <option value="VNPAY">VNPay QR Demo</option>
                      <option value="CARD">Thẻ Demo</option>
                    </select>
                  </div>
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => handlePayDemo('SUCCESS')}>
                    ✓ Xác nhận thanh toán ({formatCurrency(booking.prepaidTotal)})
                  </button>
                  <button type="button" className="btn btn-outline-danger" disabled={busy} onClick={() => handlePayDemo('FAILED')}>
                    Mô phỏng lỗi thanh toán
                  </button>
                </div>
              </section>
            )}

            {booking.bookingStatus === 'CONFIRMED' && (
              <section className="evr-charging-card" style={{ borderColor: 'var(--evr-primary)', borderWidth: 2 }}>
                <h2 style={{ marginTop: 0 }}>Check-in tại trạm sạc (Mã QR dùng 1 lần)</h2>
                <div className="evr-charging-form-grid">
                  <div>
                    <div className="evr-charging-kv">
                      <span>Mã đăng ký</span>
                      <strong>{booking.registrationCode || `#${booking.bookingId}`}</strong>
                    </div>
                    <div className="evr-charging-kv">
                      <span>Mã QR Check-in</span>
                      <strong style={{ fontFamily: 'monospace' }}>{booking.qrCodeToken || '—'}</strong>
                    </div>
                    <p style={{ fontSize: '0.84rem', color: 'var(--evr-muted)', marginTop: 8 }}>
                      Quét mã QR hoặc nhập mã đăng ký khi đến trạm. Mỗi mã QR chỉ sử dụng duy nhất 1 lần.
                    </p>
                  </div>
                  <form onSubmit={handleCheckIn} className="evr-charging-field">
                    <label htmlFor="qrInput">Mã QR / Mã đăng ký Check-in</label>
                    <input id="qrInput" type="text" value={qrInput} onChange={(e) => setQrInput(e.target.value)} required />
                    <button type="submit" className="btn btn-primary" style={{ marginTop: 8 }} disabled={busy}>
                      {busy ? 'Đang xác minh...' : '✓ Xác nhận Check-in tại trạm'}
                    </button>
                  </form>
                </div>
              </section>
            )}

            {booking.bookingStatus === 'CHECKED_IN' && (
              <section className="evr-charging-card" style={{ borderColor: '#0369a1', borderWidth: 2 }}>
                <h2 style={{ marginTop: 0 }}>Bắt đầu phiên sạc</h2>
                {booking.lateMinutes > 0 && (
                  <div className="evr-charging-banner evr-charging-banner--warn" style={{ marginBottom: 14 }}>
                    Bạn check-in muộn <strong>{booking.lateMinutes} phút</strong>. Tiền khấu trừ từ cọc: <strong>{formatCurrency(booking.lateArrivalDeduction)}</strong>.
                  </div>
                )}
                <form onSubmit={handleStartSession} className="evr-charging-form-grid">
                  <div className="evr-charging-field">
                    <label htmlFor="startBattery">Phần trăm pin trước khi sạc (%) *</label>
                    <input
                      id="startBattery"
                      type="number"
                      min="0"
                      max="100"
                      required
                      value={startForm.startBattery}
                      onChange={(e) => setStartForm((p) => ({ ...p, startBattery: e.target.value }))}
                    />
                  </div>
                  <div className="evr-charging-field">
                    <label htmlFor="startNotes">Ghi chú trước sạc</label>
                    <input
                      id="startNotes"
                      type="text"
                      placeholder="Tình trạng cổng sạc, màn hình xe..."
                      value={startForm.notes}
                      onChange={(e) => setStartForm((p) => ({ ...p, notes: e.target.value }))}
                    />
                  </div>
                  <div className="evr-charging-field">
                    <label>Ảnh minh chứng trước sạc (tùy chọn)</label>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploading}
                      onChange={(e) => handleUploadMedia(e.target.files, 'start', 'evidenceImages')}
                    />
                    {startForm.evidenceImages.length > 0 && (
                      <small style={{ color: 'var(--evr-primary)' }}>Đã tải {startForm.evidenceImages.length} ảnh</small>
                    )}
                  </div>
                  <div className="evr-charging-field">
                    <label>Video minh chứng trước sạc (tùy chọn)</label>
                    <input
                      type="file"
                      accept="video/*"
                      multiple
                      disabled={uploading}
                      onChange={(e) => handleUploadMedia(e.target.files, 'start', 'evidenceVideos')}
                    />
                    {startForm.evidenceVideos.length > 0 && (
                      <small style={{ color: 'var(--evr-primary)' }}>Đã tải {startForm.evidenceVideos.length} video</small>
                    )}
                  </div>
                  <div className="evr-charging-field--full">
                    <button type="submit" className="btn btn-primary" disabled={busy || uploading}>
                      {busy ? 'Đang kích hoạt...' : '⚡ Bắt đầu phiên sạc'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {(booking.sessionStatus === 'CHARGING' || booking.bookingStatus === 'IN_PROGRESS' || booking.bookingStatus === 'CHARGING') && (
              <section className="evr-charging-card" style={{ borderColor: '#0f766e', borderWidth: 2 }}>
                <h2 style={{ marginTop: 0 }}>Phiên sạc đang hoạt động</h2>
                {nextSlot ? (
                  <div className="evr-charging-banner evr-charging-banner--danger" style={{ marginBottom: 14 }}>
                    <strong>Cảnh báo slot kế tiếp đã có người đăng ký lúc {formatDateTime(nextSlot.startTime)}:</strong> Bạn bắt buộc phải kết thúc phiên sạc trước thời điểm này và không thể gia hạn.
                  </div>
                ) : (
                  <div className="evr-charging-banner evr-charging-banner--info" style={{ marginBottom: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                      <span>Slot tiếp theo đang trống — bạn có thể gia hạn nếu chưa đạt mức pin mong muốn.</span>
                      <div className="evr-charging-actions">
                        <select
                          value={extendMinutes}
                          onChange={(e) => setExtendMinutes(e.target.value)}
                          style={{ padding: '6px 10px', borderRadius: 8 }}
                        >
                          <option value="15">+15 phút</option>
                          <option value="30">+30 phút</option>
                          <option value="45">+45 phút</option>
                          <option value="60">+60 phút</option>
                        </select>
                        <button type="button" className="btn btn-outline-primary btn-sm" disabled={busy} onClick={handleExtendSession}>
                          Gia hạn phiên sạc
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <form onSubmit={handleEndSession} className="evr-charging-form-grid">
                  <div className="evr-charging-field">
                    <label htmlFor="endBattery">Phần trăm pin sau khi sạc (%) *</label>
                    <input
                      id="endBattery"
                      type="number"
                      min="0"
                      max="100"
                      required
                      value={endForm.endBattery}
                      onChange={(e) => setEndForm((p) => ({ ...p, endBattery: e.target.value }))}
                    />
                  </div>
                  <div className="evr-charging-field">
                    <label htmlFor="endNotes">Ghi chú kết thúc</label>
                    <input
                      id="endNotes"
                      type="text"
                      placeholder="Ghi chú phiên sạc..."
                      value={endForm.notes}
                      onChange={(e) => setEndForm((p) => ({ ...p, notes: e.target.value }))}
                    />
                  </div>
                  <div className="evr-charging-field">
                    <label>Ảnh minh chứng sau sạc (tùy chọn)</label>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploading}
                      onChange={(e) => handleUploadMedia(e.target.files, 'end', 'evidenceImages')}
                    />
                    {endForm.evidenceImages.length > 0 && (
                      <small style={{ color: 'var(--evr-primary)' }}>Đã tải {endForm.evidenceImages.length} ảnh</small>
                    )}
                  </div>
                  <div className="evr-charging-field">
                    <label>Video minh chứng sau sạc (tùy chọn)</label>
                    <input
                      type="file"
                      accept="video/*"
                      multiple
                      disabled={uploading}
                      onChange={(e) => handleUploadMedia(e.target.files, 'end', 'evidenceVideos')}
                    />
                    {endForm.evidenceVideos.length > 0 && (
                      <small style={{ color: 'var(--evr-primary)' }}>Đã tải {endForm.evidenceVideos.length} video</small>
                    )}
                  </div>

                  {endBatteryLower && (
                    <div className="evr-charging-field evr-charging-field--full">
                      <div className="evr-charging-banner evr-charging-banner--danger">
                        <strong>Cảnh báo dữ liệu bất thường:</strong> Pin sau sạc ({endForm.endBattery}%) thấp hơn pin trước sạc ({startBatteryVal}%). Vui lòng kiểm tra lại, hoặc tick xác nhận để lưu nguyên trạng và chuyển phiên sang <strong>Chờ xác minh</strong>.
                        <div style={{ marginTop: 8 }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                            <input
                              type="checkbox"
                              checked={endForm.confirmAbnormal}
                              onChange={(e) => setEndForm((p) => ({ ...p, confirmAbnormal: e.target.checked }))}
                            />
                            Xác nhận gửi dữ liệu bất thường để Staff/Admin xác minh
                          </label>
                          {endForm.confirmAbnormal && (
                            <input
                              type="text"
                              placeholder="Nhập lý do (VD: Lỗi hiển thị đồng hồ xe / trụ ngắt điện đột ngột)..."
                              style={{ marginTop: 8, width: '100%' }}
                              value={endForm.abnormalReason}
                              onChange={(e) => setEndForm((p) => ({ ...p, abnormalReason: e.target.value }))}
                              required
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="evr-charging-field--full">
                    <button type="submit" className="btn btn-success" disabled={busy || uploading}>
                      {busy ? 'Đang đối soát...' : '✓ Kết thúc phiên sạc & Đối soát cọc'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            <div className="evr-charging-split">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <section className="evr-charging-card">
                  <h2 style={{ marginTop: 0 }}>Thông tin trạm, trụ & hợp đồng thuê xe</h2>
                  <div className="evr-charging-kv">
                    <span>Trạm sạc</span>
                    <strong>{booking.station?.name || '—'} ({booking.station?.address || '—'})</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Trụ / cổng sạc</span>
                    <strong>
                      {booking.port
                        ? `${booking.port.portCode} • ${CHARGER_TYPE_LABELS[booking.port.chargerType] || booking.port.chargerType} (${booking.port.connectorType} • ${booking.port.maxPowerKw} kW)`
                        : '—'}
                    </strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Xe & Hợp đồng thuê</span>
                    <strong>
                      {booking.vehiclePlate} {booking.contract?.contractId ? `(HĐ #${booking.contract.contractId})` : ''}
                    </strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Khung giờ đăng ký</span>
                    <strong>{formatDateTime(booking.startTime)} → {formatDateTime(booking.endTime)} ({booking.bookedDurationMinutes ?? '—'}p)</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Check-in thực tế</span>
                    <strong>{booking.checkedInAt ? `${formatDateTime(booking.checkedInAt)} (Trễ ${booking.lateMinutes || 0}p)` : 'Chưa check-in'}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Phiên sạc thực tế</span>
                    <strong>
                      {booking.actualStartTime
                        ? `${formatDateTime(booking.actualStartTime)} → ${formatDateTime(booking.actualEndTime)}`
                        : 'Chưa bắt đầu'}
                    </strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Mức pin</span>
                    <strong>
                      Đăng ký: {booking.currentBatteryPercent ?? '—'}% → {booking.targetBatteryPercent ?? '—'}% | Thực tế: {booking.startBattery ?? '—'}% → {booking.endBattery ?? '—'}%
                    </strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Điện năng (Ước tính mô phỏng)</span>
                    <strong>
                      Dự kiến: {booking.estimatedEnergyKwh ?? '—'} kWh | Thực tế ước tính: {booking.energyConsumedKwh ?? '—'} kWh
                    </strong>
                  </div>
                  {booking.cancelReason && (
                    <div className="evr-charging-kv">
                      <span>Lý do hủy / xử lý</span>
                      <strong style={{ color: '#b91c1c' }}>{booking.cancelReason}</strong>
                    </div>
                  )}
                </section>

                <section className="evr-charging-card">
                  <h2 style={{ marginTop: 0 }}>Lịch sử giao dịch mô phỏng (Payment)</h2>
                  {payments.length === 0 ? (
                    <p style={{ margin: 0, color: 'var(--evr-muted)' }}>Chưa có giao dịch thanh toán mô phỏng nào.</p>
                  ) : (
                    <div className="evr-charging-table-wrap">
                      <table className="evr-charging-table">
                        <thead>
                          <tr>
                            <th>Mã GD (Demo)</th>
                            <th>Loại khoản</th>
                            <th>Số tiền</th>
                            <th>Trạng thái</th>
                            <th>Ghi chú</th>
                          </tr>
                        </thead>
                        <tbody>
                          {payments.map((p) => (
                            <tr key={p.paymentId}>
                              <td><code>{p.transactionRef || `#${p.paymentId}`}</code></td>
                              <td>{p.paymentType}</td>
                              <td><strong>{formatCurrency(p.amount)}</strong></td>
                              <td><span className={`evr-badge evr-badge--${(p.status || '').toLowerCase()}`}>{p.status}</span></td>
                              <td style={{ fontSize: '0.82rem', color: 'var(--evr-muted)' }}>{p.notes || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              <aside className="evr-charging-aside">
                <div className="evr-charging-card">
                  <h3 style={{ marginTop: 0 }}>Đối soát tài chính tách bạch</h3>
                  <div className="evr-charging-kv">
                    <span>1. Phí giữ trụ</span>
                    <strong>{formatCurrency(booking.slotFee ?? booking.estimatedPrice)}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>2. Phí điện dự kiến</span>
                    <strong>{formatCurrency(booking.estimatedEnergyFee)}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>3. Phí điện thực tế (ước tính)</span>
                    <strong>{formatCurrency(booking.actualEnergyFee)}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>4. Tiền cọc trụ (độc lập)</span>
                    <strong>{formatCurrency(booking.depositAmount)}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>5. Khấu trừ đến muộn ({booking.lateMinutes || 0}p)</span>
                    <strong style={{ color: Number(booking.lateArrivalDeduction) > 0 ? '#b91c1c' : undefined }}>
                      {formatCurrency(booking.lateArrivalDeduction)}
                    </strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>6. Phí quá giờ ({booking.overstayMinutes || 0}p)</span>
                    <strong style={{ color: Number(booking.idleFee) > 0 ? '#b91c1c' : undefined }}>
                      {formatCurrency(booking.idleFee)}
                    </strong>
                  </div>
                  <hr style={{ margin: '10px 0', borderColor: 'var(--evr-border)' }} />
                  <div className="evr-charging-kv">
                    <span>Đã thanh toán trước (Demo)</span>
                    <strong>{formatCurrency(booking.prepaidTotal)}</strong>
                  </div>
                  <div className="evr-charging-kv">
                    <span>Tiền hoàn lại</span>
                    <strong style={{ color: '#0f766e' }}>{formatCurrency(booking.refundAmount)}</strong>
                  </div>
                  {Number(booking.additionalDueAmount || 0) > 0 && (
                    <div className="evr-charging-kv">
                      <span>Cần thanh toán bổ sung</span>
                      <strong style={{ color: '#b91c1c' }}>{formatCurrency(booking.additionalDueAmount)}</strong>
                    </div>
                  )}
                </div>

                {detail?.cancellationPolicy && (
                  <div className="evr-charging-card">
                    <h3 style={{ marginTop: 0 }}>Chính sách hủy & hoàn cọc</h3>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--evr-muted)', lineHeight: 1.5 }}>
                      {detail.cancellationPolicy}
                    </p>
                  </div>
                )}

                <div className="evr-charging-card">
                  <h3 style={{ marginTop: 0 }}>Hành động</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(booking.bookingStatus === 'PENDING_PAYMENT' || booking.bookingStatus === 'CONFIRMED' || booking.bookingStatus === 'CHECKED_IN') && (
                      <>
                        {!showCancelBox ? (
                          <button type="button" className="btn btn-outline-danger w-100" onClick={() => setShowCancelBox(true)}>
                            Yêu cầu hủy đăng ký
                          </button>
                        ) : (
                          <form onSubmit={handleCancel} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <textarea
                              rows="2"
                              placeholder="Nhập lý do hủy đăng ký (bắt buộc)..."
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              required
                              style={{ padding: 8, borderRadius: 8, border: '1px solid var(--evr-input-border)' }}
                            />
                            <div className="evr-charging-actions">
                              <button type="submit" className="btn btn-danger btn-sm" disabled={busy}>
                                Xác nhận hủy
                              </button>
                              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowCancelBox(false)}>
                                Đóng
                              </button>
                            </div>
                          </form>
                        )}
                      </>
                    )}
                    <RefundRequestBox
                      userId={user?.userId}
                      targetType="BOOKING"
                      targetId={booking.bookingId}
                      onSubmitted={loadDetail}
                    />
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
