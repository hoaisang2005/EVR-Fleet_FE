import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { contractService } from '@services/contract.service';
import { useAuth } from '@contexts/AuthContext';
import CustomerLayout from '@components/layout/CustomerLayout/CustomerLayout';
import FormInput from '@components/forms/FormInput/FormInput';
import LoadingSpinner from '@components/common/LoadingSpinner';
import ErrorMessage from '@components/common/ErrorMessage';
import SuccessMessage from '@components/common/SuccessMessage';

import './ModifyBookingPage.css';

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

const formatDate = (dateString) => {
  if (!dateString) return '—';
  const date = new Date(dateString);
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const ModifyBookingPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [contract, setContract] = useState(null);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [formData, setFormData] = useState({
    startTime: '',
    endTime: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const fetchContract = async () => {
      try {
        const data = await contractService.getContract(id);
        setContract(data);
        if (data) {
          setFormData({
            startTime: formatLocalDateTimeInput(data.startTime),
            endTime: formatLocalDateTimeInput(data.endTime),
          });
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Không thể tải thông tin hợp đồng.');
      } finally {
        setLoading(false);
      }
    };

    fetchContract();
  }, [id]);

  const dailyRate = useMemo(
    () => Number(contract?.vehicle?.model?.basePrice) || DEFAULT_PRICE_PER_DAY,
    [contract]
  );

  useEffect(() => {
    if (!contract?.vehicle?.vehicleId) return;
    let mounted = true;
    contractService
      .getVehicleBookedSlots(contract.vehicle.vehicleId)
      .then((allSlots) => {
        if (mounted && Array.isArray(allSlots)) {
          setBookedSlots(allSlots.filter((s) => s.contractId !== contract.contractId));
        }
      })
      .catch(() => {
        if (mounted) setBookedSlots([]);
      });
    return () => {
      mounted = false;
    };
  }, [contract?.vehicle?.vehicleId, contract?.contractId]);

  const conflictingSlot = useMemo(() => {
    const effectiveStart = formData.startTime || contract?.startTime;
    if (!effectiveStart || !formData.endTime || bookedSlots.length === 0) return null;
    const newStart = new Date(effectiveStart).getTime();
    const newEnd = new Date(formData.endTime).getTime();
    if (Number.isNaN(newStart) || Number.isNaN(newEnd) || newEnd <= newStart) return null;

    return (
      bookedSlots.find((slot) => {
        const slotStart = new Date(slot.startTime).getTime();
        const slotEnd = new Date(slot.endTime).getTime();
        return newStart - TURNOVER_BUFFER_MS < slotEnd && newEnd + TURNOVER_BUFFER_MS > slotStart;
      }) || null
    );
  }, [formData.startTime, contract?.startTime, formData.endTime, bookedSlots]);

  const rentalSummary = useMemo(() => {
    const effectiveStart = formData.startTime || contract?.startTime;
    if (!effectiveStart || !formData.endTime) {
      return { duration: 0, total: 0 };
    }
    const start = new Date(effectiveStart);
    const end = new Date(formData.endTime);
    if (Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf()) || end <= start) {
      return { duration: 0, total: 0 };
    }
    const milliseconds = end.getTime() - start.getTime();
    const duration = Math.max(1, Math.ceil(milliseconds / (1000 * 60 * 60 * 24)));
    const total = duration * dailyRate;
    return { duration, total };
  }, [formData.startTime, contract?.startTime, formData.endTime, dailyRate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!formData.startTime || !formData.endTime || new Date(formData.endTime) <= new Date(formData.startTime)) {
      setError('Thời gian trả xe phải sau thời gian nhận xe.');
      return;
    }

    setSaving(true);

    try {
      const updates = {
        startTime: formData.startTime,
        endTime: formData.endTime,
        totalPrice: rentalSummary.total,
      };
      await contractService.modifyContract(id, updates, user.userId);
      setSuccess('Cập nhật hợp đồng thuê xe thành công!');
      setTimeout(() => {
        navigate(`/contracts/${id}`);
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể cập nhật hợp đồng.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <CustomerLayout>
        <div className="modify-booking">
          <div className="modify-booking__loading">
            <LoadingSpinner />
          </div>
        </div>
      </CustomerLayout>
    );
  }

  if (!contract) {
    return (
      <CustomerLayout>
        <div className="modify-booking">
          <div className="modify-booking__empty">
            <h2>Không tìm thấy hợp đồng</h2>
            <p>Hợp đồng thuê xe bạn đang tìm kiếm không tồn tại hoặc đã bị xóa.</p>
            <button onClick={() => navigate('/contracts/history')} className="btn btn-primary">
              Quay lại danh sách
            </button>
          </div>
        </div>
      </CustomerLayout>
    );
  }

  const vehicleImage = getModelImage(contract.vehicle);

  return (
    <CustomerLayout>
      <div className="modify-booking">
        <div className="modify-booking__header">
          <div>
            <span className="modify-booking__eyebrow">Chỉnh sửa hợp đồng</span>
            <h1>Hợp đồng #{contract.contractId}</h1>
            <p>Điều chỉnh thời gian thuê xe và cập nhật chi phí hợp đồng</p>
          </div>
        </div>

        <div className="modify-booking__content">
          <div className="modify-booking__main">
            <ErrorMessage message={error} onDismiss={() => setError(null)} />
            <SuccessMessage message={success} onDismiss={() => setSuccess(null)} />

            <section className="modify-booking__vehicle">
              <h2>Thông tin xe</h2>
              <div className="modify-booking__vehicle-card">
                <div className="modify-booking__vehicle-image">
                  <img src={vehicleImage} alt={contract.vehicle?.model?.modelName || 'EVR Vehicle'} />
                </div>
                <div className="modify-booking__vehicle-info">
                  <div className="modify-booking__vehicle-header">
                    <div>
                      <h3>{contract.vehicle?.model?.modelName || contract.vehicle?.model?.name || 'Mẫu xe EV'}</h3>
                      <p className="modify-booking__vehicle-plate">Biển số: {contract.vehicle?.plateNumber || '—'}</p>
                    </div>
                    {contract.vehicle?.model?.brand && (
                      <span className="modify-booking__vehicle-brand">{contract.vehicle.model.brand}</span>
                    )}
                  </div>
                  <div className="modify-booking__vehicle-specs">
                    <div className="modify-booking__spec-item">
                      <span className="modify-booking__spec-label">Mức pin</span>
                      <strong className="modify-booking__spec-value">
                        {contract.vehicle?.batteryLevel ?? 0}%
                      </strong>
                    </div>
                    <div className="modify-booking__spec-item">
                      <span className="modify-booking__spec-label">Trạng thái</span>
                      <strong className="modify-booking__spec-value">
                        {contract.vehicle?.status || '—'}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="modify-booking__current">
              <h2>Thông tin hiện tại</h2>
              <div className="modify-booking__current-grid">
                <div className="modify-booking__current-card">
                  <span className="modify-booking__current-label">Thời gian nhận</span>
                  <strong className="modify-booking__current-value">
                    {formatDate(contract.startTime)}
                  </strong>
                </div>
                <div className="modify-booking__current-card">
                  <span className="modify-booking__current-label">Thời gian trả (hiện tại)</span>
                  <strong className="modify-booking__current-value">
                    {formatDate(contract.endTime)}
                  </strong>
                </div>
                <div className="modify-booking__current-card">
                  <span className="modify-booking__current-label">Trạm nhận xe</span>
                  <strong className="modify-booking__current-value">
                    {contract.station?.name || '—'}
                  </strong>
                </div>
                <div className="modify-booking__current-card">
                  <span className="modify-booking__current-label">Chi phí hiện tại</span>
                  <strong className="modify-booking__current-value">
                    {contract.totalPrice ? `${Number(contract.totalPrice).toLocaleString('vi-VN')} ₫` : '—'}
                  </strong>
                </div>
              </div>
            </section>

            <section className="modify-booking__form-section">
              <h2>Chỉnh sửa thời gian thuê xe</h2>
              <form className="modify-booking__form" onSubmit={handleSubmit}>
                <div className="modify-booking__form-group">
                  <FormInput
                    label="Thời gian nhận xe"
                    name="startTime"
                    type="datetime-local"
                    value={formData.startTime}
                    onChange={handleChange}
                    disabled={contract.status !== 'PENDING'}
                    required
                    helperText={
                      contract.status === 'PENDING'
                        ? 'Bạn có thể điều chỉnh thời gian nhận xe khi hợp đồng đang chờ nhận xe.'
                        : 'Chỉ có thể thay đổi thời gian nhận xe khi hợp đồng ở trạng thái PENDING.'
                    }
                  />
                </div>
                <div className="modify-booking__form-group">
                  <FormInput
                    label="Thời gian trả xe mới"
                    name="endTime"
                    type="datetime-local"
                    value={formData.endTime}
                    onChange={handleChange}
                    required
                    rules={{
                      required: true,
                      custom: (value) => {
                        const effectiveStart = formData.startTime || contract.startTime;
                        if (effectiveStart && value) {
                          const start = new Date(effectiveStart);
                          const end = new Date(value);
                          if (end <= start) {
                            return 'Thời gian trả xe phải sau thời gian nhận.';
                          }
                        }
                        return true;
                      },
                    }}
                    helperText="Chọn thời gian trả xe mới. Hệ thống sẽ tự kiểm tra trùng lịch và tính lại chi phí."
                  />
                </div>

                {conflictingSlot && (
                  <div className="alert alert-danger my-2" role="alert">
                    <strong>Thời gian trùng với hợp đồng khác (kèm 30 phút đệm bàn giao/sạc):</strong>{' '}
                    {formatDate(conflictingSlot.startTime)} – {formatDate(conflictingSlot.endTime)}.
                    Vui lòng điều chỉnh lại thời gian.
                  </div>
                )}

                <div className="modify-booking__actions">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving || Boolean(conflictingSlot)}
                  >
                    {saving ? <LoadingSpinner size="sm" /> : 'Cập nhật hợp đồng'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => navigate(`/contracts/${id}`)}
                  >
                    Hủy
                  </button>
                </div>
              </form>
            </section>
          </div>

          <aside className="modify-booking__summary">
            <div className="modify-booking__summary-card">
              <h3>Tổng chi phí mới</h3>
              <div className="modify-booking__summary-price">
                <strong>{rentalSummary.total.toLocaleString('vi-VN')} ₫</strong>
                {rentalSummary.duration > 0 && (
                  <span>{rentalSummary.duration} ngày x {dailyRate.toLocaleString('vi-VN')} ₫</span>
                )}
              </div>
              {rentalSummary.duration === 0 && (
                <p className="modify-booking__summary-hint">Chọn thời gian trả xe mới để xem giá</p>
              )}
              {rentalSummary.duration > 0 && contract.totalPrice && (
                <div className="modify-booking__summary-diff">
                  {rentalSummary.total > Number(contract.totalPrice) ? (
                    <span className="modify-booking__summary-increase">
                      +{(rentalSummary.total - Number(contract.totalPrice)).toLocaleString('vi-VN')} ₫
                    </span>
                  ) : rentalSummary.total < Number(contract.totalPrice) ? (
                    <span className="modify-booking__summary-decrease">
                      -{(Number(contract.totalPrice) - rentalSummary.total).toLocaleString('vi-VN')} ₫
                    </span>
                  ) : (
                    <span className="modify-booking__summary-same">Không thay đổi</span>
                  )}
                </div>
              )}
            </div>

            <div className="modify-booking__summary-card">
              <h3>Lịch hợp đồng khác của xe này</h3>
              {bookedSlots.length === 0 ? (
                <p className="modify-booking__summary-hint">Chưa có hợp đồng nào khác cho xe này.</p>
              ) : (
                <ul className="modify-booking__notes">
                  {bookedSlots.map((slot) => (
                    <li key={slot.contractId}>
                      {formatDate(slot.startTime)} – {formatDate(slot.endTime)} ({slot.status})
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="modify-booking__summary-card">
              <h3>Lưu ý</h3>
              <ul className="modify-booking__notes">
                <li>Thời gian trả xe mới phải sau thời gian nhận xe</li>
                <li>Chi phí sẽ được tính toán tự động dựa trên số ngày thuê</li>
                <li>Bạn có thể điều chỉnh thời gian trả xe nhiều lần</li>
                <li>Thay đổi sẽ có hiệu lực ngay sau khi cập nhật</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </CustomerLayout>
  );
};

export default ModifyBookingPage;
