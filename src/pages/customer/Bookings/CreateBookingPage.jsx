import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import { contractService } from '@services/contract.service';
import { vehicleService } from '@services/vehicle.service';
import { stationService } from '@services/station.service';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import FormSelect from '@components/forms/FormSelect/FormSelect';
import FormInput from '@components/forms/FormInput/FormInput';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';

import './CreateBookingPage.css';

const DEFAULT_PRICE_PER_DAY = 250000;
const TURNOVER_BUFFER_MS = 30 * 60 * 1000;

const formatLocalDateTimeInput = (dateInput) => {
  if (!dateInput) return '';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.valueOf())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

const formatDisplayDateTime = (dateString) => {
  if (!dateString) return '—';
  const d = new Date(dateString);
  if (Number.isNaN(d.valueOf())) return dateString;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const normalizeModelImage = (rawPath) => {
  if (!rawPath) {
    return null;
  }

  let normalized = rawPath.trim();
  if (!normalized) {
    return null;
  }

  if (/^data:image\//.test(normalized)) {
    return normalized;
  }

  normalized = normalized.replace(/\\/g, '/');

  if (normalized.startsWith('/public/')) {
    normalized = normalized.replace('/public', '');
  } else if (normalized.startsWith('public/')) {
    normalized = normalized.replace('public', '');
  }

  if (!normalized.startsWith('/')) {
    normalized = `/${normalized}`;
  }

  if (!/\.[a-z]{2,4}$/i.test(normalized)) {
    normalized = `${normalized}.jpg`;
  }

  return normalized;
};

const fallbackModelImage = (vehicle) => {
  const modelCode =
    vehicle?.model?.modelName ||
    vehicle?.model?.vehicleType ||
    vehicle?.model?.brand ||
    '';

  const normalized = modelCode.toLowerCase().replace(/\s+/g, '');

  if (normalized.includes('urban') || normalized.includes('compact')) {
    return '/images/vehicles/urban-compact.svg';
  }
  if (normalized.includes('executive') || normalized.includes('sedan')) {
    return '/images/vehicles/executive-sedan.svg';
  }
  if (normalized.includes('adventure') || normalized.includes('suv')) {
    return '/images/vehicles/adventure-suv.svg';
  }

  return '/images/models/default-vehicle.svg';
};

const getModelImage = (vehicle) =>
  normalizeModelImage(vehicle?.model?.imageUrl) || fallbackModelImage(vehicle);

const CONTRACT_STEPS = [
  { title: 'Chọn trạm', description: 'Điểm nhận/trả xe thuận tiện nhất cho bạn.' },
  { title: 'Chọn xe', description: 'Lựa chọn mẫu xe phù hợp nhu cầu di chuyển.' },
  { title: 'Thiết lập thời gian', description: 'Chọn khung giờ nhận – trả khoa học.' },
  { title: 'Tạo hợp đồng', description: 'Kiểm tra thông tin và khởi tạo hợp đồng thuê xe.' },
];

const CreateBookingPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const vehicleIdParam = searchParams.get('vehicleId');
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    stationId: '',
    vehicleId: vehicleIdParam || '',
    startTime: '',
    endTime: '',
  });
  const [vehicles, setVehicles] = useState([]);
  const [stations, setStations] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [vehicleResetWarning, setVehicleResetWarning] = useState('');
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const hasValidTimeRange = useMemo(() => {
    if (!formData.startTime || !formData.endTime) return false;
    const start = new Date(formData.startTime);
    const end = new Date(formData.endTime);
    return !Number.isNaN(start.valueOf()) && !Number.isNaN(end.valueOf()) && end > start;
  }, [formData.startTime, formData.endTime]);

  useEffect(() => {
    const fetchStations = async () => {
      try {
        const stationsData = await stationService.getStations();
        setStations(Array.isArray(stationsData) ? stationsData : []);
      } catch {
        setError('Không thể tải danh sách trạm.');
      } finally {
        setInitialLoading(false);
      }
    };

    fetchStations();
  }, []);

  useEffect(() => {
    const fetchVehicles = async () => {
      if (!formData.stationId) {
        setVehicles([]);
        setFormData((prev) => ({ ...prev, vehicleId: '' }));
        return;
      }

      setLoadingVehicles(true);
      try {
        const vehiclesData = await vehicleService.getAvailableVehicles(
          Number(formData.stationId),
          hasValidTimeRange ? formData.startTime : null,
          hasValidTimeRange ? formData.endTime : null
        );
        const vehiclesList = Array.isArray(vehiclesData) ? vehiclesData : [];
        setVehicles(vehiclesList);

        // Reset vehicle selection if current vehicle is not in the new list
        let wasResetByConflict = false;
        setFormData((prev) => {
          if (prev.vehicleId) {
            const vehicleExists = vehiclesList.some(
              (v) => v.vehicleId === Number(prev.vehicleId)
            );
            if (!vehicleExists) {
              wasResetByConflict = true;
              return { ...prev, vehicleId: '' };
            }
          }
          return prev;
        });

        if (wasResetByConflict && hasValidTimeRange) {
          setVehicleResetWarning(
            'Xe bạn vừa chọn đã có lịch đặt trùng (hoặc chưa đủ 30 phút đệm bàn giao/sạc pin) trong khung giờ này. Vui lòng chọn xe khác hoặc đổi thời gian.'
          );
        } else {
          setVehicleResetWarning('');
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải danh sách xe có sẵn.');
        setVehicles([]);
        setFormData((prev) => ({ ...prev, vehicleId: '' }));
      } finally {
        setLoadingVehicles(false);
      }
    };

    fetchVehicles();
  }, [formData.stationId, formData.startTime, formData.endTime, hasValidTimeRange]);

  useEffect(() => {
    if (!formData.vehicleId) {
      setBookedSlots([]);
      return;
    }
    let mounted = true;
    contractService
      .getVehicleBookedSlots(Number(formData.vehicleId))
      .then((slots) => {
        if (mounted) {
          setBookedSlots(Array.isArray(slots) ? slots : []);
        }
      })
      .catch(() => {
        if (mounted) setBookedSlots([]);
      });
    return () => {
      mounted = false;
    };
  }, [formData.vehicleId]);

  const selectedVehicle = useMemo(
    () => vehicles.find((vehicle) => vehicle.vehicleId === Number(formData.vehicleId)),
    [vehicles, formData.vehicleId]
  );

  const dailyRate = useMemo(
    () => Number(selectedVehicle?.model?.basePrice) || DEFAULT_PRICE_PER_DAY,
    [selectedVehicle]
  );

  const conflictingSlot = useMemo(() => {
    if (!formData.startTime || !formData.endTime || bookedSlots.length === 0) return null;
    const newStart = new Date(formData.startTime).getTime();
    const newEnd = new Date(formData.endTime).getTime();
    if (Number.isNaN(newStart) || Number.isNaN(newEnd) || newEnd <= newStart) return null;

    return (
      bookedSlots.find((slot) => {
        const slotStart = new Date(slot.startTime).getTime();
        const slotEnd = new Date(slot.endTime).getTime();
        return newStart - TURNOVER_BUFFER_MS < slotEnd && newEnd + TURNOVER_BUFFER_MS > slotStart;
      }) || null
    );
  }, [formData.startTime, formData.endTime, bookedSlots]);

  const rentalSummary = useMemo(() => {
    if (!formData.startTime || !formData.endTime) {
      return { duration: 0, exactDays: 0, remainingHours: 0, total: 0 };
    }
    const start = new Date(formData.startTime);
    const end = new Date(formData.endTime);
    if (Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf()) || end <= start) {
      return { duration: 0, exactDays: 0, remainingHours: 0, total: 0 };
    }
    const milliseconds = end.getTime() - start.getTime();
    const totalMinutes = milliseconds / (1000 * 60);
    const duration = Math.max(1, Math.ceil(totalMinutes / 1440));
    const exactDays = Math.floor(milliseconds / (1000 * 60 * 60 * 24));
    const remainingHours = Math.floor((milliseconds % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const total = duration * dailyRate;
    return { duration, exactDays, remainingHours, total };
  }, [formData.startTime, formData.endTime, dailyRate]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    // If station changes, reset vehicle selection
    if (name === 'stationId') {
      setFormData((prev) => ({
        ...prev,
        stationId: value,
        vehicleId: '' // Reset vehicle when station changes
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }

    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const contractPayload = {
        vehicle: { vehicleId: Number(formData.vehicleId) },
        station: { stationId: Number(formData.stationId) },
        startTime: formData.startTime,
        endTime: formData.endTime,
        totalPrice: rentalSummary.total,
        status: 'PENDING',
      };

      const created = await contractService.createContract(contractPayload, user.userId);
      setSuccess(
        `Tạo hợp đồng thuê xe #${created?.contractId || ''} thành công! Hợp đồng đã được chuyển thẳng tới nhân viên trạm để xác nhận & bàn giao xe.`
      );
      setTimeout(() => {
        navigate('/contracts/history');
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tạo hợp đồng thuê xe. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <CustomerLayout>
      <div className="booking-create">
        {initialLoading ? (
          <div className="booking-create__loading">
            <LoadingSpinner />
          </div>
        ) : (
          <>
            <section className="booking-create__main">
              <form className="booking-create__form" onSubmit={handleSubmit}>
                <div className="booking-create__form-header">
                  <span>Hợp đồng thuê xe trực tiếp</span>
                  <div>
                    <h2>Khởi tạo hợp đồng thuê xe</h2>
                    <p>Chọn trạm, xe và thời gian để tạo thẳng hợp đồng thuê xe (không cần bước booking trung gian).</p>
                  </div>
                </div>
                <ErrorMessage message={error} onDismiss={() => setError(null)} />
                <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

                <div className="booking-create__grid">
                  <FormSelect
                    label="Chọn trạm"
                    name="stationId"
                    value={formData.stationId}
                    onChange={handleChange}
                    options={stations.map((station) => ({
                      value: station.stationId,
                      label: `${station.name} – ${station.address}`,
                    }))}
                    placeholder="Chọn điểm nhận/trả phù hợp"
                    required
                    rules={{ required: true }}
                    helperText="Chọn trạm để xem danh sách xe có sẵn tại trạm đó."
                  />

                  <div className="booking-create__vehicle-select">
                    <FormSelect
                      label="Chọn xe"
                      name="vehicleId"
                      value={formData.vehicleId}
                      onChange={handleChange}
                      options={vehicles.map((vehicle) => ({
                        value: vehicle.vehicleId,
                        label: `${vehicle.model?.modelName || vehicle.model?.name || 'Mẫu xe'} – ${vehicle.plateNumber
                          } (Pin: ${vehicle.batteryLevel || 0}%)`,
                      }))}
                      placeholder={formData.stationId ? "Chọn mẫu xe bạn yêu thích" : "Vui lòng chọn trạm trước"}
                      required
                      disabled={!formData.stationId || loadingVehicles}
                      rules={{ required: true }}
                      helperText={
                        !formData.stationId
                          ? "Vui lòng chọn trạm trước để xem danh sách xe có sẵn."
                          : loadingVehicles
                            ? "Đang tải danh sách xe..."
                            : vehicles.length === 0
                              ? "Không có xe nào có sẵn tại trạm này."
                              : `Có ${vehicles.length} xe có sẵn tại trạm này.`
                      }
                    />
                    {loadingVehicles && (
                      <div className="booking-create__vehicle-loading">
                        <LoadingSpinner size="sm" />
                        <span>Đang tải danh sách xe...</span>
                      </div>
                    )}
                  </div>

                  <FormInput
                    label="Thời gian nhận xe"
                    name="startTime"
                    type="datetime-local"
                    value={formData.startTime}
                    onChange={handleChange}
                    required
                    rules={{
                      required: true,
                      date: {
                        min: formatLocalDateTimeInput(new Date(Date.now() + 60 * 60 * 1000)),
                      },
                    }}
                    helperText="Chọn thời điểm nhận xe sớm hơn ít nhất 1 giờ so với hiện tại."
                  />

                  <FormInput
                    label="Thời gian trả xe"
                    name="endTime"
                    type="datetime-local"
                    value={formData.endTime}
                    onChange={handleChange}
                    required
                    rules={{
                      required: true,
                      custom: (value) => {
                        if (formData.startTime && value) {
                          const start = new Date(formData.startTime);
                          const end = new Date(value);
                          if (end <= start) {
                            return 'Thời gian trả xe phải sau thời gian nhận.';
                          }
                        }
                        return true;
                      },
                    }}
                    helperText={
                      hasValidTimeRange
                        ? 'Danh sách xe đã được tự động lọc khả dụng theo khung giờ này.'
                        : 'Thời gian trả xe càng sớm, chi phí càng thấp. Bạn luôn có thể điều chỉnh sau.'
                    }
                  />
                </div>

                {vehicleResetWarning && (
                  <div className="alert alert-warning my-2" role="alert">
                    {vehicleResetWarning}
                  </div>
                )}

                {conflictingSlot && (
                  <div className="alert alert-danger my-2" role="alert">
                    <strong>Khung giờ bị trùng lịch (kèm 30 phút đệm bàn giao/sạc):</strong>{' '}
                    {formatDisplayDateTime(conflictingSlot.startTime)} – {formatDisplayDateTime(conflictingSlot.endTime)}.
                    Vui lòng chọn thời gian khác hoặc đổi xe.
                  </div>
                )}

                <div className="booking-create__actions">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={loading || Boolean(conflictingSlot)}
                  >
                    {loading ? <LoadingSpinner size="sm" /> : 'Tạo hợp đồng thuê xe'}
                  </button>
                  <button type="button" className="btn btn-link" onClick={() => navigate(-1)}>
                    Trở lại
                  </button>
                </div>
              </form>

              <aside className="booking-create__summary">
                <div className="booking-create__summary-card">
                  <h3>Tổng chi phí</h3>
                  <div className="booking-create__summary-price">
                    <strong>{rentalSummary.total.toLocaleString('vi-VN')} ₫</strong>
                    {rentalSummary.duration > 0 && (
                      <span>
                        {rentalSummary.duration} ngày ({rentalSummary.exactDays} ngày {rentalSummary.remainingHours} giờ) × {dailyRate.toLocaleString('vi-VN')} ₫
                      </span>
                    )}
                  </div>
                  {rentalSummary.duration === 0 && (
                    <p className="booking-create__summary-hint">Chọn thời gian để xem giá dự kiến</p>
                  )}
                </div>
              </aside>
            </section>

            <section className="booking-create__body">
              <aside className="booking-create__aside">
                <div className="booking-create__aside-card booking-create__aside-card--vehicle">
                  <h3>Xe đã chọn</h3>
                  {selectedVehicle ? (
                    <>
                      <div className="booking-create__vehicle-preview">
                        <div className="booking-create__vehicle-image">
                          <img
                            src={getModelImage(selectedVehicle)}
                            alt={selectedVehicle.model?.modelName || selectedVehicle.model?.name || 'EVR Vehicle'}
                          />
                        </div>
                        <div className="booking-create__vehicle-header">
                          <div>
                            <h4>{selectedVehicle.model?.modelName || selectedVehicle.model?.name || 'Mẫu xe EV'}</h4>
                            <p className="booking-create__vehicle-plate">Biển số: {selectedVehicle.plateNumber}</p>
                          </div>
                          {selectedVehicle.model?.brand && (
                            <span className="booking-create__vehicle-brand">{selectedVehicle.model.brand}</span>
                          )}
                        </div>
                      </div>
                      <div className="booking-create__vehicle-specs">
                        <div className="booking-create__spec-item">
                          <span className="booking-create__spec-label">Mức pin</span>
                          <strong className="booking-create__spec-value">{selectedVehicle.batteryLevel ?? 0}%</strong>
                        </div>
                        <div className="booking-create__spec-item">
                          <span className="booking-create__spec-label">Trạng thái</span>
                          <strong className="booking-create__spec-value">{selectedVehicle.status || '—'}</strong>
                        </div>
                        <div className="booking-create__spec-item">
                          <span className="booking-create__spec-label">Số km</span>
                          <strong className="booking-create__spec-value">
                            {selectedVehicle.mileage ? `${selectedVehicle.mileage.toLocaleString('vi-VN')} km` : '—'}
                          </strong>
                        </div>
                        {selectedVehicle.model?.vehicleType && (
                          <div className="booking-create__spec-item">
                            <span className="booking-create__spec-label">Loại xe</span>
                            <strong className="booking-create__spec-value">{selectedVehicle.model.vehicleType}</strong>
                          </div>
                        )}
                      </div>
                      <small>Giá thuê mẫu xe: {dailyRate.toLocaleString('vi-VN')} ₫/ngày.</small>
                      <div className="booking-create__booked-slots" style={{ marginTop: '12px' }}>
                        <strong>Lịch hợp đồng hiện có của xe này:</strong>
                        {bookedSlots.length === 0 ? (
                          <p style={{ margin: '4px 0 0', fontSize: '0.875rem', opacity: 0.8 }}>
                            Chưa có hợp đồng trùng lịch trong thời gian tới.
                          </p>
                        ) : (
                          <ul style={{ margin: '6px 0 0', paddingLeft: '18px', fontSize: '0.875rem' }}>
                            {bookedSlots.map((slot) => (
                              <li key={slot.contractId}>
                                {formatDisplayDateTime(slot.startTime)} – {formatDisplayDateTime(slot.endTime)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="booking-create__vehicle-empty">
                      <div className="booking-create__vehicle-empty-icon">🚗</div>
                      <p>Chọn một chiếc xe để xem thông tin chi tiết</p>
                    </div>
                  )}
                </div>

                <div className="booking-create__aside-card booking-create__aside-card--tips">
                  <h3>Mẹo đặt xe nhanh</h3>
                  <ul>
                    <li>Đặt xe sớm giúp đảm bảo nguồn xe và được ưu đãi tốt nhất.</li>
                    <li>Kiểm tra lại thời gian trả xe để tránh phát sinh phụ phí.</li>
                    <li>Liên hệ tổng đài EVR khi cần hỗ trợ thay đổi lịch trình.</li>
                  </ul>
                </div>
              </aside>
            </section>
          </>
        )}
      </div>
    </CustomerLayout>
  );
};

export default CreateBookingPage;

