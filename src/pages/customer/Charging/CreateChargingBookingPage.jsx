import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import { stationService } from '@services/station.service';
import { bookingService } from '@services/booking.service';
import { contractService } from '@services/contract.service';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';
import DateTimeInput from '@components/common/DateTimeInput/DateTimeInput';
import { CHARGER_TYPE_LABELS } from '@utils/constants';

import './ChargingPages.css';

const formatLocalDateTimeInput = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const formatDisplayDateTime = (raw) => {
  if (!raw) return '—';
  const d = new Date(raw);
  return Number.isNaN(d.valueOf())
    ? raw
    : d.toLocaleString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const CreateChargingBookingPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const defaultStart = useMemo(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    d.setMinutes(0, 0, 0);
    return formatLocalDateTimeInput(d);
  }, []);

  const defaultEnd = useMemo(() => {
    const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
    d.setMinutes(0, 0, 0);
    return formatLocalDateTimeInput(d);
  }, []);

  const [formData, setFormData] = useState({
    stationId: searchParams.get('stationId') || '',
    portId: searchParams.get('portId') || '',
    vehicleId: '',
    vehiclePlate: '',
    startTime: defaultStart,
    endTime: defaultEnd,
    notes: '',
  });

  const [stations, setStations] = useState([]);
  const [rentedVehicles, setRentedVehicles] = useState([]);
  const [ports, setPorts] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [loadingStations, setLoadingStations] = useState(true);
  const [loadingPorts, setLoadingPorts] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    stationService
      .getStations()
      .then((data) => setStations(Array.isArray(data) ? data : []))
      .catch(() => setError('Không thể tải danh sách trạm sạc.'))
      .finally(() => setLoadingStations(false));

    if (user?.userId) {
      contractService
        .getUserContracts(user.userId)
        .then((contracts) => {
          const list = Array.isArray(contracts) ? contracts : [];
          const activeVehicles = list
            .filter((c) => (c.status === 'ACTIVE' || c.status === 'PENDING') && c.vehicle?.vehicleId)
            .map((c) => c.vehicle);
          const unique = Array.from(new Map(activeVehicles.map((v) => [v.vehicleId, v])).values());
          setRentedVehicles(unique);
        })
        .catch(() => setRentedVehicles([]));
    }
  }, [user]);

  useEffect(() => {
    if (!formData.stationId) {
      setPorts([]);
      return;
    }
    setLoadingPorts(true);
    bookingService
      .getStationPorts(Number(formData.stationId))
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setPorts(list);
        setFormData((prev) => {
          if (prev.portId && list.some((p) => String(p.portId) === String(prev.portId))) {
            return prev;
          }
          const firstAvail = list.find((p) => p.status === 'AVAILABLE');
          return { ...prev, portId: firstAvail ? String(firstAvail.portId) : '' };
        });
      })
      .catch(() => {
        setPorts([]);
        setError('Không thể tải danh sách trụ sạc tại trạm này.');
      })
      .finally(() => setLoadingPorts(false));
  }, [formData.stationId]);

  useEffect(() => {
    if (!formData.portId) {
      setBookedSlots([]);
      return;
    }
    bookingService
      .getPortBookedSlots(Number(formData.portId))
      .then((slots) => setBookedSlots(Array.isArray(slots) ? slots : []))
      .catch(() => setBookedSlots([]));
  }, [formData.portId]);

  const selectedPort = useMemo(
    () => ports.find((p) => String(p.portId) === String(formData.portId)) || null,
    [ports, formData.portId]
  );

  const durationMinutes = useMemo(() => {
    if (!formData.startTime || !formData.endTime) return 0;
    const diff = new Date(formData.endTime).getTime() - new Date(formData.startTime).getTime();
    return diff > 0 ? Math.round(diff / 60000) : 0;
  }, [formData.startTime, formData.endTime]);

  const estimatedSlotFee = useMemo(() => {
    if (!selectedPort || durationMinutes <= 0) return 0;
    const hours = durationMinutes / 60;
    return Math.round(Number(selectedPort.hourlyRate || 0) * hours);
  }, [selectedPort, durationMinutes]);

  const conflictSlot = useMemo(() => {
    if (!formData.startTime || !formData.endTime || !bookedSlots.length) return null;
    const s = new Date(formData.startTime).getTime();
    const e = new Date(formData.endTime).getTime();
    const bufferMs = 15 * 60 * 1000;
    return (
      bookedSlots.find((slot) => {
        const ss = new Date(slot.startTime).getTime();
        const se = new Date(slot.endTime).getTime();
        return s - bufferMs < se && e + bufferMs > ss;
      }) || null
    );
  }, [formData.startTime, formData.endTime, bookedSlots]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'vehicleId') {
      const matched = rentedVehicles.find((v) => String(v.vehicleId) === String(value));
      setFormData((prev) => ({
        ...prev,
        vehicleId: value,
        vehiclePlate: matched?.plateNumber ? matched.plateNumber : prev.vehiclePlate,
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
        ...(name === 'stationId' ? { portId: '' } : {}),
      }));
    }
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (durationMinutes < 30 || durationMinutes > 480) {
      setError('Thời lượng đặt lịch sạc phải từ 30 phút đến tối đa 8 giờ.');
      return;
    }
    if (!formData.vehiclePlate.trim()) {
      setError('Vui lòng nhập biển số xe cần sạc.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await bookingService.createChargingBooking(
        {
          stationId: Number(formData.stationId),
          portId: Number(formData.portId),
          vehicleId: formData.vehicleId ? Number(formData.vehicleId) : null,
          vehiclePlate: formData.vehiclePlate.trim().toUpperCase(),
          startTime: formData.startTime,
          endTime: formData.endTime,
          notes: formData.notes.trim() || null,
        },
        user.userId
      );
      setSuccess(`Đặt lịch sạc #${created?.bookingId || ''} thành công! Trụ sạc đã được giữ chỗ cho bạn.`);
      setTimeout(() => {
        navigate(created?.bookingId ? `/bookings/${created.bookingId}` : '/bookings/history');
      }, 1200);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể đặt lịch sạc. Vui lòng kiểm tra lại khung giờ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CustomerLayout>
      <div className="evr-charging-page">
        <section className="evr-charging-hero">
          <div>
            <span className="evr-charging-hero__eyebrow">Charging Station Booking</span>
            <h1>Đặt lịch trạm sạc điện</h1>
            <p>
              Chọn trạm sạc, trụ sạc phù hợp (AC / DC Fast / Ultra Fast) và khung giờ sạc từ 30 phút đến 8 giờ.
              Cần thuê xe? Tạo trực tiếp tại mục <Link to="/contracts/create">Hợp đồng thuê xe</Link>.
            </p>
          </div>
          <Link to="/bookings/history" className="btn btn-outline-primary">
            Lịch sử đặt sạc
          </Link>
        </section>

        <ErrorMessage message={error} onDismiss={() => setError(null)} />
        <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

        {loadingStations ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <LoadingSpinner />
          </div>
        ) : (
          <div className="evr-charging-split">
            <form className="evr-charging-card" onSubmit={handleSubmit}>
              <h2 style={{ marginTop: 0, marginBottom: 16 }}>Thông tin phiên sạc</h2>
              <div className="evr-charging-form-grid">
                <div className="evr-charging-field evr-charging-field--full">
                  <label htmlFor="stationId">Trạm sạc *</label>
                  <select id="stationId" name="stationId" value={formData.stationId} onChange={handleChange} required>
                    <option value="">-- Chọn trạm sạc --</option>
                    {stations.map((st) => (
                      <option key={st.stationId} value={st.stationId}>
                        {st.name} — {st.address} ({st.operatingHours || '24/7'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="evr-charging-field evr-charging-field--full">
                  <label htmlFor="portId">Trụ sạc *</label>
                  <select
                    id="portId"
                    name="portId"
                    value={formData.portId}
                    onChange={handleChange}
                    required
                    disabled={!formData.stationId || loadingPorts}
                  >
                    <option value="">
                      {!formData.stationId
                        ? 'Chọn trạm trước'
                        : loadingPorts
                        ? 'Đang tải trụ sạc...'
                        : '-- Chọn trụ sạc --'}
                    </option>
                    {ports
                      .filter((p) => p.status !== 'MAINTENANCE' && p.status !== 'OFFLINE')
                      .map((port) => (
                        <option key={port.portId} value={port.portId}>
                          {port.portCode} • {CHARGER_TYPE_LABELS[port.chargerType] || port.chargerType} ({port.connectorType}, {port.maxPowerKw} kW) — {Number(port.pricePerKwh).toLocaleString('vi-VN')} ₫/kWh
                        </option>
                      ))}
                  </select>
                </div>

                {rentedVehicles.length > 0 && (
                  <div className="evr-charging-field evr-charging-field--full">
                    <label htmlFor="vehicleId">Chọn xe EVR đang thuê (tùy chọn)</label>
                    <select id="vehicleId" name="vehicleId" value={formData.vehicleId} onChange={handleChange}>
                      <option value="">-- Xe điện cá nhân (nhập biển số bên dưới) --</option>
                      {rentedVehicles.map((v) => (
                        <option key={v.vehicleId} value={v.vehicleId}>
                          {v.model?.modelName || 'EVR'} — {v.plateNumber} (Pin: {v.batteryLevel ?? 0}%)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="evr-charging-field">
                  <label htmlFor="vehiclePlate">Biển số xe sạc *</label>
                  <input
                    id="vehiclePlate"
                    name="vehiclePlate"
                    type="text"
                    placeholder="VD: 43A-567.89"
                    value={formData.vehiclePlate}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="evr-charging-field">
                  <label htmlFor="notes">Ghi chú</label>
                  <input
                    id="notes"
                    name="notes"
                    type="text"
                    placeholder="VD: Cần sạc nhanh lên 85%"
                    value={formData.notes}
                    onChange={handleChange}
                  />
                </div>

                <div className="evr-charging-field">
                  <label htmlFor="startTime">Bắt đầu sạc *</label>
                  <DateTimeInput
                    id="startTime"
                    name="startTime"
                    type="datetime-local"
                    value={formData.startTime}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="evr-charging-field">
                  <label htmlFor="endTime">Kết thúc dự kiến *</label>
                  <DateTimeInput
                    id="endTime"
                    name="endTime"
                    type="datetime-local"
                    value={formData.endTime}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              {conflictSlot && (
                <div className="alert alert-danger" style={{ marginTop: 16 }}>
                  <strong>Trùng lịch trụ sạc (cần 15 phút đệm):</strong>{' '}
                  {formatDisplayDateTime(conflictSlot.startTime)} – {formatDisplayDateTime(conflictSlot.endTime)}.
                </div>
              )}

              <div className="evr-charging-actions" style={{ marginTop: 20 }}>
                <button type="submit" className="btn btn-primary" disabled={submitting || Boolean(conflictSlot)}>
                  {submitting ? 'Đang đặt lịch...' : 'Xác nhận đặt lịch sạc'}
                </button>
                <button type="button" className="btn btn-outline-secondary" onClick={() => navigate(-1)}>
                  Quay lại
                </button>
              </div>
            </form>

            <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="evr-charging-card">
                <h3 style={{ marginTop: 0 }}>Ước tính chi phí</h3>
                <div className="evr-charging-kv">
                  <span>Thời lượng</span>
                  <strong>{durationMinutes > 0 ? `${durationMinutes} phút` : '—'}</strong>
                </div>
                <div className="evr-charging-kv">
                  <span>Phí giữ chỗ dự kiến</span>
                  <strong>{estimatedSlotFee.toLocaleString('vi-VN')} ₫</strong>
                </div>
                <div className="evr-charging-kv">
                  <span>Đơn giá điện năng</span>
                  <strong>
                    {selectedPort ? `${Number(selectedPort.pricePerKwh).toLocaleString('vi-VN')} ₫/kWh` : '—'}
                  </strong>
                </div>
                <p style={{ marginTop: 12, marginBottom: 0, fontSize: '0.84rem', color: 'var(--evr-muted)' }}>
                  Tổng thanh toán thực tế = Phí giữ chỗ + Điện năng tiêu thụ thực tế (kWh) + Phí quá giờ (nếu lưu bãi quá 15 phút).
                </p>
              </div>

              <div className="evr-charging-card">
                <h3 style={{ marginTop: 0 }}>Khung giờ đã đặt của trụ</h3>
                {!formData.portId ? (
                  <p style={{ margin: 0, color: 'var(--evr-muted)', fontSize: '0.9rem' }}>Chọn trụ sạc để xem lịch trống.</p>
                ) : bookedSlots.length === 0 ? (
                  <p style={{ margin: 0, color: 'var(--evr-muted)', fontSize: '0.9rem' }}>Chưa có lịch đặt nào sắp tới.</p>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.88rem' }}>
                    {bookedSlots.map((slot) => (
                      <li key={slot.bookingId}>
                        {formatDisplayDateTime(slot.startTime)} – {formatDisplayDateTime(slot.endTime)} ({slot.status})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </CustomerLayout>
  );
};

export default CreateChargingBookingPage;
